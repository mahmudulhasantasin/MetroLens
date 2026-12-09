"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Crosshair,
  Upload,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BboxOverlay } from "@/components/BboxOverlay";
import { useLocale } from "@/components/LocaleProvider";
import {
  DepartmentBadge,
  IssueTypeBadge,
  JurisdictionBadge,
  SeverityBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import {
  AuthGate,
  Button,
  buttonClasses,
  Card,
  CardContent,
  FormField,
  Input,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { apiClient } from "@/lib/api-client";
import { DEPARTMENT_LABELS, ISSUE_CATEGORIES, ISSUE_CATEGORY_MAP } from "@/lib/constants";
import type {
  DuplicateReportMatch,
  IssueType,
  PotholeDetectionResponse,
  ReportDetail,
  SeverityLevel,
} from "@/lib/types";
import { cn, formatDateTime, formatTrackingId } from "@/lib/utils";

const LocationPickerMap = dynamic(
  () => import("@/components/LeafletMap").then((m) => m.LocationPickerMap),
  { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-xl bg-[var(--surface-subtle)]" /> }
);

const MAX_CLIENT_DIM = 1920;

async function resizeImageIfNeeded(file: File): Promise<File> {
  if (typeof window === "undefined") return file;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;
  try {
    const bitmapUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = bitmapUrl;
      });
      const maxDim = Math.max(img.naturalWidth, img.naturalHeight);
      if (maxDim <= MAX_CLIENT_DIM && file.size <= 1.5 * 1024 * 1024) {
        return file;
      }
      const scale = maxDim > MAX_CLIENT_DIM ? MAX_CLIENT_DIM / maxDim : 1;
      const targetW = Math.max(64, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(64, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.85)
      );
      if (!blob || blob.size >= file.size) return file;
      const baseName = file.name.replace(/\.[^.]+$/, "") || "hazard";
      return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
    } finally {
      URL.revokeObjectURL(bitmapUrl);
    }
  } catch {
    return file;
  }
}

