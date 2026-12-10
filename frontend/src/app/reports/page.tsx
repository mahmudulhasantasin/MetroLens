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
  EmptyState,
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
  const hasFilters = Boolean(statusFilter || issueType || searchQuery);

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

      <div className="grid border border-[var(--rule)] bg-[var(--sheet)] sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative border-b border-[var(--rule)] lg:col-span-2 lg:border-r lg:border-b-0">
          <label htmlFor="reports-search" className="sr-only">
            {t.myReports.searchLabel}
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-3)]"
            aria-hidden="true"
          />
          <input
            id="reports-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t.myReports.searchPlaceholder}
            className="h-11 w-full bg-transparent pr-3 pl-9 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]"
          />
        </div>
        <div className="border-b border-[var(--rule)] sm:border-r sm:border-b-0">
          <label htmlFor="reports-category" className="sr-only">
            {t.myReports.filterCategory}
          </label>
          <Select
            id="reports-category"
            value={issueType}
            onChange={(e) => {
              setIssueType(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">{t.map.allCategories}</option>
            {ISSUE_CATEGORIES.map((cat) => (
              <option key={cat.value} value={cat.value}>
                {t.categories[cat.value] ?? cat.label}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="reports-status" className="sr-only">
            {t.myReports.filterStatus}
          </label>
          <Select
            id="reports-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">{t.myReports.allStatuses}</option>
            <option value="pending">{t.statuses.submitted}</option>
            <option value="under_review">{t.statuses.under_review}</option>
            <option value="verified">{t.statuses.verified}</option>
            <option value="in_progress">{t.statuses.in_progress}</option>
            <option value="resolved">{t.statuses.resolved}</option>
            <option value="rejected">{t.statuses.rejected}</option>
          </Select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3.5 py-3 text-[12.5px] text-[var(--alert)]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-px border border-[var(--rule)] bg-[var(--rule)]">
          <ReportCardSkeleton />
          <ReportCardSkeleton />
          <ReportCardSkeleton />
        </div>
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No matching reports"
          description="Try clearing your filters or submit a new civic hazard report."
          action={
            hasFilters ? (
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
          <div className="border-t-2 border-[var(--ink)]">
            <div className="hidden grid-cols-[2.5rem_1fr_8rem_7rem] gap-3 border-b border-[var(--rule)] px-2 py-2 sm:grid">
              {["Ref", "Report", "Status", "Filed"].map((h, i) => (
                <span
                  key={h}
                  className={`dateline text-[var(--ink-3)] ${i > 1 ? "text-right" : ""}`}
                >
                  {h}
                </span>
              ))}
            </div>
            <ol>
              {data.items.map((r, i) => (
                <li key={r.id} className="border-b border-[var(--rule)]">
                  <Link
                    href={`/reports/${r.id}`}
                    className="group grid gap-x-3 gap-y-2 px-2 py-3.5 transition-colors hover:bg-[var(--sheet)] sm:grid-cols-[2.5rem_1fr_8rem_7rem] sm:items-center"
                  >
                    <span className="hidden font-mono text-[12px] text-[var(--ink-3)] tabular-nums sm:block">
                      {String((page - 1) * data.page_size + i + 1).padStart(3, "0")}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[12px] tracking-[0.06em] text-[var(--press)]">
                          {formatTrackingId(r.id)}
                        </span>
                        <IssueTypeBadge issueType={r.issue_type} />
                        <SeverityBadge severity={r.severity} source={r.severity_source} />
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--ink)]">
                        {r.description}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[12px] text-[var(--ink-3)]">
                        <span>
                          {r.ai_detected
                            ? `AI screened (${Math.round((r.ai_confidence ?? 0) * 100)}%)`
                            : "Manual / no AI box"}
                        </span>
                        {r.area_name && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate font-medium text-[var(--ink-2)]">{r.area_name}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <span className="sm:text-right">
                      <StatusBadge status={r.status} />
                    </span>
                    <span className="font-mono text-[12px] text-[var(--ink-3)] tabular-nums sm:text-right">
                      {formatDate(r.created_at)}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--rule)] pt-3">
              <span className="text-[12px] text-[var(--ink-3)]">
                Page <strong className="font-mono text-[var(--ink)] tabular-nums">{page}</strong> of{" "}
                <strong className="font-mono text-[var(--ink)] tabular-nums">{totalPages}</strong> ·{" "}
                {data.total} total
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
  const { t } = useLocale();
  return (
    <AuthGate nextPath="/reports" description={t.chrome.reportsGateDescription}>
      <MyReportsContent />
    </AuthGate>
  );
}
