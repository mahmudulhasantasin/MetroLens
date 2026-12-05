-- MetroLens — Supabase PostgreSQL Schema, Indexes, Triggers & RLS Policies
-- Run once in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text,
    role text not null default 'citizen' check (role in ('citizen', 'admin')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.reports (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    issue_type text not null check (issue_type in ('pothole', 'garbage', 'waterlogging', 'other')),
    description text not null check (char_length(description) between 10 and 2000),
    image_path text not null,
    latitude double precision not null check (latitude between -90 and 90),
    longitude double precision not null check (longitude between -180 and 180),
    location_source text not null default 'manual' check (location_source in ('gps', 'manual')),
    ai_detected boolean not null default false,
    user_confirmed_ai boolean,
    ai_confidence double precision check (ai_confidence is null or (ai_confidence >= 0 and ai_confidence <= 1)),
    bounding_boxes jsonb not null default '[]'::jsonb,
    severity text not null default 'medium' check (severity in ('low', 'medium', 'high')),
    severity_source text not null default 'user_provided' check (severity_source in ('heuristic_bbox', 'user_provided', 'admin_verified')),
    status text not null default 'submitted' check (status in ('pending', 'submitted', 'under_review', 'verified', 'in_progress', 'resolved', 'rejected')),
    admin_notes text,
    reviewed_by uuid references public.profiles(id) on delete set null,
    reviewed_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.detection_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references public.profiles(id) on delete set null,
    report_id uuid references public.reports(id) on delete set null,
    model_name text not null,
    model_version text not null,
    inference_duration_ms integer not null check (inference_duration_ms >= 0),
    max_confidence double precision,
    detection_count integer not null default 0,
    detections jsonb not null default '[]'::jsonb,
    image_width integer not null,
    image_height integer not null,
    image_mime_type text not null,
    status text not null check (status in ('success', 'error', 'timeout')),
    error_code text,
    created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Indexes
-- ---------------------------------------------------------------------------

create index if not exists idx_reports_user_id_created_at
    on public.reports (user_id, created_at desc);

create index if not exists idx_reports_public_status_type
    on public.reports (status, issue_type, created_at desc);

create index if not exists idx_reports_geo_public
    on public.reports (latitude, longitude)
    where status in ('verified', 'in_progress', 'resolved');

create index if not exists idx_detection_logs_created_at
    on public.detection_logs (created_at desc);

create index if not exists idx_detection_logs_user_id
    on public.detection_logs (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. Triggers (Timestamps, Profile Provisioning & Anti-Escalation Guards)
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
    before update on public.profiles
    for each row execute function public.set_updated_at();

drop trigger if exists trg_reports_updated_at on public.reports;
create trigger trg_reports_updated_at
    before update on public.reports
    for each row execute function public.set_updated_at();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, full_name, role)
    values (
        new.id,
        coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
        'citizen'
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_auth_user();

-- Defense-in-depth trigger: block role changes from PostgREST authenticated role even if grants ever change.
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
as $$
begin
    if current_user in ('anon', 'authenticated') and new.role is distinct from old.role then
        raise exception 'Direct role escalation is forbidden';
    end if;
    return new;
end;
$$;

drop trigger if exists trg_guard_profile_role_change on public.profiles;
create trigger trg_guard_profile_role_change
    before update on public.profiles
    for each row execute function public.guard_profile_role_change();

-- ---------------------------------------------------------------------------
-- 4. Privileges & Row Level Security (FastAPI owns all writes)
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1 from public.profiles
        where id = auth.uid() and role = 'admin'
    );
$$;

alter table public.profiles enable row level security;
alter table public.reports enable row level security;
alter table public.detection_logs enable row level security;

-- Revoke all direct table access from anon and write access from authenticated.
-- FastAPI connects via DATABASE_URL (postgres/owner role) and owns all mutations.
revoke all on public.profiles, public.reports, public.detection_logs from anon, authenticated;
grant select on public.profiles, public.reports, public.detection_logs to authenticated;

-- Remove permissive direct write policies if migrating an existing database.
drop policy if exists "profiles_update_own_no_role_escalation" on public.profiles;
drop policy if exists "reports_insert_own_pending" on public.reports;
drop policy if exists "reports_update_own_pending_or_admin" on public.reports;

-- Preserved read policies (owner or admin only; anon has zero SELECT access)
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
    on public.profiles for select
    using (auth.uid() = id or public.is_admin());

drop policy if exists "reports_select_own_or_admin" on public.reports;
create policy "reports_select_own_or_admin"
    on public.reports for select
    using (auth.uid() = user_id or public.is_admin());

drop policy if exists "detection_logs_select_own_or_admin" on public.detection_logs;
create policy "detection_logs_select_own_or_admin"
    on public.detection_logs for select
    using (auth.uid() = user_id or public.is_admin());

-- ---------------------------------------------------------------------------
-- 5. Private Storage Bucket Setup
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('report-images', 'report-images', false)
on conflict (id) do update set public = false;
