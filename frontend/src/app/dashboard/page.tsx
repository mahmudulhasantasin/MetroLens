"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Compass, MapPin, Navigation, PlusCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ContributionsCard } from "@/components/ContributionsCard";
import { useLocale } from "@/components/LocaleProvider";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import {
  AuthGate,
  Button,
  buttonClasses,
  EmptyState,
  PageHeader,
  ReportCardSkeleton,
  StatCardSkeleton,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import type { MyReportsResponse, PublicReportItem } from "@/lib/types";
import { cn, formatDateTime, formatTrackingId } from "@/lib/utils";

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

  const figures = [
    {
      label: t.dashboard.totalSubmitted,
      value: total,
      note: t.dashboard.totalSubmittedHint,
      tone: "ink" as const,
    },
    {
      label: t.dashboard.pendingReview,
      value: (summary?.pending ?? 0) + (summary?.under_review ?? 0),
      note: `${summary?.pending ?? 0} ${t.dashboard.submittedCountSuffix} · ${
        summary?.under_review ?? 0
      } ${t.dashboard.underReviewCountSuffix}`,
      tone: "active" as const,
    },
    {
      label: t.dashboard.verifiedActive,
      value: activeVerified,
      note: t.dashboard.verifiedActiveHint,
      tone: "press" as const,
    },
    {
      label: t.dashboard.resolvedLabel,
      value: summary?.resolved ?? 0,
      note: t.dashboard.resolvedHint,
      tone: "verified" as const,
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`${t.dashboard.welcome}${profile?.full_name ? `, ${profile.full_name}` : ""}`}
        description={t.dashboard.subtitle}
        actions={
          <>
            <Link href="/map" className={buttonClasses("outline", "md")}>
              <MapPin className="h-4 w-4 text-[var(--press)]" aria-hidden="true" />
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
          className="border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3.5 py-3 text-[12.5px] text-[var(--alert)]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-px border-y-2 border-[var(--ink)] bg-[var(--rule)] sm:grid-cols-2 lg:grid-cols-4">
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
          <StatCardSkeleton />
        </div>
      ) : (
        <section aria-label={t.dashboard.statusOverviewTitle} className="grid border-y-2 border-[var(--ink)] bg-[var(--sheet)] sm:grid-cols-2 lg:grid-cols-4">
          {figures.map((item, i) => (
            <div
              key={item.label}
              className={cn(
                "border-b border-[var(--rule)] px-4 py-5 sm:px-5 lg:border-b-0",
                i > 0 && "sm:border-l lg:border-l",
                i === 1 && "sm:border-l-0 lg:border-l",
                i === 2 && "sm:border-b-0"
              )}
            >
              <p className="dateline text-[var(--ink-3)]">{item.label}</p>
              <p
                className={cn(
                  "display mt-2 text-[clamp(2rem,3.4vw,2.6rem)] tabular-nums",
                  item.tone === "ink" && "text-[var(--ink)]",
                  item.tone === "active" && "text-[var(--active)]",
                  item.tone === "press" && "text-[var(--press)]",
                  item.tone === "verified" && "text-[var(--verified)]"
                )}
              >
                {item.value.toLocaleString()}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-3)]">{item.note}</p>
            </div>
          ))}
        </section>
      )}

      {!loading && summary && total > 0 && (
        <section aria-labelledby="status-overview-heading" className="border border-[var(--rule)] bg-[var(--sheet)]">
          <div className="flex items-center justify-between gap-3 border-b border-[var(--rule)] px-4 py-2.5">
            <h2 id="status-overview-heading" className="title-sm text-[14px] text-[var(--ink)]">
              {t.dashboard.statusOverviewTitle}
            </h2>
            <span className="dateline text-[var(--ink-3)]">{total} filed</span>
          </div>
          <div className="px-4 py-4">
            <div
              className="flex h-2.5 w-full overflow-hidden bg-[var(--sheet-deep)]"
              aria-label={t.dashboard.statusBarAriaLabel}
            >
              {[
                { count: summary.pending, color: "var(--active)", label: t.statuses.submitted },
                { count: summary.under_review, color: "var(--review)", label: t.statuses.under_review },
                { count: activeVerified, color: "var(--press)", label: t.dashboard.verifiedActive },
                { count: summary.resolved, color: "var(--verified)", label: t.statuses.resolved },
                { count: summary.rejected, color: "var(--rule-2)", label: t.statuses.rejected },
              ]
                .filter((seg) => seg.count > 0)
                .map((seg) => (
                  <div
                    key={seg.label}
                    style={{ width: `${(seg.count / total) * 100}%`, backgroundColor: seg.color }}
                    title={`${seg.label}: ${seg.count}`}
                  />
                ))}
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-5">
              {[
                { count: summary.pending, label: t.statuses.submitted },
                { count: summary.under_review, label: t.statuses.under_review },
                { count: activeVerified, label: t.dashboard.verifiedActive },
                { count: summary.resolved, label: t.statuses.resolved },
                { count: summary.rejected, label: t.statuses.rejected },
              ].map((seg) => (
                <div key={seg.label} className="flex items-baseline justify-between gap-2 border-t border-[var(--rule)] pt-1.5">
                  <dt className="text-[12px] text-[var(--ink-3)]">{seg.label}</dt>
                  <dd className="font-mono text-[12px] font-semibold text-[var(--ink)] tabular-nums">
                    {seg.count}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {token && <ContributionsCard token={token} />}

      <div className="grid gap-8 lg:grid-cols-3">
        <section aria-labelledby="recent-heading" className="lg:col-span-2">
          <div className="flex items-end justify-between gap-3 border-t-2 border-[var(--ink)] pt-3">
            <h2 id="recent-heading" className="title-sm text-[17px] text-[var(--ink)]">
              {t.dashboard.recentReports}
            </h2>
            <Link
              href="/reports"
              className="text-[12px] font-bold tracking-[0.04em] text-[var(--press)] uppercase underline decoration-1 underline-offset-4 hover:text-[var(--press-deep)]"
            >
              {t.dashboard.viewAll}
            </Link>
          </div>

          <div className="mt-3">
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
              <ol className="border-t border-[var(--rule)]">
                {data.items.slice(0, 5).map((r, i) => (
                  <li key={r.id} className="border-b border-[var(--rule)]">
                    <Link
                      href={`/reports/${r.id}`}
                      className="group grid grid-cols-[auto_1fr] items-start gap-x-3 py-3 transition-colors hover:bg-[var(--sheet)] sm:grid-cols-[auto_1fr_auto] sm:px-2"
                    >
                      <span className="mt-0.5 font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <span className="font-mono text-[12px] tracking-[0.06em] text-[var(--press)]">
                          {formatTrackingId(r.id)}
                        </span>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <IssueTypeBadge issueType={r.issue_type} />
                          <StatusBadge status={r.status} />
                          <SeverityBadge severity={r.severity} source={r.severity_source} />
                        </div>
                        <p className="mt-1.5 line-clamp-1 text-[13px] text-[var(--ink)]">
                          {r.description}
                        </p>
                      </div>
                      <span className="col-start-2 mt-1 self-start font-mono text-[12px] text-[var(--ink-3)] tabular-nums sm:col-start-3 sm:mt-0.5">
                        {formatDateTime(r.created_at)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section aria-labelledby="nearby-heading" className="lg:border-l lg:border-[var(--rule)] lg:pl-8">
          <div className="border-t-2 border-[var(--ink)] pt-3">
            <h2 id="nearby-heading" className="title-sm text-[15px] text-[var(--ink)]">
              {t.dashboard.nearbyTitle}
            </h2>
            <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--ink-3)]">
              {t.dashboard.nearbyPrivacyHint}
            </p>
          </div>

          <div className="mt-4 space-y-4">
            {nearbyState === "idle" && (
              <Button variant="outline" size="md" className="w-full" onClick={loadNearbyIssues}>
                <Navigation className="h-4 w-4 text-[var(--press)]" aria-hidden="true" />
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
                <p className="border-l-2 border-[var(--active)] bg-[var(--active-wash)] p-3 text-[12px] leading-relaxed text-[var(--active)]">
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
                  <div className="border border-dashed border-[var(--rule-2)] p-4 text-center text-[12px] text-[var(--ink-3)]">
                    <Compass className="mx-auto mb-1.5 h-5 w-5 text-[var(--press)]" aria-hidden="true" />
                    {t.dashboard.nearbyEmpty}
                  </div>
                ) : (
                  <ul className="border-t border-[var(--rule)]">
                    {nearbyItems.map((item) => (
                      <li key={item.id} className="border-b border-[var(--rule)] py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <IssueTypeBadge issueType={item.issue_type} />
                          {item.distance_km !== null && item.distance_km !== undefined && (
                            <span className="font-mono text-[12px] font-semibold text-[var(--press)] tabular-nums">
                              {item.distance_km} {t.dashboard.kmAway}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--ink)]">
                          {item.description}
                        </p>
                        {item.area_name && (
                          <p className="mt-0.5 text-[12px] text-[var(--ink-3)]">{item.area_name}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                <Link
                  href="/map"
                  className="inline-flex w-full items-center justify-center border border-[var(--ink)] px-3 py-2 text-[12px] font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--ink)] hover:text-[var(--paper)]"
                >
                  {t.dashboard.openFullMap}
                </Link>
              </div>
            )}
          </div>
        </section>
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
