"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Compass, MapPin, Navigation, PlusCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import {
  AuthGate,
  Button,
  buttonClasses,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  ReportCardSkeleton,
  StatCardSkeleton,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import type { MyReportsResponse, PublicReportItem } from "@/lib/types";
import { formatDateTime, formatTrackingId } from "@/lib/utils";

function DashboardContent() {
  const { token, profile } = useAuth();
  const { t } = useLocale();
  const [data, setData] = useState<MyReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [nearbyState, setNearbyState] = useState<"idle" | "locating" | "loaded" | "denied" | "error">("idle");
  const [nearbyItems, setNearbyItems] = useState<PublicReportItem[]>([]);
  const [nearbyMessage, setNearbyMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    apiClient
      .getMyReports(token, { page: 1, page_size: 20 })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t.dashboard.loadFailed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, t.dashboard.loadFailed]);

  const loadNearbyIssues = () => {
    if (!navigator.geolocation) {
      setNearbyState("error");
      setNearbyMessage(t.dashboard.nearbyGeoUnavailable);
      return;
    }
    setNearbyState("locating");
    setNearbyMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        apiClient
          .getPublicReports({ lat, lng, radius_km: 10, page_size: 5 })
          .then((res) => {
            setNearbyItems(res.items);
            setNearbyState("loaded");
          })
          .catch((err) => {
            setNearbyState("error");
            setNearbyMessage(err instanceof Error ? err.message : t.dashboard.nearbyFetchFailed);
          });
      },
      () => {
        setNearbyState("denied");
        setNearbyMessage(t.dashboard.nearbyPermissionDenied);
      },
      { timeout: 10000 }
    );
  };

  const summary = data?.summary;
  const activeVerified = (summary?.verified ?? 0) + (summary?.in_progress ?? 0);
  const total = summary?.total ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.dashboard.welcome}${profile?.full_name ? `, ${profile.full_name}` : ""}`}
        description={t.dashboard.subtitle}
        actions={
          <>
            <Link href="/map" className={buttonClasses("outline", "md")}>
              <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              {t.nav.publicMap}
            </Link>
            <Link href="/report/new" className={buttonClasses("primary", "md")}>
              <PlusCircle className="h-4 w-4" aria-hidden="true" />
              {t.dashboard.newReport}
            </Link>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">{t.dashboard.totalSubmitted}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--fg)]">{total}</p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.dashboard.totalSubmittedHint}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">{t.dashboard.pendingReview}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                {(summary?.pending ?? 0) + (summary?.under_review ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                {summary?.pending ?? 0} {t.dashboard.submittedCountSuffix} &middot; {summary?.under_review ?? 0} {t.dashboard.underReviewCountSuffix}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">{t.dashboard.verifiedActive}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--accent)]">{activeVerified}</p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.dashboard.verifiedActiveHint}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">{t.dashboard.resolvedLabel}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {summary?.resolved ?? 0}
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.dashboard.resolvedHint}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {!loading && summary && total > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.statusOverviewTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)]" aria-label={t.dashboard.statusBarAriaLabel}>
              {summary.pending > 0 && (
                <div
                  style={{ width: `${(summary.pending / total) * 100}%` }}
                  className="bg-amber-500"
                  title={`${t.statuses.submitted}: ${summary.pending}`}
                />
              )}
              {summary.under_review > 0 && (
                <div
                  style={{ width: `${(summary.under_review / total) * 100}%` }}
                  className="bg-sky-500"
                  title={`${t.statuses.under_review}: ${summary.under_review}`}
                />
              )}
              {activeVerified > 0 && (
                <div
                  style={{ width: `${(activeVerified / total) * 100}%` }}
                  className="bg-teal-600"
                  title={`${t.dashboard.verifiedActive}: ${activeVerified}`}
                />
              )}
              {summary.resolved > 0 && (
                <div
                  style={{ width: `${(summary.resolved / total) * 100}%` }}
                  className="bg-emerald-600"
                  title={`${t.statuses.resolved}: ${summary.resolved}`}
                />
              )}
              {summary.rejected > 0 && (
                <div
                  style={{ width: `${(summary.rejected / total) * 100}%` }}
                  className="bg-rose-500"
                  title={`${t.statuses.rejected}: ${summary.rejected}`}
                />
              )}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[var(--fg-muted)]">
              <span>{t.statuses.submitted}: <strong className="text-[var(--fg)]">{summary.pending}</strong></span>
              <span>{t.statuses.under_review}: <strong className="text-[var(--fg)]">{summary.under_review}</strong></span>
              <span>{t.dashboard.verifiedActive}: <strong className="text-[var(--fg)]">{activeVerified}</strong></span>
              <span>{t.statuses.resolved}: <strong className="text-[var(--fg)]">{summary.resolved}</strong></span>
              <span>{t.statuses.rejected}: <strong className="text-[var(--fg)]">{summary.rejected}</strong></span>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t.dashboard.recentReports}</CardTitle>
            <Link href="/reports" className="text-sm font-semibold text-[var(--accent)] hover:underline">
              {t.dashboard.viewAll}
            </Link>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <ReportCardSkeleton />
                <ReportCardSkeleton />
              </div>
            ) : !data || data.items.length === 0 ? (
              <EmptyState
                title={t.dashboard.emptyTitle}
                description={t.dashboard.emptyDescription}
                action={
                  <Link href="/report/new" className={buttonClasses("primary", "sm")}>
                    {t.dashboard.submitFirst}
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {data.items.slice(0, 5).map((r) => (
                  <Link
                    key={r.id}
                    href={`/reports/${r.id}`}
                    className="flex flex-col gap-2 py-3.5 transition-colors hover:bg-[var(--surface-subtle)]/60 sm:flex-row sm:items-center sm:justify-between sm:px-2 sm:rounded-lg"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-data text-xs font-semibold text-[var(--fg-muted)]">
                          {formatTrackingId(r.id)}
                        </span>
                        <IssueTypeBadge issueType={r.issue_type} />
                        <StatusBadge status={r.status} />
                        <SeverityBadge severity={r.severity} source={r.severity_source} />
                      </div>
                      <p className="line-clamp-1 text-sm text-[var(--fg)]">{r.description}</p>
                    </div>
                    <span className="shrink-0 font-mono-data text-xs text-[var(--fg-muted)]">
                      {formatDateTime(r.created_at)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t.dashboard.nearbyTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
              {t.dashboard.nearbyPrivacyHint}
            </p>

            {nearbyState === "idle" && (
              <Button
                variant="outline"
                size="md"
                className="w-full"
                onClick={loadNearbyIssues}
              >
                <Navigation className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                {t.dashboard.nearbyButton}
              </Button>
            )}

            {nearbyState === "locating" && (
              <div className="space-y-2">
                <ReportCardSkeleton />
              </div>
            )}

            {(nearbyState === "denied" || nearbyState === "error") && (
              <div className="space-y-3">
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                  {nearbyMessage}
                </p>
                <Button variant="outline" size="sm" onClick={loadNearbyIssues}>
                  {t.dashboard.retryLocation}
                </Button>
              </div>
            )}

            {nearbyState === "loaded" && (
              <div className="space-y-3">
                {nearbyItems.length === 0 ? (
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-4 text-center text-xs text-[var(--fg-muted)]">
                    <Compass className="mx-auto mb-1.5 h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                    {t.dashboard.nearbyEmpty}
                  </div>
                ) : (
                  <ul className="divide-y divide-[var(--border)]">
                    {nearbyItems.map((item) => (
                      <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <IssueTypeBadge issueType={item.issue_type} />
                          {item.distance_km !== null && item.distance_km !== undefined && (
                            <span className="font-mono-data text-xs font-semibold text-[var(--accent)]">
                              {item.distance_km} {t.dashboard.kmAway}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-[var(--fg)]">{item.description}</p>
                        {item.area_name && (
                          <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">{item.area_name}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <Link href="/map" className={buttonClasses("ghost", "sm", "w-full")}>
                  {t.dashboard.openFullMap}
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function CitizenDashboardPage() {
  const { t } = useLocale();
  return (
    <AuthGate nextPath="/dashboard" description={t.dashboard.authGateDesc}>
      <DashboardContent />
    </AuthGate>
  );
}
