"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  RotateCcw,
  Search,
  ShieldCheck,
  Upload,
  Wrench,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useAuth } from "@/components/AuthProvider";
import { BboxOverlay } from "@/components/BboxOverlay";
import { ReportTimeline } from "@/components/ReportTimeline";
import {
  DepartmentBadge,
  IssueTypeBadge,
  JurisdictionBadge,
  SeverityBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import {
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  FormField,
  PageHeader,
  ReportCardSkeleton,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import { ISSUE_CATEGORIES } from "@/lib/constants";
import type { ReportDetail, ReportStatus, SeverityLevel } from "@/lib/types";
import { cn, formatDateTime, formatTrackingId } from "@/lib/utils";

const ALLOWED_NEXT_ACTIONS: Record<ReportStatus, Array<{ status: ReportStatus; label: string; destructive?: boolean }>> = {
  pending: [
    { status: "under_review", label: "Mark Under Review" },
    { status: "verified", label: "Verify & Publish" },
    { status: "rejected", label: "Reject", destructive: true },
  ],
  submitted: [
    { status: "under_review", label: "Mark Under Review" },
    { status: "verified", label: "Verify & Publish" },
    { status: "rejected", label: "Reject", destructive: true },
  ],
  under_review: [
    { status: "verified", label: "Verify & Publish" },
    { status: "rejected", label: "Reject", destructive: true },
  ],
  verified: [
    { status: "in_progress", label: "Start Work (In Progress)" },
    { status: "resolved", label: "Mark Resolved" },
    { status: "rejected", label: "Reject", destructive: true },
  ],
  in_progress: [
    { status: "resolved", label: "Mark Resolved" },
    { status: "verified", label: "Return to Verified" },
    { status: "rejected", label: "Reject", destructive: true },
  ],
  resolved: [{ status: "under_review", label: "Reopen Under Review" }],
  rejected: [{ status: "under_review", label: "Reopen Under Review" }],
};

function actionIcon(st: ReportStatus) {
  switch (st) {
    case "under_review":
      return <Clock className="h-3.5 w-3.5" aria-hidden="true" />;
    case "verified":
      return <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />;
    case "in_progress":
      return <Wrench className="h-3.5 w-3.5" aria-hidden="true" />;
    case "resolved":
      return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
    case "rejected":
      return <XCircle className="h-3.5 w-3.5" aria-hidden="true" />;
    default:
      return null;
  }
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="dateline text-[var(--ink-3)]">{children}</p>;
}

function AdminReportsQueueContent() {
  const { token, profile } = useAuth();
  const { pushToast } = useToast();
  const searchParams = useSearchParams();
  const preselectedId = searchParams.get("report");

  const [reports, setReports] = useState<ReportDetail[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [selected, setSelected] = useState<ReportDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [statusFilter, setStatusFilter] = useState("");
  const [issueType, setIssueType] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [adminNotes, setAdminNotes] = useState("");
  const [overrideSeverity, setOverrideSeverity] = useState<SeverityLevel | "">("");

  const [confirmTarget, setConfirmTarget] = useState<ReportStatus | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [markResolved, setMarkResolved] = useState(true);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!token || profile?.role !== "admin") return;
    let active = true;
    apiClient
      .getAdminReports(token, {
        status: statusFilter || undefined,
        issue_type: issueType || undefined,
        severity: severityFilter || undefined,
        search: searchQuery || undefined,
        page,
        page_size: pageSize,
      })
      .then((res) => {
        if (!active) return;
        setReports(res.items);
        setTotal(res.total);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load moderation queue.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, profile, statusFilter, issueType, severityFilter, searchQuery, page, reloadTick]);

  const openReport = async (r: ReportDetail) => {
    setSelected(r);
    setAdminNotes(r.admin_notes ?? "");
    setOverrideSeverity(r.severity);
    setEvidenceFile(null);
    setEvidenceNotes(r.resolution_notes ?? "");
    if (!token) return;
    setDetailLoading(true);
    try {
      const full = await apiClient.getReportById(token, r.id);
      setSelected(full);
      setAdminNotes(full.admin_notes ?? "");
      setOverrideSeverity(full.severity);
      setEvidenceNotes(full.resolution_notes ?? "");
    } catch {
      // Keep list item fallback if detail refresh fails transiently.
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (!preselectedId || !token || profile?.role !== "admin") return;
    if (selected?.id === preselectedId) return;
    let active = true;
    void apiClient
      .getReportById(token, preselectedId)
      .then((full) => {
        if (!active) return;
        setSelected(full);
        setAdminNotes(full.admin_notes ?? "");
        setOverrideSeverity(full.severity);
        setEvidenceNotes(full.resolution_notes ?? "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [preselectedId, selected?.id, token, profile]);

  const executeTransition = async (targetStatus: ReportStatus, reason?: string) => {
    if (!token || !selected) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiClient.updateAdminReportStatus(token, selected.id, {
        status: targetStatus,
        admin_notes: adminNotes,
        reason,
        severity: overrideSeverity || undefined,
      });
      setSelected(updated);
      setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setConfirmTarget(null);
      setRejectOpen(false);
      setRejectReason("");
      pushToast({
        tone: "success",
        title: `Status updated to ${targetStatus.replace(/_/g, " ")}`,
        description: formatTrackingId(updated.id),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update report status.";
      setError(msg);
      pushToast({ tone: "error", title: "Status update failed", description: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await executeTransition(selected.status);
  };

  const handleUploadEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selected || !evidenceFile) {
      setError("Please select a resolution photo.");
      return;
    }
    if (evidenceFile.size > 5 * 1024 * 1024) {
      setError("Resolution photo exceeds the 5 MB upload limit.");
      return;
    }
    if (evidenceNotes.trim().length < 5) {
      setError("Please enter a resolution description (at least 5 characters).");
      return;
    }

    setUploadingEvidence(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", evidenceFile);
      form.append("resolution_notes", evidenceNotes.trim());
      form.append("mark_resolved", String(markResolved));

      const updated = await apiClient.uploadResolutionEvidence(token, selected.id, form);
      setSelected(updated);
      setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setEvidenceFile(null);
      pushToast({
        tone: "success",
        title: "Resolution evidence uploaded",
        description: markResolved ? "Report marked as resolved." : undefined,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to upload resolution evidence.";
      setError(msg);
      pushToast({ tone: "error", title: "Upload failed", description: msg });
    } finally {
      setUploadingEvidence(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const nextActions = selected ? (ALLOWED_NEXT_ACTIONS[selected.status] ?? []) : [];
  const canAttachEvidence =
    selected !== null && ["verified", "in_progress", "resolved"].includes(selected.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Moderation Queue"
        description="Inspect citizen evidence, enforce verified lifecycle transitions, and attach resolution proof."
      />

      <div className="grid border border-[var(--rule)] bg-[var(--sheet)] sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative border-b border-[var(--rule)] sm:col-span-2 sm:border-r lg:border-b-0">
          <label htmlFor="queue-search" className="sr-only">
            Search moderation queue
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-3)]"
            aria-hidden="true"
          />
          <input
            id="queue-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search description, area, or notes…"
            className="h-11 w-full bg-transparent pr-3 pl-9 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-3)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]"
          />
        </div>

        <div className="border-b border-[var(--rule)] lg:border-r lg:border-b-0">
          <label htmlFor="queue-category" className="sr-only">
            Filter queue by category
          </label>
          <Select
            id="queue-category"
            value={issueType}
            onChange={(e) => {
              setIssueType(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">All Categories</option>
            {ISSUE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.shortLabel}
              </option>
            ))}
          </Select>
        </div>

        <div className="border-b border-[var(--rule)] sm:border-r sm:border-b-0">
          <label htmlFor="queue-status" className="sr-only">
            Filter queue by status
          </label>
          <Select
            id="queue-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">All Statuses</option>
            <option value="pending">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="verified">Verified</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>

        <div>
          <label htmlFor="queue-severity" className="sr-only">
            Filter queue by severity
          </label>
          <Select
            id="queue-severity"
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-none border-0 bg-transparent px-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
          >
            <option value="">All Severities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </Select>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3.5 py-3"
        >
          <span className="text-[12px] text-[var(--alert)]">{error}</span>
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

      <div className="grid gap-6 lg:grid-cols-12">
        <div className={cn("lg:col-span-5", selected ? "hidden lg:block" : "")}>
          <div className="flex items-center justify-between border-t-2 border-[var(--ink)] pt-2">
            <SectionLabel>Queue · {total} filed</SectionLabel>
            <SectionLabel>
              Page {page}/{totalPages}
            </SectionLabel>
          </div>

          {loading ? (
            <div className="mt-2 space-y-2">
              <ReportCardSkeleton />
              <ReportCardSkeleton />
              <ReportCardSkeleton />
            </div>
          ) : reports.length === 0 ? (
            <div className="mt-2">
              <EmptyState
                title="No reports match filters"
                description="Adjust your search query or filters to view other submissions."
                action={
                  statusFilter || issueType || severityFilter || searchQuery ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setStatusFilter("");
                        setIssueType("");
                        setSeverityFilter("");
                        setSearchInput("");
                        setSearchQuery("");
                        setPage(1);
                      }}
                    >
                      Clear Filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <ol className="mt-2 border-t border-[var(--rule)]">
                {reports.map((r, i) => {
                  const isSelected = selected?.id === r.id;
                  return (
                    <li key={r.id} className="border-b border-[var(--rule)]">
                      <button
                        type="button"
                        onClick={() => void openReport(r)}
                        className={cn(
                          "w-full px-2 py-3 text-left transition-colors",
                          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
                          isSelected ? "bg-[var(--press-wash)]" : "hover:bg-[var(--sheet)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-baseline gap-2">
                            <span className="font-mono text-[12px] text-[var(--press)] tabular-nums">
                              {String((page - 1) * pageSize + i + 1).padStart(2, "0")}
                            </span>
                            <span className="font-mono text-[12px] tracking-[0.06em] text-[var(--ink-3)]">
                              {formatTrackingId(r.id)}
                            </span>
                          </span>
                          <span className="font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                            {formatDateTime(r.created_at)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <IssueTypeBadge issueType={r.issue_type} />
                          <StatusBadge status={r.status} />
                          <SeverityBadge severity={r.severity} source={r.severity_source} />
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--ink)]">
                          {r.description}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-[var(--ink-3)]">
                          <span>
                            {r.ai_detected
                              ? `AI ${Math.round((r.ai_confidence ?? 0) * 100)}%`
                              : "Manual"}
                          </span>
                          {r.area_name && <span className="truncate font-medium">{r.area_name}</span>}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>

              {totalPages > 1 && (
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--rule)] pt-2.5">
                  <span className="font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                    {total} records
                  </span>
                  <div className="flex gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-7">
          {!selected ? (
            <div className="flex min-h-[18rem] items-center justify-center border border-dashed border-[var(--rule-2)] bg-[var(--sheet)] px-6 py-10">
              <p className="max-w-[42ch] text-center text-[12.5px] leading-relaxed text-[var(--ink-3)]">
                Select a report from the queue to inspect evidence, review lifecycle history, and take
                moderation action.
              </p>
            </div>
          ) : (
            <article className="border border-[var(--rule-ink)] bg-[var(--sheet)]">
              <div className="border-b-2 border-[var(--ink)] px-4 py-3">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="mb-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--press)] lg:hidden"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to queue
                </button>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[12px] font-semibold tracking-[0.06em] text-[var(--ink)]">
                    {formatTrackingId(selected.id)}
                  </span>
                  <span className="dateline text-[var(--ink-3)]">
                    {detailLoading ? "Refreshing…" : "Evidence file"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <IssueTypeBadge issueType={selected.issue_type} />
                  <StatusBadge status={selected.status} />
                  <SeverityBadge severity={selected.severity} source={selected.severity_source} />
                  {selected.jurisdiction && <JurisdictionBadge jurisdiction={selected.jurisdiction} />}
                  {selected.assigned_department && (
                    <DepartmentBadge department={selected.assigned_department} />
                  )}
                </div>
              </div>

              <div className="space-y-6 px-4 py-4">
                {detailLoading && <Skeleton className="h-5 w-48" />}

                {selected.image_url && (
                  <BboxOverlay
                    imageUrl={selected.image_url}
                    alt="Citizen submitted road evidence"
                    detections={selected.bounding_boxes}
                  />
                )}

                <div>
                  <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink)]">
                    {selected.description}
                  </p>
                  <dl className="mt-3 grid gap-x-5 gap-y-2 border-y border-[var(--rule)] py-2.5 text-[12px] sm:grid-cols-2">
                    {[
                      {
                        label: "Coordinates",
                        value: `${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(
                          5
                        )} (${selected.location_source.toUpperCase()})`,
                        mono: true,
                      },
                      {
                        label: "Area / landmark",
                        value: selected.area_name || "Not specified",
                      },
                      {
                        label: "AI confirmation",
                        value:
                          selected.user_confirmed_ai === null
                            ? "N/A (manual)"
                            : selected.user_confirmed_ai
                              ? "Confirmed by citizen"
                              : "Rejected by citizen",
                      },
                      {
                        label: "Submitted",
                        value: formatDateTime(selected.created_at),
                        mono: true,
                      },
                    ].map((row) => (
                      <div key={row.label}>
                        <dt className="text-[var(--ink-3)]">{row.label}</dt>
                        <dd
                          className={cn(
                            "mt-0.5 font-medium text-[var(--ink)]",
                            row.mono && "font-mono text-[12px] tabular-nums"
                          )}
                        >
                          {row.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {nextActions.length > 0 && (
                  <section>
                    <SectionLabel>Lifecycle actions</SectionLabel>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {nextActions.map((act) => (
                        <Button
                          key={act.status}
                          size="sm"
                          variant={
                            act.destructive ? "danger" : act.status === "verified" ? "primary" : "outline"
                          }
                          disabled={saving}
                          onClick={() => {
                            if (act.status === "rejected") {
                              setRejectReason(adminNotes.trim());
                              setRejectOpen(true);
                            } else {
                              setConfirmTarget(act.status);
                            }
                          }}
                        >
                          {actionIcon(act.status)}
                          {act.label}
                        </Button>
                      ))}
                    </div>
                  </section>
                )}

                <form onSubmit={handleSaveMetadata} className="space-y-3 border-t border-[var(--rule)] pt-4">
                  <SectionLabel>Severity verification &amp; internal notes</SectionLabel>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField id="admin-severity" label="Admin severity">
                      <Select
                        id="admin-severity"
                        value={overrideSeverity}
                        onChange={(e) => setOverrideSeverity(e.target.value as SeverityLevel)}
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </Select>
                    </FormField>
                  </div>
                  <FormField id="admin-notes" label="Moderator notes">
                    <Textarea
                      id="admin-notes"
                      rows={2}
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Verification decision or triage notes…"
                    />
                  </FormField>
                  <Button type="submit" variant="outline" size="sm" loading={saving}>
                    Save notes &amp; severity
                  </Button>
                </form>

                {(selected.resolution_image_url || selected.resolution_notes) && (
                  <section className="border border-[var(--verified)]/40 bg-[var(--verified-wash)]/50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="dateline text-[var(--verified)]">
                        Attached resolution evidence
                      </span>
                      {selected.resolved_at && (
                        <span className="font-mono text-[12px] text-[var(--verified)] tabular-nums">
                          {formatDateTime(selected.resolved_at)}
                        </span>
                      )}
                    </div>
                    {selected.resolution_image_url && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={selected.resolution_image_url}
                        alt="Attached resolution evidence"
                        className="mt-2 max-h-56 w-full border border-[var(--rule-2)] bg-[#0b0b08] object-contain"
                      />
                    )}
                    {selected.resolution_notes && (
                      <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink)]">
                        {selected.resolution_notes}
                      </p>
                    )}
                  </section>
                )}

                {canAttachEvidence && (
                  <form onSubmit={handleUploadEvidence} className="space-y-3 border-t border-[var(--rule)] pt-4">
                    <SectionLabel>Attach resolution evidence</SectionLabel>
                    <label
                      htmlFor="resolution-photo"
                      className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[var(--rule-2)] bg-[var(--paper)] px-4 py-3 text-[12px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                    >
                      <Upload className="h-4 w-4 text-[var(--press)]" aria-hidden="true" />
                      <span>
                        {evidenceFile
                          ? evidenceFile.name
                          : "Choose resolution photo (JPEG, PNG, WebP ≤ 5 MB)"}
                      </span>
                      <input
                        id="resolution-photo"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => setEvidenceFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                    <FormField id="resolution-notes" label="Resolution description" required>
                      <Textarea
                        id="resolution-notes"
                        rows={2}
                        minLength={5}
                        maxLength={2000}
                        value={evidenceNotes}
                        onChange={(e) => setEvidenceNotes(e.target.value)}
                        placeholder="Describe repair completed or verification outcome…"
                      />
                    </FormField>
                    <label className="flex items-center gap-2 text-[12px] font-medium text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={markResolved}
                        onChange={(e) => setMarkResolved(e.target.checked)}
                        className="h-3.5 w-3.5 border-[var(--rule-2)] accent-[var(--press)]"
                      />
                      Transition report status to Resolved on upload
                    </label>
                    <Button type="submit" size="sm" loading={uploadingEvidence}>
                      Upload resolution evidence
                    </Button>
                  </form>
                )}

                <section className="border-t border-[var(--rule)] pt-4">
                  <SectionLabel>Status audit history</SectionLabel>
                  <div className="mt-3">
                    <ReportTimeline report={selected} />
                  </div>
                </section>
              </div>
            </article>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmTarget !== null}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (confirmTarget) void executeTransition(confirmTarget, adminNotes.trim() || undefined);
        }}
        title={`Confirm transition to "${confirmTarget?.replace(/_/g, " ") ?? ""}"`}
        description="This action updates the official report lifecycle and records an audit trail event."
        confirmLabel="Confirm Transition"
        loading={saving}
      />

      <Dialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject Hazard Report"
        description="Provide a clear reason for rejecting this submission. Rejection reasons are recorded in audit history."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setRejectOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={saving}
              disabled={rejectReason.trim().length < 5}
              onClick={() => void executeTransition("rejected", rejectReason.trim())}
            >
              Confirm Rejection
            </Button>
          </>
        }
      >
        <FormField
          id="reject-reason-input"
          label="Rejection Reason"
          hint="Minimum 5 characters required"
          required
        >
          <Textarea
            id="reject-reason-input"
            rows={3}
            minLength={5}
            maxLength={2000}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g., Duplicate blurry upload without visible road context…"
          />
        </FormField>
      </Dialog>
    </div>
  );
}

export default function AdminReportsQueuePage() {
  return (
    <AdminShell nextPath="/admin/reports">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <AdminReportsQueueContent />
      </Suspense>
    </AdminShell>
  );
}
