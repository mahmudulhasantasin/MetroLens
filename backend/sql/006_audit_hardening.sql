-- MetroLens Migration 006 — Security & Lifecycle Audit Hardening
-- REVIEW ONLY: Do NOT execute against live Supabase without explicit operator approval.
-- Idempotent migration for databases that already applied 001–005.

-- 1. Fix P0-4: Allow report ON DELETE CASCADE and profile ON DELETE SET NULL on report_status_history
--    while keeping audit rows append-only (UPDATE blocked except RI set-null; DELETE revoked from anon/authenticated).
create or replace function public.guard_status_history_immutable()
returns trigger
language plpgsql
as $$
begin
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

revoke delete on public.report_status_history from anon, authenticated;

-- 2. Fix P2-6: Align public partial indexes with PUBLIC_VISIBLE_STATUSES ('verified', 'in_progress', 'resolved').
drop index if exists public.idx_reports_geo_public;
create index if not exists idx_reports_geo_public
    on public.reports (latitude, longitude)
    where status in ('verified', 'in_progress', 'resolved');

drop index if exists public.idx_reports_public_area_status;
create index if not exists idx_reports_public_area_status
    on public.reports (status, area_name)
    where status in ('verified', 'in_progress', 'resolved');

-- 3. Fix P2-7: Prevent direct PostgREST SELECT on report_verifications from exposing other citizens' user_id.
drop policy if exists "report_verifications_select_authenticated" on public.report_verifications;
create policy "report_verifications_select_authenticated"
    on public.report_verifications for select
    using (
        auth.uid() = user_id
        or public.is_admin()
    );
