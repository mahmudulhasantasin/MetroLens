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
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCardSkeleton,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import { ISSUE_CATEGORIES, SEVERITY_META } from "@/lib/constants";
import type { AdminAnalyticsResponse, SeverityLevel } from "@/lib/types";
import { formatDateTime, formatTrackingId } from "@/lib/utils";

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Command Center"
        description="Live operational metrics, category/severity distributions, and ONNX telemetry queried directly from PostgreSQL."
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          <span>{error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              setReloadTick((t) => t + 1);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">Total</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-[var(--fg)]">{total}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">Pending Review</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                  {pendingReview}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">Verified</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-[var(--accent)]">
                  {st.verified ?? 0}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">In Progress</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-orange-700 dark:text-orange-400">
                  {st.in_progress ?? 0}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">Resolved</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {st.resolved ?? 0}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">Rejected</p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700 dark:text-rose-400">
                  {st.rejected ?? 0}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Reports by Category</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {ISSUE_CATEGORIES.map((cat) => {
                  const count = analytics.reports_by_issue_type[cat.value] ?? 0;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={cat.value} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[var(--fg)]">{cat.label}</span>
                        <span className="font-mono-data text-[var(--fg-muted)]">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent)]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Reports by Severity</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-3 gap-3">
                  {(["high", "medium", "low"] as SeverityLevel[]).map((sev) => (
                    <div
                      key={sev}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5 text-center"
                    >
                      <p className="text-xs font-semibold uppercase text-[var(--fg-muted)]">
                        {SEVERITY_META[sev].label}
                      </p>
                      <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--fg)]">
                        {analytics.reports_by_severity[sev] ?? 0}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>ONNX AI Inference Telemetry</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-sm">
                  <div className="flex justify-between border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--fg-muted)]">Total ONNX inferences</span>
                    <span className="font-mono-data font-semibold text-[var(--fg)]">
                      {analytics.ai_metrics.total_inferences}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--fg-muted)]">Avg CPU inference latency</span>
                    <span className="font-mono-data font-semibold text-[var(--fg)]">
                      {analytics.ai_metrics.avg_inference_time_ms !== null
                        ? `${analytics.ai_metrics.avg_inference_time_ms} ms`
                        : "N/A"}
                    </span>
                  </div>
                  <div className="flex justify-between border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--fg-muted)]">AI-detected pothole reports</span>
                    <span className="font-mono-data font-semibold text-[var(--fg)]">
                      {analytics.ai_metrics.ai_detected_reports}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--fg-muted)]">Citizen-confirmed AI reports</span>
                    <span className="font-mono-data font-semibold text-[var(--fg)]">
                      {analytics.ai_metrics.user_confirmed_ai_reports}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>14-Day Submission Volume</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.daily_counts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[var(--fg-muted)]">
                    No submissions recorded in the past 14 days.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {analytics.daily_counts.map((d) => (
                      <div key={d.date} className="flex items-center gap-3 text-xs">
                        <span className="w-24 shrink-0 font-mono-data text-[var(--fg-muted)]">{d.date}</span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-subtle)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent)]"
                            style={{ width: `${Math.max(8, Math.round((d.count / maxDaily) * 100))}%` }}
                          />
                        </div>
                        <span className="w-8 text-right font-mono-data font-semibold text-[var(--fg)]">
                          {d.count}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Area Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.area_distribution.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[var(--fg-muted)]">
                    No area breakdown available yet (or migration 003 pending).
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--fg-muted)]">
                          <th className="py-2 pr-3 font-semibold">Area</th>
                          <th className="py-2 px-3 text-right font-semibold">Total</th>
                          <th className="py-2 pl-3 text-right font-semibold">Unresolved</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)]">
                        {analytics.area_distribution.map((row) => (
                          <tr key={row.area_name}>
                            <td className="py-2.5 pr-3 font-medium text-[var(--fg)]">{row.area_name}</td>
                            <td className="py-2.5 px-3 text-right font-mono-data text-[var(--fg)]">{row.total}</td>
                            <td className="py-2.5 pl-3 text-right font-mono-data text-amber-700 dark:text-amber-400">
                              {row.unresolved}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Recent Report Activity</CardTitle>
              <Link href="/admin/reports" className="text-sm font-semibold text-[var(--accent)] hover:underline">
                Manage queue
              </Link>
            </CardHeader>
            <CardContent>
              {analytics.recent_activity.length === 0 ? (
                <EmptyState
                  title="No report activity yet"
                  description="Submitted citizen reports will appear here for triage and lifecycle management."
                />
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {analytics.recent_activity.map((item) => (
                    <Link
                      key={item.id}
                      href={`/admin/reports?report=${item.id}`}
                      className="flex flex-col gap-2 py-3 transition-colors hover:bg-[var(--surface-subtle)]/60 sm:flex-row sm:items-center sm:justify-between sm:rounded-lg sm:px-2"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-data text-xs font-semibold text-[var(--fg-muted)]">
                            {formatTrackingId(item.id)}
                          </span>
                          <IssueTypeBadge issueType={item.issue_type} />
                          <StatusBadge status={item.status} />
                          <SeverityBadge severity={item.severity} source="user_provided" />
                        </div>
                        <p className="line-clamp-1 text-sm text-[var(--fg)]">{item.description}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        {item.area_name && (
                          <p className="text-xs font-medium text-[var(--fg-muted)]">{item.area_name}</p>
                        )}
                        <p className="font-mono-data text-xs text-[var(--fg-muted)]">
                          {formatDateTime(item.updated_at)}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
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