function NewReportContent() {
  const { token } = useAuth();
  const { t } = useLocale();
  const { pushToast } = useToast();

  const [step, setStep] = useState<"edit" | "preview" | "confirmed">("edit");
  const [issueType, setIssueType] = useState<IssueType>("pothole");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [detection, setDetection] = useState<PotholeDetectionResponse | null>(null);
  const [userConfirmedAi, setUserConfirmedAi] = useState<boolean | null>(null);

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationSource, setLocationSource] = useState<"gps" | "manual">("manual");
  const [areaName, setAreaName] = useState("");
  const [severity, setSeverity] = useState<SeverityLevel>("medium");
  const [severitySource, setSeveritySource] = useState<"heuristic_bbox" | "user_provided">("user_provided");
  const [description, setDescription] = useState("");

  const [duplicates, setDuplicates] = useState<DuplicateReportMatch[]>([]);
  const [pendingNearbyCount, setPendingNearbyCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [aiScreeningEnabled, setAiScreeningEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] = useState<ReportDetail | null>(null);

  React.useEffect(() => {
    let active = true;
    apiClient
      .getConfig()
      .then((cfg) => {
        if (active) setAiScreeningEnabled(Boolean(cfg.ai_screening_enabled));
      })
      .catch(() => {
        if (active) setAiScreeningEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (!token || latitude === null || longitude === null) return;
    let active = true;
    const timer = window.setTimeout(() => {
      apiClient
        .checkDuplicates(token, {
          issue_type: issueType,
          lat: latitude,
          lng: longitude,
          radius_m: 150,
        })
        .then((res) => {
          if (active) {
            setDuplicates(res.matches);
            setPendingNearbyCount(res.pending_nearby_count ?? 0);
          }
        })
        .catch(() => {
          if (active) {
            setDuplicates([]);
            setPendingNearbyCount(0);
          }
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [token, issueType, latitude, longitude]);

  const selectedCategory = ISSUE_CATEGORY_MAP[issueType];

  const handleFileChange = async (selected: File | null) => {
    setError(null);
    setDetection(null);
    setUserConfirmedAi(null);
    setSeveritySource("user_provided");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!selected) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    const processed = await resizeImageIfNeeded(selected);
    if (processed.size > 5 * 1024 * 1024) {
      setFile(null);
      setPreviewUrl(null);
      setError(t.reportNew.fileTooLargeError);
      return;
    }
    setFile(processed);
    setPreviewUrl(URL.createObjectURL(processed));
  };

  const runDetection = async () => {
    if (!token || !file) return;
    setError(null);
    setDetecting(true);
    try {
      const res = await apiClient.detectPotholes(token, file, issueType);
      setDetection(res);
      if (res.heuristic_severity) {
        setSeverity(res.heuristic_severity);
        setSeveritySource("heuristic_bbox");
      } else {
        setSeveritySource("user_provided");
      }
      setUserConfirmedAi(res.detections.length === 0 ? false : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.reportNew.aiFailedError);
    } finally {
      setDetecting(false);
    }
  };

  const useGps = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError(t.reportNew.gpsUnavailableError);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocationSource("gps");
        pushToast({ tone: "info", title: t.reportNew.gpsCapturedToast });
      },
      () => setError(t.reportNew.gpsFailedError)
    );
  };

  const validateForPreview = (): boolean => {
    if (!file) {
      setError(t.reportNew.missingPhotoError);
      return false;
    }
    if (detection && detection.detections.length > 0 && userConfirmedAi === null) {
      setError(t.reportNew.confirmAiRequiredError);
      return false;
    }
    if (latitude === null || longitude === null) {
      setError(t.reportNew.missingLocationError);
      return false;
    }
    if (description.trim().length < 10) {
      setError(t.reportNew.shortDescriptionError);
      return false;
    }
    return true;
  };

  const goToPreview = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validateForPreview()) return;
    setStep("preview");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async () => {
    if (!token || !validateForPreview() || !file || latitude === null || longitude === null) return;

    setError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("issue_type", issueType);
      form.append("description", description.trim());
      if (areaName.trim()) {
        form.append("area_name", areaName.trim());
      }
      form.append("latitude", String(latitude));
      form.append("longitude", String(longitude));
      form.append("location_source", locationSource);
      form.append("severity", severity);
      form.append("severity_source", detection && detection.detections.length > 0 ? severitySource : "user_provided");
      if (detection) {
        form.append("detection_log_id", detection.detection_log_id);
        if (userConfirmedAi !== null) {
          form.append("user_confirmed_ai", String(userConfirmedAi));
        }
      }

      const created = await apiClient.submitReport(token, form);
      setSubmittedReport(created);
      setStep("confirmed");
      pushToast({
        tone: "success",
        title: t.reportNew.submittedToastTitle,
        description: formatTrackingId(created.id),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : t.reportNew.submitFailedError);
    } finally {
      setSubmitting(false);
    }
  };

  const resetWizard = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setStep("edit");
    setIssueType("pothole");
    setFile(null);
    setPreviewUrl(null);
    setDetection(null);
    setUserConfirmedAi(null);
    setLatitude(null);
    setLongitude(null);
    setLocationSource("manual");
    setAreaName("");
    setSeverity("medium");
    setSeveritySource("user_provided");
    setDescription("");
    setDuplicates([]);
    setPendingNearbyCount(0);
    setError(null);
    setSubmittedReport(null);
  };

  const copyTrackingId = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ tone: "success", title: t.reportNew.copiedToast });
    } catch {
      pushToast({ tone: "error", title: t.reportNew.copyFailedToast });
    }
  };

  if (step === "confirmed" && submittedReport) {
    const shortId = formatTrackingId(submittedReport.id);
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card>
          <CardContent className="space-y-6 p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[var(--fg)]">{t.reportNew.submittedHeading}</h1>
                <p className="mt-1 text-sm text-[var(--fg-muted)]">
                  {t.reportNew.submittedSubheading}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  {t.reportNew.trackingIdLabel}
                </span>
                <Button variant="outline" size="sm" onClick={() => void copyTrackingId(shortId)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.reportNew.copyButton} {shortId}
                </Button>
              </div>
              <p className="font-mono-data text-lg font-bold text-[var(--fg)]">{shortId}</p>
              <p className="font-mono-data break-all text-xs text-[var(--fg-muted)]">
                {t.reportNew.referenceUuid} {submittedReport.id}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <IssueTypeBadge issueType={submittedReport.issue_type} />
              <StatusBadge status={submittedReport.status} />
              <SeverityBadge severity={submittedReport.severity} source={submittedReport.severity_source} />
              {submittedReport.jurisdiction && (
                <JurisdictionBadge jurisdiction={submittedReport.jurisdiction} />
              )}
              {submittedReport.assigned_department && (
                <DepartmentBadge department={submittedReport.assigned_department} />
              )}
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[var(--fg-muted)]">{t.reportNew.coordinatesLabel}</span>
                <p className="font-mono-data font-medium text-[var(--fg)]">
                  {submittedReport.latitude.toFixed(5)}, {submittedReport.longitude.toFixed(5)}
                </p>
              </div>
              <div>
                <span className="text-[var(--fg-muted)]">{t.reportNew.submittedAtLabel}</span>
                <p className="font-medium text-[var(--fg)]">{formatDateTime(submittedReport.created_at)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-[var(--border)] pt-5">
              <Link href={`/reports/${submittedReport.id}`} className={buttonClasses("primary", "md")}>
                {t.reportNew.viewReportTimeline}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Button variant="outline" onClick={resetWizard}>
                {t.reportNew.submitAnother}
              </Button>
              <Link href="/dashboard" className={buttonClasses("ghost", "md")}>
                {t.reportNew.backToDashboard}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={t.reportNew.title}
        description={t.reportNew.subtitle}
      />

      <ol className="grid grid-cols-3 gap-2 text-xs font-semibold" aria-label={t.reportNew.stepsAriaLabel}>
        <li
          className={cn(
            "rounded-lg border px-3 py-2 text-center",
            step === "edit"
              ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
          )}
        >
          {t.reportNew.step1Label}
        </li>
        <li
          className={cn(
            "rounded-lg border px-3 py-2 text-center",
            step === "preview"
              ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
          )}
        >
          {t.reportNew.step2Label}
        </li>
        <li className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-center text-[var(--fg-muted)]">
          {t.reportNew.step3Label}
        </li>
      </ol>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {step === "preview" ? (
        <Card>
          <CardContent className="space-y-6 p-6">
            <div>
              <h2 className="text-lg font-bold text-[var(--fg)]">{t.reportNew.previewHeading}</h2>
              <p className="text-sm text-[var(--fg-muted)]">
                {t.reportNew.previewSubheading}
              </p>
            </div>

            {previewUrl && (
              <BboxOverlay
                imageUrl={previewUrl}
                alt="Report photo preview"
                detections={detection?.detections ?? []}
                imageWidth={detection?.image_width}
                imageHeight={detection?.image_height}
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <IssueTypeBadge issueType={issueType} />
              <SeverityBadge
                severity={severity}
                source={detection && detection.detections.length > 0 ? severitySource : "user_provided"}
              />
              <DepartmentBadge
                department={{
                  code: DEPARTMENT_LABELS[issueType].code,
                  label_en: DEPARTMENT_LABELS[issueType].en,
                  label_bn: DEPARTMENT_LABELS[issueType].bn,
                  source: "rule_based",
                }}
              />
              {detection ? (
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg)]">
                  {detection.detections.length > 0
                    ? `${t.reportNew.detectionsLabel}: ${detection.detections.length} (${
                        userConfirmedAi ? t.reportNew.aiDetectedConfirmed : t.reportNew.aiDetectedRejected
                      })`
                    : t.reportNew.aiScreenedNone}
                </span>
              ) : (
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg-muted)]">
                  {t.reportNew.manualReportBadge}
                </span>
              )}
            </div>

            <dl className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase text-[var(--fg-muted)]">{t.reportNew.coordinatesLabel}</dt>
                <dd className="mt-1 font-mono-data text-[var(--fg)]">
                  {latitude?.toFixed(6)}, {longitude?.toFixed(6)} ({locationSource.toUpperCase()})
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-[var(--fg-muted)]">{t.reportNew.areaLandmarkLabel}</dt>
                <dd className="mt-1 text-[var(--fg)]">{areaName.trim() || t.reportNew.notSpecified}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase text-[var(--fg-muted)]">{t.reportNew.descriptionHeading}</dt>
                <dd className="mt-1 whitespace-pre-wrap text-[var(--fg)]">{description.trim()}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap justify-between gap-3 border-t border-[var(--border)] pt-4">
              <Button variant="outline" onClick={() => setStep("edit")} disabled={submitting}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t.reportNew.backToEdit}
              </Button>
              <Button onClick={() => void handleSubmit()} loading={submitting} size="lg">
                {submitting ? t.reportNew.uploadingSubmitting : t.reportNew.submitReport}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={goToPreview}>
          <Card>
            <CardContent className="space-y-6 p-6">
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[var(--fg)]">{t.reportNew.issueCategory}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ISSUE_CATEGORIES.map((cat) => {
                    const selected = issueType === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setIssueType(cat.value);
                        }}
                        className={cn(
                          "flex flex-col items-start rounded-xl border p-3 text-left transition-colors",
                          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                          selected
                            ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
                            : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)]"
                        )}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--fg)]">{t.categories[cat.value]}</span>
                          {cat.aiSupported && (
                            <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-fg)]">
                              {t.reportNew.aiOptionBadge}
                            </span>
                          )}
                        </div>
                        <span className="mt-1 text-xs text-[var(--fg-muted)]">{t.categoryDescriptions[cat.value]}</span>
                      </button>
                    );
                  })}
                </div>
                {!selectedCategory.aiSupported && (
                  <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--fg-muted)]">
                    {t.reportNew.manualModePrefix} <strong className="text-[var(--fg)]">{t.categories[selectedCategory.value]}</strong> {t.reportNew.manualModeSuffix}
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="hazard-photo" className="block text-sm font-semibold text-[var(--fg)]">
                    {t.reportNew.photoLabel}
                  </label>
                  <label
                    htmlFor="hazard-camera"
                    className={cn(buttonClasses("outline", "sm"), "cursor-pointer")}
                  >
                    <Camera className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    {t.reportNew.takePhoto}
                    <input
                      id="hazard-camera"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      capture="environment"
                      className="sr-only"
                      onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
                <label
                  htmlFor="hazard-photo"
                  className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] p-6 text-center text-sm font-medium text-[var(--fg)] transition-colors hover:border-[var(--accent)]"
                >
                  <Upload className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{file ? file.name : t.reportNew.choosePhoto}</span>
                  <span className="text-xs font-normal text-[var(--fg-muted)]">
                    {t.reportNew.exifNotice}
                  </span>
                  <input
                    id="hazard-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                  />
                </label>

                {previewUrl && (
                  <BboxOverlay
                    imageUrl={previewUrl}
                    alt="Uploaded hazard preview"
                    detections={detection?.detections ?? []}
                    imageWidth={detection?.image_width}
                    imageHeight={detection?.image_height}
                  />
                )}

                {file && aiScreeningEnabled && (
                  <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[var(--fg)]">
                          {t.reportNew.aiScreeningTitle}
                        </p>
                        <p className="text-xs text-[var(--fg-muted)]">
                          {t.reportNew.aiScreeningHint}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">
                          {t.landing.googleDisclosure}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        loading={detecting}
                        onClick={() => void runDetection()}
                      >
                        <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                        {detecting
                          ? t.reportNew.runningAiButton
                          : detection
                            ? t.reportNew.rerunAiButton
                            : t.reportNew.runAiButton}
                      </Button>
                    </div>

                    {detection && (
                      <div className="space-y-3 border-t border-[var(--border)] pt-3 text-sm">
                        <div className="flex flex-wrap gap-4 font-mono-data text-xs text-[var(--fg-muted)]">
                          <span>{t.reportNew.detectionsLabel}: <strong className="text-[var(--fg)]">{detection.detections.length}</strong></span>
                          <span>{t.reportNew.latencyLabel}: <strong className="text-[var(--fg)]">{detection.inference_time_ms} ms</strong></span>
                          <span>{t.reportNew.modelLabel}: <strong className="text-[var(--fg)]">{detection.model}</strong></span>
                        </div>

                        {detection.advisory_summary && (
                          <p className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--fg)]">
                            {detection.advisory_summary}
                          </p>
                        )}

                        {detection.suggested_issue_type && detection.suggested_issue_type !== issueType && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-100">
                            <span>
                              {t.reportNew.switchCategoryPrefix}{" "}
                              <strong>{t.categories[detection.suggested_issue_type]}</strong>
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setIssueType(detection.suggested_issue_type!)}
                            >
                              {t.categories[detection.suggested_issue_type]}
                            </Button>
                          </div>
                        )}

                        {detection.detections.length > 0 ? (
                          <>
                            <div className="flex flex-wrap gap-2">
                              {detection.detections.map((d, i) => (
                                <span
                                  key={`${i}-${d.bbox.x1}`}
                                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono-data text-xs text-[var(--fg)]"
                                >
                                  #{i + 1} {d.class_name} &middot; {Math.round(d.confidence * 100)}%
                                </span>
                              ))}
                            </div>
                            <p className="flex items-start gap-2 rounded-lg border border-amber-300/70 bg-amber-50 p-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>
                                {detection.severity_note} {t.reportNew.suggestedHeuristic}{" "}
                                <strong>{detection.heuristic_severity ? t.severities[detection.heuristic_severity] : ""}</strong>.
                              </span>
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[var(--fg)]">{t.reportNew.confirmAiResult}</span>
                              <Button
                                type="button"
                                size="sm"
                                variant={userConfirmedAi === true ? "primary" : "outline"}
                                onClick={() => setUserConfirmedAi(true)}
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                {t.reportNew.confirmPothole}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={userConfirmedAi === false ? "danger" : "outline"}
                                onClick={() => setUserConfirmedAi(false)}
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                {t.reportNew.rejectFalsePositive}
                              </Button>
                            </div>
                          </>
                        ) : (
                          <p className="text-xs text-[var(--fg-muted)]">
                            {t.reportNew.noPotholeDetected}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--fg)]">{t.reportNew.pinLocationTitle}</span>
                  <Button type="button" variant="outline" size="sm" onClick={useGps}>
                    <Crosshair className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    {t.reportNew.useCurrentGps}
                  </Button>
                </div>
                <LocationPickerMap
                  latitude={latitude}
                  longitude={longitude}
                  onSelect={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                    setLocationSource("manual");
                  }}
                />
                <p className="font-mono-data text-xs text-[var(--fg-muted)]">
                  {latitude !== null && longitude !== null
                    ? `${t.reportNew.selectedLocationPrefix} ${latitude}, ${longitude} (${locationSource.toUpperCase()})`
                    : t.reportNew.locationHint}
                </p>

                {(duplicates.length > 0 || pendingNearbyCount > 0) && (
                  <div
                    role="status"
                    className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                      {t.reportNew.duplicateTitle} ({duplicates.length + pendingNearbyCount})
                    </p>
                    <p className="opacity-90">{t.reportNew.duplicateNote}</p>
                    {pendingNearbyCount > 0 && (
                      <p className="font-medium opacity-90">
                        {pendingNearbyCount} {t.reportNew.pendingNearbyNote}
                      </p>
                    )}
                    {duplicates.length > 0 && (
                      <ul className="space-y-1.5 border-t border-amber-200 pt-2 dark:border-amber-800">
                        {duplicates.map((m) => (
                          <li key={m.id} className="flex flex-wrap items-center justify-between gap-2">
                            <span className="truncate">
                              <strong className="font-mono-data">{formatTrackingId(m.id)}</strong> &middot;{" "}
                              {t.statuses[m.status]} &middot; {m.description_excerpt}
                            </span>
                            <span className="shrink-0 font-mono-data font-semibold">
                              ~{m.distance_meters}m
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="report-area"
                  label={t.reportNew.areaLabel}
                  hint={t.reportNew.areaHint}
                >
                  <Input
                    id="report-area"
                    type="text"
                    maxLength={120}
                    value={areaName}
                    onChange={(e) => setAreaName(e.target.value)}
                    placeholder={t.reportNew.areaPlaceholder}
                  />
                </FormField>

                <FormField
                  id="report-severity"
                  label={t.reportNew.severityLabel}
                  hint={`${t.reportNew.severitySourcePrefix} ${severitySource.replace("_", " ")}`}
                >
                  <Select
                    id="report-severity"
                    value={severity}
                    onChange={(e) => {
                      setSeverity(e.target.value as SeverityLevel);
                      setSeveritySource("user_provided");
                    }}
                  >
                    <option value="low">{t.severities.low}</option>
                    <option value="medium">{t.severities.medium}</option>
                    <option value="high">{t.severities.high}</option>
                  </Select>
                </FormField>
              </div>

              <FormField
                id="report-description"
                label={t.reportNew.descriptionLabel}
                hint={t.reportNew.descriptionHint}
                required
              >
                <Textarea
                  id="report-description"
                  required
                  minLength={10}
                  maxLength={2000}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t.reportNew.descriptionPlaceholder}
                />
              </FormField>

              <Button type="submit" size="lg" className="w-full">
                {t.reportNew.reviewPreview}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </CardContent>
          </Card>
        </form>
      )}
    </div>
  );
}

export default function NewReportPage() {
  const { t } = useLocale();
  return (
    <AuthGate
      nextPath="/report/new"
      description={t.reportNew.authGateDesc}
    >
      <NewReportContent />
    </AuthGate>
  );
}
