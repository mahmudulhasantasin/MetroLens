-- MetroLens Migration 004 — Priority 2: Report Lifecycle, Append-Only Status History & Resolution Evidence
-- REVIEW ONLY: Do NOT execute against live Supabase without explicit operator approval.
-- Assumes Migration 003 (or runs safely alongside it; idempotent).

-- 1. Normalize initial status to 'submitted' and enforce full lifecycle constraint.
update public.reports
set status = 'submitted'
where status = 'pending';

alter table public.reports
    alter column status set default 'submitted';

alter table public.reports
    drop constraint if exists reports_status_check;

alter table public.reports
    add constraint reports_status_check
    check (
        status in (
            'pending',
            'submitted',
            'under_review',
            'verified',
            'in_progress',
            'resolved',
            'rejected'
        )
    );

-- 2. Add private resolution evidence columns to public.reports.
alter table public.reports
    add column if not exists resolution_image_path text,
    add column if not exists resolution_notes text,
    add column if not exists resolved_by uuid references public.profiles(id) on delete set null,
    add column if not exists resolved_at timestamptz;

-- 3. Create append-only audit table public.report_status_history.
create table if not exists public.report_status_history (
    id uuid primary key default gen_random_uuid(),
    report_id uuid not null references public.reports(id) on delete cascade,
    previous_status text not null,
    new_status text not null,
    changed_by uuid references public.profiles(id) on delete set null,
    reason text,
    created_at timestamptz not null default now()
);

create index if not exists idx_report_status_history_report_created
    on public.report_status_history (report_id, created_at asc);

-- 4. Enforce append-only immutability at database trigger level while allowing parent cascade deletes
--    and profile ON DELETE SET NULL on changed_by.
create or replace function public.guard_status_history_immutable()
returns trigger
language plpgsql
as $$
begin
    -- Allow PostgreSQL's ON DELETE SET NULL RI action when a referenced profile is deleted,
    -- provided no other audit column is altered.
    if tg_op = 'UPDATE'
       and old.changed_by is not null
       and new.changed_by is null
       and new.id = old.id
       and new.report_id = old.report_id
       and new.previous_status = old.previous_status
       and new.new_status = old.new_status
       and new.reason is not distinct from old.reason
       and new.created_at = old.created_at
       and not exists (select 1 from public.profiles p where p.id = old.changed_by)
    then
        return new;
    end if;

    raise exception 'report_status_history is append-only; updates are forbidden';
end;
$$;

drop trigger if exists trg_guard_status_history_immutable on public.report_status_history;
create trigger trg_guard_status_history_immutable
    before update on public.report_status_history
    for each row execute function public.guard_status_history_immutable();

-- 5. Enable Row Level Security and lock down privileges (FastAPI owns all writes).
alter table public.report_status_history enable row level security;

revoke all on public.report_status_history from anon, authenticated;
grant select on public.report_status_history to authenticated;

drop policy if exists "report_status_history_select_own_or_admin" on public.report_status_history;
create policy "report_status_history_select_own_or_admin"
    on public.report_status_history for select
    using (
        public.is_admin()
        or exists (
            select 1
            from public.reports r
            where r.id = report_id
              and r.user_id = auth.uid()
        )
    );
