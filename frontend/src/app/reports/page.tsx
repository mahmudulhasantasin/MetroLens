"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, PlusCircle, Search } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import {
  AuthGate,
  Button,
  buttonClasses,
  Card,
  CardContent,
  EmptyState,
  Input,
  PageHeader,
  ReportCardSkeleton,
  Select,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import { ISSUE_CATEGORIES } from "@/lib/constants";
import type { MyReportsResponse } from "@/lib/types";
import { formatDate, formatTrackingId } from "@/lib/utils";

function MyReportsContent() {
  const { token } = useAuth();
  const { t } = useLocale();
  const [data, setData] = useState<MyReportsResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [issueType, setIssueType] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiClient
      .getMyReports(token, {
        status: statusFilter || undefined,
        issue_type: issueType || undefined,
        search: searchQuery || undefined,
        page,
        page_size: 12,
      })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to fetch reports.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, statusFilter, issueType, searchQuery, page]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.myReports.title}
        description={t.myReports.subtitle}
        actions={
          <Link href="/report/new" className={buttonClasses("primary", "md")}>
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            {t.dashboard.newReport}
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t.myReports.searchPlaceholder}
            aria-label="Search my reports"
            className="pl-9"
          />
        </div>
        <Select
          value={issueType}
          onChange={(e) => {
            setIssueType(e.target.value);
            setPage(1);
          }}
          aria-label="Filter reports by category"
        >
          <option value="">{t.map.allCategories}</option>
          {ISSUE_CATEGORIES.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {t.categories[cat.value] ?? cat.label}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter reports by status"
        >
          <option value="">All Statuses</option>
          <option value="pending">{t.statuses.submitted}</option>
          <option value="under_review">{t.statuses.under_review}</option>
          <option value="verified">{t.statuses.verified}</option>
          <option value="in_progress">{t.statuses.in_progress}</option>
          <option value="resolved">{t.statuses.resolved}</option>
          <option value="rejected">{t.statuses.rejected}</option>
        </Select>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <ReportCardSkeleton />
          <ReportCardSkeleton />
          <ReportCardSkeleton />
          <ReportCardSkeleton />
        </div>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No matching reports"
          description="Try clearing your filters or submit a new civic hazard report."
          action={
            statusFilter || issueType || searchQuery ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter("");
                  setIssueType("");
                  setSearchInput("");
                  setSearchQuery("");
                  setPage(1);
                }}
              >
                Clear Filters
              </Button>
            ) : (
              <Link href="/report/new" className={buttonClasses("primary", "sm")}>
                Submit Hazard Report
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {data.items.map((r) => (
              <Link key={r.id} href={`/reports/${r.id}`} className="group block">
                <Card className="h-full transition-colors group-hover:border-[var(--border-strong)] group-hover:bg-[var(--surface-subtle)]/40">
                  <CardContent className="flex h-full flex-col justify-between gap-3">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono-data text-xs font-semibold text-[var(--fg-muted)]">
                          {formatTrackingId(r.id)}
                        </span>
                        <span className="font-mono-data text-xs text-[var(--fg-muted)]">
                          {formatDate(r.created_at)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <IssueTypeBadge issueType={r.issue_type} />
                        <StatusBadge status={r.status} />
                        <SeverityBadge severity={r.severity} source={r.severity_source} />
                      </div>
                      <p className="line-clamp-2 text-sm text-[var(--fg)]">{r.description}</p>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--border)] pt-2.5 text-xs text-[var(--fg-muted)]">
                      <span>
                        {r.ai_detected
                          ? `AI screened (${Math.round((r.ai_confidence ?? 0) * 100)}%)`
                          : "Manual / No AI box"}
                      </span>
                      {r.area_name && <span className="truncate font-medium text-[var(--fg)]">{r.area_name}</span>}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[var(--border)] pt-4 text-sm">
              <span className="text-xs text-[var(--fg-muted)]">
                Showing page <strong className="text-[var(--fg)]">{page}</strong> of{" "}
                <strong className="text-[var(--fg)]">{totalPages}</strong> ({data.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function MyReportsPage() {
  return (
    <AuthGate nextPath="/reports" description="Sign in to view and filter your submitted hazard reports.">
      <MyReportsContent />
    </AuthGate>
  );
}
