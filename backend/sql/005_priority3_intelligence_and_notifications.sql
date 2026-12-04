-- MetroLens Migration 005 — Priority 3: Community Verifications & In-App Notifications
-- REVIEW ONLY: Do NOT execute against live Supabase without explicit operator approval.
-- Idempotent and safe alongside Migrations 003 and 004.

-- 1. Community verification confirmations (one vote per authenticated user per report)
create table if not exists public.report_verifications (
    id uuid primary key default gen_random_uuid(),
    report_id uuid not null references public.reports(id) on delete cascade,
    user_id uuid not null references public.profiles(id) on delete cascade,
    created_at timestamptz not null default now(),
    constraint uq_report_verifications_report_user unique (report_id, user_id)
);

create index if not exists idx_report_verifications_report_id
    on public.report_verifications (report_id, created_at desc);

alter table public.report_verifications enable row level security;
revoke all on public.report_verifications from anon, authenticated;
grant select on public.report_verifications to authenticated;

drop policy if exists "report_verifications_select_authenticated" on public.report_verifications;
create policy "report_verifications_select_authenticated"
    on public.report_verifications for select
    using (
        auth.uid() = user_id
        or public.is_admin()
        or exists (
            select 1
            from public.reports r
            where r.id = report_id
              and r.status in ('verified', 'in_progress', 'resolved')
        )
    );

-- 2. In-app status change notifications (owner-only read, deduplicated per transition)
create table if not exists public.notifications (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    report_id uuid not null references public.reports(id) on delete cascade,
    transition_key text not null,
    title text not null,
    message text not null,
    previous_status text,
    new_status text not null,
    is_read boolean not null default false,
    read_at timestamptz,
    created_at timestamptz not null default now(),
    constraint uq_notifications_user_transition unique (user_id, transition_key)
);

create index if not exists idx_notifications_user_unread_created
    on public.notifications (user_id, is_read, created_at desc);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
    on public.notifications for select
    using (auth.uid() = user_id);
