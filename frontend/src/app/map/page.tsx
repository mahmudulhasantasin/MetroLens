"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { CheckCircle2, List, Map as MapIcon, MapPin, RotateCcw, Search, ShieldCheck, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { IssueTypeBadge, PriorityBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  ReportCardSkeleton,
  Select,
  useToast,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import { ISSUE_CATEGORIES } from "@/lib/constants";
import type { AreaHealthResponse, PublicReportItem } from "@/lib/types";
import type { BadgeTone } from "@/lib/constants";
import { cn, formatDateTime, formatTrackingId } from "@/lib/utils";

const PublicHazardMap = dynamic(
  () => import("@/components/LeafletMap").then((m) => m.PublicHazardMap),
  {
    ssr: false,
    loading: () => <MapLoading />,
  }
);

function MapLoading() {
  const { t } = useLocale();
  return (
    <div className="flex h-[460px] items-center justify-center border border-[var(--rule-2)] bg-[var(--sheet-deep)] lg:h-[580px]">
      <span className="dateline text-[var(--ink-3)]">{t.map.loadingMap}</span>
    </div>
  );
}

const HEALTH_TONE: Record<string, BadgeTone> = {
  Healthy: "emerald",
  Watch: "amber",
  Critical: "rose",
};

export default function PublicMapPage() {
  const { token } = useAuth();
  const { locale, t } = useLocale();
  const { pushToast } = useToast();

  const [reports, setReports] = useState<PublicReportItem[]>([]);
  const [selected, setSelected] = useState<PublicReportItem | null>(null);
  const [viewMode, setViewMode] = useState<"map" | "list">("map");

  const [issueType, setIssueType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [areaHealth, setAreaHealth] = useState<AreaHealthResponse | null>(null);
  const [areaHealthError, setAreaHealthError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    apiClient
      .getPublicReports(
        {
          issue_type: issueType || undefined,
          status: statusFilter || undefined,
          severity: severityFilter || undefined,
          search: searchQuery || undefined,
          page_size: 100,
        },
        token
      )
      .then((res) => {
        if (!active) return;
        setReports(res.items);
        setSelected((prev) =>
          prev ? (res.items.find((item) => item.id === prev.id) ?? null) : null
        );
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : t.map.loadFailed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [issueType, statusFilter, severityFilter, searchQuery, reloadTick, token, t.map.loadFailed]);

  useEffect(() => {
    let active = true;
    apiClient
      .getAreaHealth()
      .then((res) => {
        if (!active) return;
        setAreaHealth(res);
        setAreaHealthError(null);
      })
      .catch((err) => {
        if (!active) return;
        setAreaHealthError(err instanceof Error ? err.message : t.map.areaHealthUnavailable);
      });
    return () => {
      active = false;
    };
  }, [reloadTick, t.map.areaHealthUnavailable]);

  const handleToggleVerification = async (item: PublicReportItem) => {
    if (!token) return;
    setVerifyingId(item.id);
    try {
      const updated = item.viewer_verified
        ? await apiClient.unverifyPublicReport(token, item.id)
        : await apiClient.verifyPublicReport(token, item.id);
      setReports((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                verification_count: updated.verification_count,
                viewer_verified: updated.viewer_verified,
              }
            : row
        )
      );
      setSelected((prev) =>
        prev && prev.id === item.id
          ? {
              ...prev,
              verification_count: updated.verification_count,
              viewer_verified: updated.viewer_verified,
            }
          : prev
      );
      pushToast({
        tone: "success",
        title: updated.viewer_verified
          ? t.map.communityConfirmedToast
          : t.map.communityRemovedToast,
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: err instanceof Error ? err.message : t.map.communityFailedToast,
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const clearFilters = () => {
    setIssueType("");
    setStatusFilter("");
    setSeverityFilter("");
    setSearchInput("");
    setSearchQuery("");
  };

  const hasFilters = Boolean(issueType || statusFilter || severityFilter || searchQuery);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.map.title}
        description={t.map.subtitle}
        actions={
          <div className="inline-flex border border-[var(--rule-2)] bg-[var(--sheet)]">
            {(
              [
                { key: "map" as const, label: t.map.mapView, Icon: MapIcon },
                { key: "list" as const, label: t.map.listView, Icon: List },
              ]
            ).map((opt, i) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setViewMode(opt.key)}
                aria-pressed={viewMode === opt.key}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 px-3 text-[12px] font-semibold transition-colors",
                  i > 0 && "border-l border-[var(--rule-2)]",
                  viewMode === opt.key
                    ? "bg-[var(--ink)] text-[var(--paper)]"
                    : "text-[var(--ink-3)] hover:bg-[var(--sheet-deep)] hover:text-[var(--ink)]"
                )}
              >
                <opt.Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid border border-[var(--rule)] bg-[var(--sheet)] sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative border-b border-[var(--rule)] sm:col-span-2 sm:border-r lg:border-b-0">
          <label htmlFor="map-search" className="sr-only">
            {t.map.searchLabel}
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-3)]"
            aria-hidden="true"
          />
          <input
            id="map-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t.map.searchPlaceholder}
            className="h-11 w-full bg-transparent pr-3 pl-9 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]"
          />
        </div>

        <div className="border-b border-[var(--rule)] lg:border-r lg:border-b-0">
          <label htmlFor="map-category" className="sr-only">
            {t.map.filterCategory}
          </label>
          <Select
            id="map-category"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">{t.map.allCategories}</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {t.categories[c.value] ?? c.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="border-b border-[var(--rule)] sm:border-r sm:border-b-0">
          <label htmlFor="map-status" className="sr-only">
            {t.map.filterStatus}
          </label>
          <Select
            id="map-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">{t.map.allPublicStatuses}</option>
            <option value="verified">{t.statuses.verified}</option>
            <option value="in_progress">{t.statuses.in_progress}</option>
            <option value="resolved">{t.statuses.resolved}</option>
          </Select>
        </div>

        <div>
          <label htmlFor="map-severity" className="sr-only">
            {t.map.filterSeverity}
          </label>
          <Select
            id="map-severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">{t.map.allSeverities}</option>
            <option value="high">{t.severities.high}</option>
            <option value="medium">{t.severities.medium}</option>
            <option value="low">{t.severities.low}</option>
          </Select>
        </div>
      </div>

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

      <div className={cn("grid gap-5", selected ? "lg:grid-cols-3" : "grid-cols-1")}>
        <div className={selected ? "min-w-0 lg:col-span-2" : "min-w-0"}>
          {viewMode === "map" ? (
            <PublicHazardMap
              reports={reports}
              selectedId={selected?.id ?? null}
              onSelectReport={(r) => setSelected(r)}
              heightClass="h-[460px] lg:h-[580px]"
            />
          ) : loading ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <ReportCardSkeleton />
              <ReportCardSkeleton />
              <ReportCardSkeleton />
              <ReportCardSkeleton />
            </div>
          ) : reports.length === 0 ? (
            <EmptyState
              title={t.map.noHazardsTitle}
              description={t.map.noHazardsDescription}
              action={
                hasFilters ? (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    {t.map.resetFilters}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid border-t border-l border-[var(--rule)] sm:grid-cols-2">
              {reports.map((r, i) => {
                const isSelected = selected?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelected(r)}
                    className={cn(
                      "group border-r border-b border-[var(--rule)] p-4 text-left transition-colors",
                      "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
                      isSelected
                        ? "bg-[var(--press-wash)]"
                        : "bg-[var(--sheet)] hover:bg-[var(--sheet-deep)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-baseline gap-2">
                        <span className="font-mono text-[12px] text-[var(--press)] tabular-nums">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="font-mono text-[12px] tracking-[0.06em] text-[var(--ink-3)]">
                          {formatTrackingId(r.id)}
                        </span>
                      </span>
                      <span className="font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                        {formatDateTime(r.updated_at)}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <IssueTypeBadge issueType={r.issue_type} />
                      <StatusBadge status={r.status} />
                      <SeverityBadge severity={r.severity} source={r.severity_source} />
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--ink)]">
                      {r.description}
                    </p>
                    {r.area_name && (
                      <p className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-[var(--ink-3)]">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        {r.area_name}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {selected && (
          <aside aria-label={t.map.selectedDetailsAria}>
            <div className="sticky top-24 border border-[var(--rule-ink)] bg-[var(--sheet)]">
              <div className="flex items-start justify-between gap-2 border-b-2 border-[var(--ink)] px-4 py-2.5">
                <div>
                  <span className="dateline text-[var(--press)]">{formatTrackingId(selected.id)}</span>
                  <h2 className="title-sm mt-1 text-[15px] text-[var(--ink)]">{t.map.publicHazardDetail}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close issue detail panel"
                  className="-mt-1 -mr-1 p-1.5 text-[var(--ink-3)] transition-colors hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-4 px-4 py-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <IssueTypeBadge issueType={selected.issue_type} />
                  <StatusBadge status={selected.status} />
                  <SeverityBadge severity={selected.severity} source={selected.severity_source} />
                </div>

                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
                  {selected.description}
                </p>

                <dl className="divide-y divide-[var(--rule)] border-t border-[var(--rule)] text-[12px]">
                  {[
                    { label: "Area", value: selected.area_name || "Coordinates only", mono: false },
                    {
                      label: "Coordinates",
                      value: `${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(5)}`,
                      mono: true,
                    },
                    {
                      label: "Detection provenance",
                      value: selected.ai_detected
                        ? `AI screened (${Math.round((selected.ai_confidence ?? 0) * 100)}%)`
                        : "Manual citizen report",
                      mono: false,
                    },
                    {
                      label: "Last updated",
                      value: formatDateTime(selected.updated_at),
                      mono: true,
                    },
                    {
                      label: "Community confirmations",
                      value: String(selected.verification_count ?? 0),
                      mono: true,
                    },
                  ].map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-3 py-2">
                      <dt className="text-[var(--ink-3)]">{row.label}</dt>
                      <dd
                        className={cn(
                          "max-w-[60%] text-right font-medium text-[var(--ink)]",
                          row.mono && "font-mono text-[12px] tabular-nums"
                        )}
                      >
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                {selected.priority && (
                  <div className="border border-[var(--rule)] bg-[var(--paper)] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[12px] font-bold tracking-[0.06em] uppercase text-[var(--ink-2)]">
                        {t.map.rulePriorityTitle}
                      </span>
                      <PriorityBadge priority={selected.priority} />
                    </div>
                    {selected.priority.reasons.length > 0 && (
                      <ul className="mt-2 space-y-1 text-[12px] leading-relaxed text-[var(--ink-3)]">
                        {selected.priority.reasons.map((reason, idx) => (
                          <li key={idx} className="flex gap-1.5">
                            <span className="text-[var(--press)]" aria-hidden="true">
                              —
                            </span>
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {selected.status !== "resolved" && (
                  <div className="border-t border-[var(--rule)] pt-3.5">
                    {token ? (
                      <Button
                        type="button"
                        variant={selected.viewer_verified ? "secondary" : "primary"}
                        size="md"
                        className="w-full"
                        loading={verifyingId === selected.id}
                        onClick={() => handleToggleVerification(selected)}
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {selected.viewer_verified ? t.map.confirmedIssue : t.map.confirmIssue} (
                        {selected.verification_count ?? 0})
                      </Button>
                    ) : (
                      <Link
                        href="/login?next=/map"
                        className="inline-flex w-full items-center justify-center gap-1.5 border border-[var(--rule-2)] px-3 py-2.5 text-[12px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--ink)] hover:bg-[var(--sheet-deep)]"
                      >
                        <ShieldCheck className="h-4 w-4 text-[var(--press)]" aria-hidden="true" />
                        {t.map.signInToConfirm}
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y border-[var(--rule)] py-2.5">
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ink-3)]">
          <span>
            {loading
              ? t.map.loadingHazards
              : `${reports.length} ${
                  locale === "bn"
                    ? "অনুমোদিত পাবলিক সমস্যা"
                    : `approved public hazard${reports.length === 1 ? "" : "s"}`
                }`}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-[var(--press)] underline decoration-1 underline-offset-2 hover:text-[var(--press-deep)]"
            >
              {t.map.resetFilters}
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-[var(--ink-3)]">
          {[
            { color: "var(--press)", label: t.map.highSeverity },
            { color: "var(--verified)", label: t.statuses.resolved },
          ].map((key) => (
            <span key={key.label} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2" style={{ backgroundColor: key.color }} aria-hidden="true" />
              {key.label}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="flex gap-[3px]" aria-hidden="true">
              {ISSUE_CATEGORIES.slice(0, 3).map((c) => (
                <span
                  key={c.value}
                  className="h-2 w-2"
                  style={{ backgroundColor: c.markerColor }}
                />
              ))}
            </span>
            {t.map.legendVerified}
          </span>
        </div>
      </div>

      <section aria-labelledby="area-health-heading">
        <div className="flex flex-wrap items-end justify-between gap-3 border-t-2 border-[var(--ink)] pt-3">
          <div>
            <h2 id="area-health-heading" className="title-sm text-[17px] text-[var(--ink)]">
              {t.map.areaHealthTitle}
            </h2>
            <p className="mt-1 max-w-[72ch] text-[12px] leading-relaxed text-[var(--ink-3)]">
              {locale === "bn"
                ? t.map.areaHealthMethodology
                : (areaHealth?.methodology ?? t.map.areaHealthMethodology)}
            </p>
          </div>
          {locale !== "bn" && areaHealth?.disclaimer && (
            <p className="max-w-[38ch] text-[12px] leading-relaxed text-[var(--ink-3)]">
              {areaHealth.disclaimer}
            </p>
          )}
        </div>

        {areaHealthError ? (
          <p className="mt-3 border border-[var(--rule)] px-4 py-3 text-[12px] text-[var(--ink-3)]">
            {areaHealthError}
          </p>
        ) : !areaHealth || areaHealth.items.length === 0 ? (
          <p className="mt-3 border border-dashed border-[var(--rule-2)] px-4 py-6 text-[12px] text-[var(--ink-3)]">
            {t.map.areaHealthEmpty}
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto border border-[var(--rule)]">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--ink)] bg-[var(--sheet)]">
                  {["Area", "Active", "Resolved", "Resolution", "Health"].map((head, i) => (
                    <th
                      key={head}
                      scope="col"
                      className={cn(
                        "dateline px-3 py-2 font-semibold text-[var(--ink-3)]",
                        i > 0 && "text-right"
                      )}
                    >
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rule)]">
                {areaHealth.items.map((area) => (
                  <tr key={area.area_name} className="bg-[var(--sheet)] transition-colors hover:bg-[var(--paper)]">
                    <th scope="row" className="px-3 py-2.5 text-left text-[12.5px] font-semibold text-[var(--ink)]">
                      {area.area_name}
                    </th>
                    <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[var(--ink-2)] tabular-nums">
                      {area.active_issues}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[var(--ink-2)] tabular-nums">
                      {area.resolved_issues}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[var(--ink-2)] tabular-nums">
                      {area.resolution_rate_pct}%
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <Badge tone={HEALTH_TONE[area.health_label] ?? "neutral"}>
                        {area.health_label}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
