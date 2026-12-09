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
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
  { ssr: false, loading: () => <div className="h-52 animate-pulse rounded-xl bg-[var(--surface-subtle)]" /> }
);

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
        <Skeleton className="h-12 w-72" />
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
          className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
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
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader
          title={`Report ${shortId}`}
          description={t.reportDetail.publicBadge}
          backHref="/map"
          backLabel={t.reportDetail.backToPublicMap}
        />

        <div className="flex flex-wrap items-center gap-2">
          <IssueTypeBadge issueType={publicReport.issue_type} />
          <StatusBadge status={publicReport.status} />
          <SeverityBadge severity={publicReport.severity} source={publicReport.severity_source} />
          {publicReport.priority && <PriorityBadge priority={publicReport.priority} />}
          {publicReport.jurisdiction && <JurisdictionBadge jurisdiction={publicReport.jurisdiction} />}
          {publicReport.assigned_department && (
            <DepartmentBadge department={publicReport.assigned_department} />
          )}
        </div>

        <p className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-xs text-[var(--fg-muted)]">
          {t.reportDetail.publicNotice}
        </p>

        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>{t.reportDetail.submittedDetails}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="whitespace-pre-wrap text-[var(--fg)]">{publicReport.description}</p>
              <dl className="grid gap-3 border-t border-[var(--border)] pt-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--fg-muted)]">{t.reportNew.coordinatesLabel}</dt>
                  <dd className="mt-0.5 font-mono-data font-medium text-[var(--fg)]">
                    {publicReport.latitude.toFixed(5)}, {publicReport.longitude.toFixed(5)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">{t.reportNew.areaLandmarkLabel}</dt>
                  <dd className="mt-0.5 font-medium text-[var(--fg)]">
                    {publicReport.area_name || t.reportNew.notSpecified}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">{t.reportDetail.communityConfirmations}</dt>
                  <dd className="mt-0.5 font-mono-data font-medium text-[var(--fg)]">
                    {publicReport.verification_count ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">{t.reportNew.submittedAtLabel}</dt>
                  <dd className="mt-0.5 font-mono-data font-medium text-[var(--fg)]">
                    {formatDateTime(publicReport.created_at)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{t.reportDetail.pinnedLocation}</CardTitle>
            </CardHeader>
            <CardContent>
              <StaticLocationMap latitude={publicReport.latitude} longitude={publicReport.longitude} />
            </CardContent>
          </Card>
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
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title={`Report ${shortId}`}
        description={`Reference UUID: ${report.id}`}
        backHref="/reports"
        backLabel="Back to My Reports"
        actions={
          <Button variant="outline" size="sm" onClick={() => void copyId()}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Tracking ID
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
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
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          {report.image_url ? (
            <BboxOverlay
              imageUrl={report.image_url}
              alt="Submitted road evidence"
              detections={report.bounding_boxes}
            />
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] text-sm text-[var(--fg-muted)]">
              Private evidence preview unavailable.
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Submitted Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="whitespace-pre-wrap text-[var(--fg)]">{report.description}</p>

              <dl className="grid gap-3 border-t border-[var(--border)] pt-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-[var(--fg-muted)]">Coordinates</dt>
                  <dd className="mt-0.5 font-mono-data font-medium text-[var(--fg)]">
                    {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)} ({report.location_source.toUpperCase()})
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">Area / Landmark</dt>
                  <dd className="mt-0.5 font-medium text-[var(--fg)]">{report.area_name || "Not specified"}</dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">AI Screening</dt>
                  <dd className="mt-0.5 font-medium text-[var(--fg)]">
                    {report.ai_detected
                      ? `Detected (${Math.round((report.ai_confidence ?? 0) * 100)}%)`
                      : "Manual / No AI pothole box"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">Citizen AI Confirmation</dt>
                  <dd className="mt-0.5 font-medium text-[var(--fg)]">
                    {report.user_confirmed_ai === null
                      ? "N/A (Manual)"
                      : report.user_confirmed_ai
                        ? "Confirmed by citizen"
                        : "Rejected by citizen"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">Submitted</dt>
                  <dd className="mt-0.5 font-mono-data font-medium text-[var(--fg)]">
                    {formatDateTime(report.created_at)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">Last Updated</dt>
                  <dd className="mt-0.5 font-mono-data font-medium text-[var(--fg)]">
                    {formatDateTime(report.updated_at)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--fg-muted)]">Community Confirmations</dt>
                  <dd className="mt-0.5 font-mono-data font-medium text-[var(--fg)]">
                    {report.verification_count ?? 0}
                  </dd>
                </div>
              </dl>

              {report.priority && (
                <div className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/60 p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--fg)]">{t.map.rulePriorityTitle}</span>
                    <PriorityBadge priority={report.priority} />
                  </div>
                  {report.priority.reasons.length > 0 && (
                    <ul className="list-disc space-y-1 pl-4 text-[var(--fg-muted)]">
                      {report.priority.reasons.map((reason, idx) => (
                        <li key={idx}>{reason}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {report.admin_notes && (
                <div className="rounded-lg border border-sky-200 bg-sky-50 p-3.5 dark:border-sky-800 dark:bg-sky-950/50">
                  <p className="text-xs font-semibold uppercase tracking-wider text-sky-900 dark:text-sky-200">
                    Moderator Notes
                  </p>
                  <p className="mt-1 text-sm text-sky-950 dark:text-sky-100">{report.admin_notes}</p>
                </div>
              )}

              {(report.resolution_image_url || report.resolution_notes) && (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-800/80 dark:bg-emerald-950/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-900 dark:text-emerald-200">
                      Resolution Evidence
                    </p>
                    {report.resolved_at && (
                      <span className="font-mono-data text-xs text-emerald-800 dark:text-emerald-300">
                        {formatDateTime(report.resolved_at)}
                      </span>
                    )}
                  </div>
                  {report.resolution_image_url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={report.resolution_image_url}
                      alt="Moderator resolution evidence"
                      className="max-h-64 w-full rounded-lg border border-emerald-200 object-contain bg-slate-950 dark:border-emerald-800"
                    />
                  )}
                  {report.resolution_notes && (
                    <p className="text-sm text-emerald-950 dark:text-emerald-100">
                      {report.resolution_notes}
                    </p>
                  )}
                </div>
              )}

              {canCitizenEdit && (
                <form onSubmit={handleSave} className="space-y-4 border-t border-[var(--border)] pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                    Edit Submitted Report (Locked once under review)
                  </p>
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
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Status Timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ReportTimeline report={report} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pinned Location</CardTitle>
            </CardHeader>
            <CardContent>
              <StaticLocationMap latitude={report.latitude} longitude={report.longitude} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function ReportDetailsPage() {
  return <ReportDetailsContent />;
}
