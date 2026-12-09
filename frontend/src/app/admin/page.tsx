"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import {
  Button,
  buttonClasses,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCardSkeleton,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import { ISSUE_CATEGORIES, SEVERITY_META } from "@/lib/constants";
import type { AdminAnalyticsResponse, SeverityLevel } from "@/lib/types";
import { cn, formatDateTime, formatTrackingId } from "@/lib/utils";

function AdminOverviewContent() {
  const { token, profile } = useAuth();
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!token || profile?.role !== "admin") return;
    let active = true;
    apiClient
      .getAdminAnalytics(token)
      .then((res) => {
        if (!active) return;
        setAnalytics(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load admin analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, profile, reloadTick]);

  const total = analytics?.total_reports ?? 0;
  const st = analytics?.reports_by_status ?? {};
  const pendingReview = (st.pending ?? 0) + (st.under_review ?? 0);
  const maxDaily = Math.max(1, ...(analytics?.daily_counts.map((d) => d.count) ?? [1]));

  const figures = [
    { label: "Total", value: total, tone: "text-[var(--ink)]" },
    { label: "Pending review", value: pendingReview, tone: "text-[var(--active)]" },
    { label: "Verified", value: st.verified ?? 0, tone: "text-[var(--press)]" },
    { label: "In progress", value: st.in_progress ?? 0, tone: "text-[var(--ink)]" },
    { label: "Resolved", value: st.resolved ?? 0, tone: "text-[var(--verified)]" },
    { label: "Rejected", value: st.rejected ?? 0, tone: "text-[var(--ink-3)]" },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Command overview"
        description="Live operational metrics, category and severity distribution, and ONNX telemetry queried directly from PostgreSQL."
        actions={
          <Link href="/admin/reports" className={buttonClasses("primary", "md")}>
            Open Moderation Queue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3.5 py-3"
        >
          <span className="text-[12.5px] text-[var(--alert)]">{error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              setReloadTick((v) => v + 1);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid gap-px border-y-2 border-[var(--ink)] bg-[var(--rule)] sm:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      ) : analytics ? (
        <>
          <section
            aria-label="Report counts by status"
            className="grid border-y-2 border-[var(--ink)] bg-[var(--sheet)] sm:grid-cols-3 xl:grid-cols-6"
          >
            {figures.map((fig, i) => (
              <div
                key={fig.label}
                className={cn(
                  "border-b border-[var(--rule)] px-4 py-3.5 xl:border-b-0",
                  i > 0 && "border-l-0 sm:border-l",
                  i === 3 && "sm:border-l-0 xl:border-l"
                )}
              >
                <p className="dateline text-[var(--ink-3)]">{fig.label}</p>
                <p
                  className={cn(
                    "mt-1.5 font-mono text-[26px] leading-none font-semibold tabular-nums",
                    fig.tone
                  )}
                >
                  {fig.value}
                </p>
              </div>
            ))}
          </section>

          <div className="grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="by-category">
              <div className="border-t-2 border-[var(--ink)] pt-2.5">
                <h2 id="by-category" className="title-sm text-[14px] text-[var(--ink)]">
                  Reports by category
                </h2>
              </div>
              <div className="mt-3 border-t border-[var(--rule)]">
                {ISSUE_CATEGORIES.map((cat) => {
                  const count = analytics.reports_by_issue_type[cat.value] ?? 0;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div
                      key={cat.value}
                      className="grid grid-cols-[1fr_auto] gap-x-4 border-b border-[var(--rule)] py-2"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0"
                          style={{ backgroundColor: cat.markerColor }}
                          aria-hidden="true"
                        />
                        <span className="text-[12px] text-[var(--ink)]">{cat.label}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="hidden h-1.5 w-20 bg-[var(--sheet-deep)] sm:block">
                          <span
                            className="block h-full bg-[var(--ink)]"
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="w-16 text-right font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                          {count} · {pct}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="space-y-8">
              <section aria-labelledby="by-severity">
                <div className="border-t-2 border-[var(--ink)] pt-2.5">
                  <h2 id="by-severity" className="title-sm text-[14px] text-[var(--ink)]">
                    Reports by severity
                  </h2>
                </div>
                <dl className="mt-3 grid grid-cols-3 border-y border-[var(--rule)]">
                  {(["high", "medium", "low"] as SeverityLevel[]).map((sev, i) => (
                    <div
                      key={sev}
                      className={cn("px-3 py-3.5", i > 0 && "border-l border-[var(--rule)]")}
                    >
                      <dt className="dateline text-[var(--ink-3)]">{SEVERITY_META[sev].label}</dt>
                      <dd className="mt-1 font-mono text-[22px] leading-none font-semibold text-[var(--ink)] tabular-nums">
                        {analytics.reports_by_severity[sev] ?? 0}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section aria-labelledby="onnx-telemetry">
                <div className="flex items-center justify-between border-t-2 border-[var(--ink)] pt-2.5">
                  <h2 id="onnx-telemetry" className="title-sm text-[14px] text-[var(--ink)]">
                    ONNX inference telemetry
                  </h2>
                  <span className="dateline text-[var(--ink-3)]">CPU</span>
                </div>
                <dl className="mt-3 divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
                  {[
                    { label: "Total ONNX inferences", value: analytics.ai_metrics.total_inferences },
                    {
                      label: "Avg CPU inference latency",
                      value:
                        analytics.ai_metrics.avg_inference_time_ms !== null
                          ? `${analytics.ai_metrics.avg_inference_time_ms} ms`
                          : "N/A",
                    },
                    { label: "AI-detected pothole reports", value: analytics.ai_metrics.ai_detected_reports },
                    {
                      label: "Citizen-confirmed AI reports",
                      value: analytics.ai_metrics.user_confirmed_ai_reports,
                    },
                  ].map((row) => (
                    <div key={row.label} className="flex items-center justify-between gap-4 py-2">
                      <dt className="text-[12px] text-[var(--ink-3)]">{row.label}</dt>
                      <dd className="font-mono text-[12px] font-semibold text-[var(--ink)] tabular-nums">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          </div>

          <div className="grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="volume-heading">
              <div className="flex items-center justify-between border-t-2 border-[var(--ink)] pt-2.5">
                <h2 id="volume-heading" className="title-sm text-[14px] text-[var(--ink)]">
                  14-day submission volume
                </h2>
                <span className="dateline text-[var(--ink-3)]">max {maxDaily}</span>
              </div>
              <div className="mt-3">
                {analytics.daily_counts.length === 0 ? (
                  <p className="border border-dashed border-[var(--rule-2)] px-4 py-6 text-center text-[12px] text-[var(--ink-3)]">
                    No submissions recorded in the past 14 days.
                  </p>
                ) : (
                  <div className="border-t border-[var(--rule)]">
                    {analytics.daily_counts.map((d) => (
                      <div key={d.date} className="flex items-center gap-3 border-b border-[var(--rule)] py-1.5">
                        <span className="w-20 shrink-0 font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                          {d.date}
                        </span>
                        <span className="h-2 flex-1 bg-[var(--sheet-deep)]">
                          <span
                            className="block h-full bg-[var(--press)]"
                            style={{
                              width: `${Math.max(2, Math.round((d.count / maxDaily) * 100))}%`,
                            }}
                          />
                        </span>
                        <span className="w-6 text-right font-mono text-[12px] font-semibold text-[var(--ink)] tabular-nums">
                          {d.count}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section aria-labelledby="area-distribution">
              <div className="flex items-center justify-between border-t-2 border-[var(--ink)] pt-2.5">
                <h2 id="area-distribution" className="title-sm text-[14px] text-[var(--ink)]">
                  Area distribution
                </h2>
              </div>
              <div className="mt-3">
                {analytics.area_distribution.length === 0 ? (
                  <p className="border border-dashed border-[var(--rule-2)] px-4 py-6 text-center text-[12px] text-[var(--ink-3)]">
                    No area breakdown available yet (or migration 003 pending).
                  </p>
                ) : (
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-y border-[var(--ink)]">
                        <th scope="col" className="dateline py-2 pr-3 font-semibold text-[var(--ink-3)]">
                          Area
                        </th>
                        <th scope="col" className="dateline py-2 px-3 text-right font-semibold text-[var(--ink-3)]">
                          Total
                        </th>
                        <th scope="col" className="dateline py-2 pl-3 text-right font-semibold text-[var(--ink-3)]">
                          Unresolved
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--rule)]">
                      {analytics.area_distribution.map((row) => (
                        <tr key={row.area_name}>
                          <td className="py-2 pr-3 text-[12px] font-medium text-[var(--ink)]">
                            {row.area_name}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-[12px] text-[var(--ink)] tabular-nums">
                            {row.total}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono text-[12px] text-[var(--active)] tabular-nums">
                            {row.unresolved}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </div>

          <section aria-labelledby="activity-heading">
            <div className="flex items-end justify-between gap-3 border-t-2 border-[var(--ink)] pt-2.5">
              <h2 id="activity-heading" className="title-sm text-[14px] text-[var(--ink)]">
                Recent report activity
              </h2>
              <Link
                href="/admin/reports"
                className="text-[12px] font-bold tracking-[0.04em] text-[var(--press)] uppercase underline decoration-1 underline-offset-4 hover:text-[var(--press-deep)]"
              >
                Manage queue
              </Link>
            </div>
            <div className="mt-3">
              {analytics.recent_activity.length === 0 ? (
                <EmptyState
                  title="No report activity yet"
                  description="Submitted citizen reports will appear here for triage and lifecycle management."
                />
              ) : (
                <ol className="border-t border-[var(--rule)]">
                  {analytics.recent_activity.map((item) => (
                    <li key={item.id} className="border-b border-[var(--rule)]">
                      <Link
                        href={`/admin/reports?report=${item.id}`}
                        className="flex flex-col gap-2 py-3 transition-colors hover:bg-[var(--sheet)] sm:flex-row sm:items-center sm:justify-between sm:px-2"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-[12px] tracking-[0.06em] text-[var(--press)]">
                              {formatTrackingId(item.id)}
                            </span>
                            <IssueTypeBadge issueType={item.issue_type} />
                            <StatusBadge status={item.status} />
                            <SeverityBadge severity={item.severity} source="user_provided" />
                          </div>
                          <p className="line-clamp-1 text-[12.5px] text-[var(--ink)]">{item.description}</p>
                        </div>
                        <div className="shrink-0 text-left sm:text-right">
                          {item.area_name && (
                            <p className="text-[12px] font-medium text-[var(--ink-2)]">{item.area_name}</p>
                          )}
                          <p className="font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                            {formatDateTime(item.updated_at)}
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminShell nextPath="/admin">
      <AdminOverviewContent />
    </AdminShell>
  );
}
