-- MetroLens Migration 003 — Priority 1: 7 Issue Categories & Optional Area Name
-- REVIEW ONLY: Do NOT apply automatically without explicit operator approval.
-- Safe & idempotent against existing data.

-- 1. Expand issue_type check constraint to support all 7 civic categories.
alter table public.reports
    drop constraint if exists reports_issue_type_check;

alter table public.reports
    add constraint reports_issue_type_check
    check (
        issue_type in (
            'pothole',
            'waterlogging',
            'garbage',
            'broken_streetlight',
            'damaged_sidewalk',
            'road_sign_damage',
            'other'
        )
    );

-- 2. Add optional area_name / neighborhood label for public map search & area aggregation.
alter table public.reports
    add column if not exists area_name text;

create index if not exists idx_reports_public_area_status
    on public.reports (status, area_name)
    where status in ('verified', 'in_progress', 'resolved');
