"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Copy } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BboxOverlay } from "@/components/BboxOverlay";
import { useLocale } from "@/components/LocaleProvider";
import { ReportTimeline } from "@/components/ReportTimeline";
import {
  DepartmentBadge,
  IssueTypeBadge,
  JurisdictionBadge,
  PriorityBadge,
  SeverityBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import {
  Button,
  buttonClasses,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import type { PublicReportItem, ReportDetail, SeverityLevel } from "@/lib/types";
import { formatDateTime, formatTrackingId } from "@/lib/utils";

const StaticLocationMap = dynamic(
  () => import("@/components/LeafletMap").then((m) => m.StaticLocationMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-52 animate-pulse border border-[var(--rule)] bg-[var(--sheet-deep)]" />
    ),
  }
);

function RecordSection({
  title,
  aside,
  children,
  className,
}: {
  title: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="flex items-center justify-between gap-3 border-t-2 border-[var(--ink)] pt-2.5">
        <h2 className="title-sm text-[14px] text-[var(--ink)]">{title}</h2>
        {aside}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Ledger({
  rows,
}: {
  rows: Array<{ label: string; value: React.ReactNode; mono?: boolean }>;
}) {
  return (
    <dl className="divide-y divide-[var(--rule)] border-y border-[var(--rule)]">
      {rows.map((row) => (
        <div key={row.label} className="flex items-start justify-between gap-4 py-2.5">
          <dt className="text-[12px] text-[var(--ink-3)]">{row.label}</dt>
          <dd
            className={
              row.mono
                ? "max-w-[62%] text-right font-mono text-[12px] font-medium text-[var(--ink)] tabular-nums"
                : "max-w-[62%] text-right text-[12px] font-medium text-[var(--ink)]"
            }
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ReportDetailsContent() {
  const params = useParams<{ id: string }>();
  const { token, profile, loading: authLoading } = useAuth();
  const { t } = useLocale();
  const { pushToast } = useToast();

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [publicReport, setPublicReport] = useState<PublicReportItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editDesc, setEditDesc] = useState("");
  const [editArea, setEditArea] = useState("");
  const [editSeverity, setEditSeverity] = useState<SeverityLevel>("medium");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (authLoading || !params.id) return;
    let active = true;
    (async () => {
      if (token) {
        try {
          const res = await apiClient.getReportById(token, params.id);
          if (!active) return;
          setReport(res);
          setPublicReport(null);
          setEditDesc(res.description);
          setEditArea(res.area_name ?? "");
          setEditSeverity(res.severity);
          setError(null);
          return;
        } catch {
          // Fall back to public report endpoint if user is not owner/admin.
        }
      }
      try {
        const pub = await apiClient.getPublicReportById(params.id, token);
        if (!active) return;
        setPublicReport(pub);
        setReport(null);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : t.reportDetail.notFound);
      }
    })().finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [authLoading, token, params.id, t.reportDetail.notFound]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !report) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiClient.updatePendingReport(token, report.id, {
        description: editDesc.trim(),
        area_name: editArea.trim(),
        severity: editSeverity,
      });
      setReport(updated);
      pushToast({ tone: "success", title: "Report updated" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-6 md:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (error && !report && !publicReport) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div
          role="alert"
          className="border border-[var(--rule-ink)] bg-[var(--sheet)] px-4 py-5 text-[12.5px] leading-relaxed text-[var(--alert)]"
        >
          {error}
        </div>
        {!token && (
          <Link href={`/login?next=/reports/${params.id}`} className={buttonClasses("primary", "md")}>
            {t.reportDetail.signInForPrivate}
          </Link>
        )}
      </div>
    );
  }

  if (publicReport && !report) {
    const shortId = formatTrackingId(publicReport.id);
    return (
      <div className="mx-auto max-w-4xl space-y-7">
        <PageHeader
          title={`Report ${shortId}`}
          description={t.reportDetail.publicBadge}
          backHref="/map"
          backLabel={t.reportDetail.backToPublicMap}
        />

        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--rule)] pb-4">
          <IssueTypeBadge issueType={publicReport.issue_type} />
          <StatusBadge status={publicReport.status} />
          <SeverityBadge severity={publicReport.severity} source={publicReport.severity_source} />
          {publicReport.priority && <PriorityBadge priority={publicReport.priority} />}
          {publicReport.jurisdiction && <JurisdictionBadge jurisdiction={publicReport.jurisdiction} />}
          {publicReport.assigned_department && (
            <DepartmentBadge department={publicReport.assigned_department} />
          )}
        </div>

        <p className="border-l-2 border-[var(--press)] bg-[var(--press-wash)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--ink-2)]">
          {t.reportDetail.publicNotice}
        </p>

        <div className="grid gap-8 lg:grid-cols-5">
          <div className="space-y-7 lg:col-span-3">
            <RecordSection title={t.reportDetail.submittedDetails}>
              <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--ink)]">
                {publicReport.description}
              </p>
              <div className="mt-4">
                <Ledger
                  rows={[
                    {
                      label: t.reportNew.coordinatesLabel,
                      value: `${publicReport.latitude.toFixed(5)}, ${publicReport.longitude.toFixed(5)}`,
                      mono: true,
                    },
                    {
                      label: t.reportNew.areaLandmarkLabel,
                      value: publicReport.area_name || t.reportNew.notSpecified,
                    },
                    {
                      label: t.reportDetail.communityConfirmations,
                      value: publicReport.verification_count ?? 0,
                      mono: true,
                    },
                    {
                      label: t.reportNew.submittedAtLabel,
                      value: formatDateTime(publicReport.created_at),
                      mono: true,
                    },
                  ]}
                />
              </div>
            </RecordSection>
          </div>

          <div className="space-y-7 lg:col-span-2">
            <RecordSection
              title={t.reportDetail.pinnedLocation}
              aside={<span className="dateline text-[var(--ink-3)]">OSM</span>}
            >
              <StaticLocationMap latitude={publicReport.latitude} longitude={publicReport.longitude} />
            </RecordSection>
          </div>
        </div>
      </div>
    );
  }

  if (!report) return null;

  const shortId = formatTrackingId(report.id);
  const canCitizenEdit =
    (report.status === "pending" || report.status === "submitted") &&
    profile?.user_id === report.user_id;

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(shortId);
      pushToast({ tone: "success", title: `Copied ${shortId}` });
    } catch {
      pushToast({ tone: "error", title: "Clipboard copy failed" });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <PageHeader
        title={`Report ${shortId}`}
        description={`Reference UUID: ${report.id}`}
        backHref="/reports"
        backLabel="Back to My Reports"
        actions={
          <Button variant="outline" size="sm" onClick={() => void copyId()}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy tracking ID
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--rule)] pb-4">
        <IssueTypeBadge issueType={report.issue_type} />
        <StatusBadge status={report.status} />
        <SeverityBadge severity={report.severity} source={report.severity_source} />
        {report.priority && <PriorityBadge priority={report.priority} />}
        {report.jurisdiction && <JurisdictionBadge jurisdiction={report.jurisdiction} />}
        {report.assigned_department && <DepartmentBadge department={report.assigned_department} />}
      </div>

      {error && (
        <div
          role="alert"
          className="border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3.5 py-2.5 text-[12px] text-[var(--alert)]"
        >
          {error}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-5">
        <div className="space-y-7 lg:col-span-3">
          {report.image_url ? (
            <figure className="m-0">
              <BboxOverlay
                imageUrl={report.image_url}
                alt="Submitted road evidence"
                detections={report.bounding_boxes}
              />
              <figcaption className="mt-1.5 flex items-center justify-between gap-3 text-[12px] text-[var(--ink-3)]">
                <span className="dateline">Evidence plate · citizen submitted</span>
                <span className="font-mono tabular-nums">
                  {report.bounding_boxes.length} screening box
                  {report.bounding_boxes.length === 1 ? "" : "es"}
                </span>
              </figcaption>
            </figure>
          ) : (
            <div className="flex h-64 items-center justify-center border border-dashed border-[var(--rule-2)] bg-[var(--sheet)]">
              <span className="dateline text-[var(--ink-3)]">Private evidence preview unavailable</span>
            </div>
          )}

          <RecordSection title="Submitted details">
            <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-[var(--ink)]">
              {report.description}
            </p>

            <div className="mt-4">
              <Ledger
                rows={[
                  {
                    label: "Coordinates",
                    value: `${report.latitude.toFixed(5)}, ${report.longitude.toFixed(
                      5
                    )} (${report.location_source.toUpperCase()})`,
                    mono: true,
                  },
                  {
                    label: "Area / landmark",
                    value: report.area_name || "Not specified",
                  },
                  {
                    label: "AI screening",
                    value: report.ai_detected
                      ? `Detected (${Math.round((report.ai_confidence ?? 0) * 100)}%)`
                      : "Manual / no AI pothole box",
                  },
                  {
                    label: "Citizen AI confirmation",
                    value:
                      report.user_confirmed_ai === null
                        ? "N/A (manual)"
                        : report.user_confirmed_ai
                          ? "Confirmed by citizen"
                          : "Rejected by citizen",
                  },
                  {
                    label: "Submitted",
                    value: formatDateTime(report.created_at),
                    mono: true,
                  },
                  {
                    label: "Last updated",
                    value: formatDateTime(report.updated_at),
                    mono: true,
                  },
                  {
                    label: "Community confirmations",
                    value: report.verification_count ?? 0,
                    mono: true,
                  },
                ]}
              />
            </div>
          </RecordSection>

          {report.priority && (
            <RecordSection
              title={t.map.rulePriorityTitle}
              aside={<PriorityBadge priority={report.priority} />}
            >
              {report.priority.reasons.length > 0 ? (
                <ul className="space-y-1 text-[12px] leading-relaxed text-[var(--ink-3)]">
                  {report.priority.reasons.map((reason, idx) => (
                    <li key={idx} className="flex gap-1.5">
                      <span className="text-[var(--press)]" aria-hidden="true">
                        —
                      </span>
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12px] text-[var(--ink-3)]">No rule reasons recorded.</p>
              )}
            </RecordSection>
          )}

          {report.admin_notes && (
            <RecordSection
              title="Moderator notes"
              aside={<span className="stamp text-[var(--review)]">Official</span>}
            >
              <p className="border-l-2 border-[var(--review)] bg-[var(--review-wash)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--review)]">
                {report.admin_notes}
              </p>
            </RecordSection>
          )}

          {(report.resolution_image_url || report.resolution_notes) && (
            <RecordSection
              title="Resolution evidence"
              aside={
                report.resolved_at ? (
                  <span className="font-mono text-[12px] text-[var(--verified)] tabular-nums">
                    {formatDateTime(report.resolved_at)}
                  </span>
                ) : undefined
              }
            >
              <div className="space-y-3 border border-[var(--verified)]/40 bg-[var(--verified-wash)]/50 p-3.5">
                {report.resolution_image_url && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={report.resolution_image_url}
                    alt="Moderator resolution evidence"
                    className="max-h-64 w-full border border-[var(--rule-2)] bg-[#0b0b08] object-contain"
                  />
                )}
                {report.resolution_notes && (
                  <p className="text-[12.5px] leading-relaxed text-[var(--ink)]">
                    {report.resolution_notes}
                  </p>
                )}
              </div>
            </RecordSection>
          )}

          {canCitizenEdit && (
            <RecordSection
              title="Amend submission"
              aside={<span className="dateline text-[var(--ink-3)]">Locked once under review</span>}
            >
              <form onSubmit={handleSave} className="space-y-4">
                <FormField id="edit-desc" label="Description" required>
                  <Textarea
                    id="edit-desc"
                    rows={3}
                    minLength={10}
                    maxLength={2000}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                  />
                </FormField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField id="edit-area" label="Area / Landmark">
                    <Input
                      id="edit-area"
                      value={editArea}
                      maxLength={120}
                      onChange={(e) => setEditArea(e.target.value)}
                    />
                  </FormField>
                  <FormField id="edit-severity" label="Severity">
                    <Select
                      id="edit-severity"
                      value={editSeverity}
                      onChange={(e) => setEditSeverity(e.target.value as SeverityLevel)}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </Select>
                  </FormField>
                </div>
                <Button type="submit" loading={saving} size="sm">
                  {saving ? "Saving…" : "Save Changes"}
                </Button>
              </form>
            </RecordSection>
          )}
        </div>

        <div className="space-y-7 lg:col-span-2">
          <RecordSection
            title="Status timeline"
            aside={<span className="dateline text-[var(--ink-3)]">Audit trail</span>}
          >
            <ReportTimeline report={report} />
          </RecordSection>

          <RecordSection
            title="Pinned location"
            aside={<span className="dateline text-[var(--ink-3)]">OSM</span>}
          >
            <StaticLocationMap latitude={report.latitude} longitude={report.longitude} />
            <p className="mt-2 font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
              {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}
            </p>
          </RecordSection>
        </div>
      </div>
    </div>
  );
}

export default function ReportDetailsPage() {
  return <ReportDetailsContent />;
}
