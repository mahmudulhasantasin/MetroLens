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
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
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
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-sm text-[var(--fg-muted)]">
        Loading OpenStreetMap...
      </div>
    ),
  }
);

export default function PublicMapPage() {
  const { token } = useAuth();
  const { t } = useLocale();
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
        setError(err instanceof Error ? err.message : "Failed to load public hazards.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [issueType, statusFilter, severityFilter, searchQuery, reloadTick, token]);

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
        setAreaHealthError(err instanceof Error ? err.message : "Area health unavailable.");
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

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
          ? "Community confirmation recorded."
          : "Community confirmation removed.",
      });
    } catch (err) {
      pushToast({
        tone: "error",
        title: err instanceof Error ? err.message : "Could not update community confirmation.",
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
    <div className="space-y-5">
      <PageHeader
        title={t.map.title}
        description={t.map.subtitle}
        actions={
          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              aria-pressed={viewMode === "map"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "map"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {t.map.mapView}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-pressed={viewMode === "list"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                viewMode === "list"
                  ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg)]"
              )}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              {t.map.listView}
            </button>
          </div>
        }
      />

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t.map.searchPlaceholder}
            aria-label="Search public hazards by area or description"
            className="pl-9"
          />
        </div>

        <Select
          value={issueType}
          onChange={(e) => setIssueType(e.target.value)}
          aria-label="Filter by issue category"
        >
          <option value="">{t.map.allCategories}</option>
          {ISSUE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {t.categories[c.value] ?? c.label}
            </option>
          ))}
        </Select>

        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by public status"
        >
          <option value="">{t.map.allPublicStatuses}</option>
          <option value="verified">{t.statuses.verified}</option>
          <option value="in_progress">{t.statuses.in_progress}</option>
          <option value="resolved">{t.statuses.resolved}</option>
        </Select>

        <Select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          aria-label="Filter by severity"
        >
          <option value="">{t.map.allSeverities}</option>
          <option value="high">{t.severities.high}</option>
          <option value="medium">{t.severities.medium}</option>
          <option value="low">{t.severities.low}</option>
        </Select>
      </div>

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

      <div className={cn("grid gap-5", selected ? "lg:grid-cols-3" : "grid-cols-1")}>
        <div className={selected ? "lg:col-span-2" : ""}>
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
              icon={<MapPin className="h-5 w-5" aria-hidden="true" />}
              title="No approved public hazards match these filters"
              description="Only moderator-verified, in-progress, and resolved hazards appear here."
              action={
                hasFilters ? (
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Reset Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {reports.map((r) => {
                const isSelected = selected?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelected(r)}
                    className={cn(
                      "rounded-xl border p-4 text-left transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
                        : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]/60"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-data text-xs font-semibold text-[var(--fg-muted)]">
                        {formatTrackingId(r.id)}
                      </span>
                      <span className="font-mono-data text-xs text-[var(--fg-muted)]">
                        {formatDateTime(r.updated_at)}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <IssueTypeBadge issueType={r.issue_type} />
                      <StatusBadge status={r.status} />
                      <SeverityBadge severity={r.severity} source={r.severity_source} />
                    </div>
                    <p className="mt-2.5 line-clamp-2 text-sm text-[var(--fg)]">{r.description}</p>
                    {r.area_name && (
                      <p className="mt-1.5 text-xs font-medium text-[var(--fg-muted)]">{r.area_name}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {selected && (
          <aside aria-label="Selected hazard details">
            <Card className="sticky top-20">
              <CardHeader className="flex-row items-start justify-between gap-2 border-b border-[var(--border)] pb-4">
                <div>
                  <span className="font-mono-data text-xs font-semibold text-[var(--fg-muted)]">
                    {formatTrackingId(selected.id)}
                  </span>
                  <CardTitle className="mt-1">Public Hazard Detail</CardTitle>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close issue detail panel"
                  className="rounded-lg p-1.5 text-[var(--fg-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--fg)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <IssueTypeBadge issueType={selected.issue_type} />
                  <StatusBadge status={selected.status} />
                  <SeverityBadge severity={selected.severity} source={selected.severity_source} />
                </div>

                <p className="whitespace-pre-wrap leading-relaxed text-[var(--fg)]">{selected.description}</p>

                <dl className="space-y-2.5 border-t border-[var(--border)] pt-3 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--fg-muted)]">Area</dt>
                    <dd className="font-medium text-[var(--fg)]">{selected.area_name || "Coordinates only"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--fg-muted)]">Coordinates</dt>
                    <dd className="font-mono-data font-medium text-[var(--fg)]">
                      {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--fg-muted)]">Detection Provenance</dt>
                    <dd className="font-medium text-[var(--fg)]">
                      {selected.ai_detected
                        ? `AI screened (${Math.round((selected.ai_confidence ?? 0) * 100)}%)`
                        : "Manual citizen report"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--fg-muted)]">Last Updated</dt>
                    <dd className="font-mono-data text-[var(--fg)]">{formatDateTime(selected.updated_at)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-[var(--fg-muted)]">Community Confirmations</dt>
                    <dd className="font-mono-data font-semibold text-[var(--fg)]">
                      {selected.verification_count ?? 0}
                    </dd>
                  </div>
                </dl>

                {selected.priority && (
                  <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/70 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--fg)]">{t.map.rulePriorityTitle}</span>
                      <PriorityBadge priority={selected.priority} />
                    </div>
                    {selected.priority.reasons.length > 0 && (
                      <ul className="list-disc space-y-1 pl-4 text-[var(--fg-muted)]">
                        {selected.priority.reasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {selected.status !== "resolved" && (
                  <div className="border-t border-[var(--border)] pt-3">
                    {token ? (
                      <Button
                        type="button"
                        variant={selected.viewer_verified ? "secondary" : "primary"}
                        size="sm"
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
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)]"
                      >
                        <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                        {t.map.signInToConfirm}
                      </Link>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </aside>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--fg-muted)]">
        <div className="flex items-center gap-2">
          <span>
            {loading ? "Loading approved public hazards..." : `Showing ${reports.length} approved public hazard(s).`}
          </span>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="font-semibold text-[var(--accent)] hover:underline">
              Clear filters
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
            High Severity
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-700" aria-hidden="true" />
            Verified (Category Color)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
            Resolved
          </span>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t.map.areaHealthTitle}</CardTitle>
          <CardDescription>
            {areaHealth?.methodology ??
              "Transparent aggregate indicator computed from moderator-approved public reports per area."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {areaHealthError ? (
            <p className="text-xs text-[var(--fg-muted)]">{areaHealthError}</p>
          ) : !areaHealth || areaHealth.items.length === 0 ? (
            <p className="text-sm text-[var(--fg-muted)]">{t.map.areaHealthEmpty}</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {areaHealth.items.map((area) => {
                const tone: BadgeTone =
                  area.health_label === "Healthy"
                    ? "emerald"
                    : area.health_label === "Watch"
                      ? "amber"
                      : "rose";
                return (
                  <div
                    key={area.area_name}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/50 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--fg)]">{area.area_name}</span>
                      <Badge tone={tone}>{area.health_label}</Badge>
                    </div>
                    <dl className="mt-2.5 grid grid-cols-3 gap-2 font-mono-data">
                      <div>
                        <dt className="text-[11px] text-[var(--fg-muted)]">Active</dt>
                        <dd className="font-semibold text-[var(--fg)]">{area.active_issues}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--fg-muted)]">Resolved</dt>
                        <dd className="font-semibold text-[var(--fg)]">{area.resolved_issues}</dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-[var(--fg-muted)]">Resolution</dt>
                        <dd className="font-semibold text-[var(--fg)]">{area.resolution_rate_pct}%</dd>
                      </div>
                    </dl>
                  </div>
                );
              })}
            </div>
          )}
          {areaHealth?.disclaimer && (
            <p className="border-t border-[var(--border)] pt-3 text-xs text-[var(--fg-muted)]">
              {areaHealth.disclaimer}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
