"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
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
  {
    ssr: false,
    loading: () => (
      <div className="h-72 animate-pulse border border-[var(--rule)] bg-[var(--sheet-deep)]" />
    ),
  }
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

function SectionHead({
  index,
  title,
  note,
}: {
  index: string;
  title: string;
  note?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[var(--rule)] pb-2">
      <div className="flex items-baseline gap-2.5">
        <span className="font-mono text-[12px] font-semibold text-[var(--press)] tabular-nums">
          {index}
        </span>
        <h2 className="title-sm text-[15px] text-[var(--ink)]">{title}</h2>
      </div>
      {note && <span className="dateline text-[var(--ink-3)]">{note}</span>}
    </div>
  );
}

function NewReportContent() {
  const { token } = useAuth();
  const { t } = useLocale();
  const { pushToast } = useToast();

  const [step, setStep] = useState<"edit" | "preview" | "confirmed">("edit");
  const [detectionMode, setDetectionMode] = useState<"manual" | "ai">("manual");
  const [categorySource, setCategorySource] = useState<"citizen" | "ai_detected">("citizen");
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [issueType, setIssueType] = useState<IssueType>("pothole");
  const [customProblemTitle, setCustomProblemTitle] = useState("");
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
  const [awardedPoints, setAwardedPoints] = useState<number | null>(null);

  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      const url = previewUrlRef.current;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);

  useEffect(() => {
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

  useEffect(() => {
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
    if (detectionMode === "ai" && aiScreeningEnabled && token) {
      void runDetection(processed, true);
    }
  };

  const runDetection = async (targetFile?: File, autoApplyCategory = detectionMode === "ai") => {
    const activeFile = targetFile ?? file;
    if (!token || !activeFile) return;
    setError(null);
    setDetecting(true);
    try {
      const res = await apiClient.detectPotholes(token, activeFile, issueType);
      setDetection(res);
      if (autoApplyCategory && res.suggested_issue_type) {
        setIssueType(res.suggested_issue_type);
        setCategorySource("ai_detected");
      }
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
    if (issueType === "other" && customProblemTitle.trim().length < 3) {
      setError(t.reportNew.customProblemRequiredError);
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
      const finalDescription =
        issueType === "other" && customProblemTitle.trim()
          ? `[${customProblemTitle.trim()}] ${description.trim()}`
          : description.trim();
      const form = new FormData();
      form.append("file", file);
      form.append("issue_type", issueType);
      form.append("description", finalDescription);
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
      void apiClient
        .getMyContributions(token)
        .then((res) => setAwardedPoints(res.award_rules.submitted ?? null))
        .catch(() => setAwardedPoints(null));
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
    setDetectionMode("manual");
    setCategorySource("citizen");
    setCategoryMenuOpen(false);
    setIssueType("pothole");
    setCustomProblemTitle("");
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
    setAwardedPoints(null);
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
      <div className="mx-auto max-w-2xl">
        <div className="border border-[var(--rule-ink)] bg-[var(--sheet)]">
          <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-5 py-2">
            <span className="dateline text-[var(--ink-3)]">Submission receipt</span>
            <span className="stamp text-[var(--verified)]">Received</span>
          </div>

          <div className="px-5 py-7 sm:px-7">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--verified)]" aria-hidden="true" />
              <div>
                <h1 className="display text-[26px] text-[var(--ink)]">{t.reportNew.submittedHeading}</h1>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--ink-3)]">
                  {t.reportNew.submittedSubheading}
                </p>
                {awardedPoints !== null && (
                  <p className="mt-3 inline-flex items-center gap-1.5 border border-[var(--verified)] bg-[var(--verified-wash)] px-2.5 py-1 text-[12px] font-semibold text-[var(--verified)]">
                    <Award className="h-3.5 w-3.5" aria-hidden="true" />
                    +{awardedPoints} {t.contributions.pointsSuffix} · {t.contributions.toastTitle}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 border-y border-[var(--rule)] py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="dateline text-[var(--ink-3)]">{t.reportNew.trackingIdLabel}</span>
                <Button variant="outline" size="sm" onClick={() => void copyTrackingId(shortId)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.reportNew.copyButton} {shortId}
                </Button>
              </div>
              <p className="mt-2 font-mono text-[26px] font-semibold tracking-[0.04em] text-[var(--ink)] tabular-nums">
                {shortId}
              </p>
              <p className="mt-1 font-mono text-[12px] break-all text-[var(--ink-3)]">
                {t.reportNew.referenceUuid} {submittedReport.id}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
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

            <dl className="mt-4 grid gap-3 text-[12px] sm:grid-cols-2">
              <div>
                <dt className="text-[var(--ink-3)]">{t.reportNew.coordinatesLabel}</dt>
                <dd className="mt-0.5 font-mono font-medium text-[var(--ink)] tabular-nums">
                  {submittedReport.latitude.toFixed(5)}, {submittedReport.longitude.toFixed(5)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--ink-3)]">{t.reportNew.submittedAtLabel}</dt>
                <dd className="mt-0.5 font-medium text-[var(--ink)]">
                  {formatDateTime(submittedReport.created_at)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-[var(--rule)] pt-5">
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
          </div>
        </div>
      </div>
    );
  }

  const steps = [
    { key: "edit" as const, label: t.reportNew.step1Label },
    { key: "preview" as const, label: t.reportNew.step2Label },
    { key: "confirmed" as const, label: t.reportNew.step3Label },
  ];
  const currentIndex = step === "edit" ? 0 : step === "preview" ? 1 : 2;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t.reportNew.title} description={t.reportNew.subtitle} />

      <ol
        className="grid grid-cols-3 border border-[var(--rule-2)] bg-[var(--sheet)]"
        aria-label={t.reportNew.stepsAriaLabel}
      >
        {steps.map((s, i) => (
          <li
            key={s.key}
            aria-current={i === currentIndex ? "step" : undefined}
            className={cn(
              "flex items-center gap-2 px-3 py-2.5",
              i > 0 && "border-l border-[var(--rule-2)]",
              i === currentIndex
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : i < currentIndex
                  ? "text-[var(--ink)]"
                  : "text-[var(--ink-3)]"
            )}
          >
            <span
              className={cn(
                "font-mono text-[9px] tabular-nums",
                i === currentIndex ? "text-[var(--press)]" : "opacity-50"
              )}
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="truncate text-[12px] font-semibold">{s.label}</span>
          </li>
        ))}
      </ol>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--alert)]"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {step === "preview" ? (
        <div className="border border-[var(--rule-ink)] bg-[var(--sheet)]">
          <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-5 py-2">
            <span className="dateline text-[var(--ink-3)]">Draft record</span>
            <span className="dateline text-[var(--press)]">Not yet filed</span>
          </div>

          <div className="space-y-5 px-5 py-5">
            <div>
              <h2 className="title-sm text-[18px] text-[var(--ink)]">{t.reportNew.previewHeading}</h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--ink-3)]">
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

            <div className="flex flex-wrap items-center gap-1.5">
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
                <span className="inline-flex items-center border border-[var(--rule-2)] px-1.5 py-[3px] text-[12px] font-medium text-[var(--ink-2)]">
                  {detection.detections.length > 0
                    ? `${t.reportNew.detectionsLabel}: ${detection.detections.length} (${
                        userConfirmedAi ? t.reportNew.aiDetectedConfirmed : t.reportNew.aiDetectedRejected
                      })`
                    : t.reportNew.aiScreenedNone}
                </span>
              ) : (
                <span className="inline-flex items-center border border-[var(--rule-2)] px-1.5 py-[3px] text-[12px] font-medium text-[var(--ink-3)]">
                  {t.reportNew.manualReportBadge}
                </span>
              )}
            </div>

            <dl className="divide-y divide-[var(--rule)] border-y border-[var(--rule)] text-[12px]">
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="text-[var(--ink-3)]">{t.reportNew.coordinatesLabel}</dt>
                <dd className="text-right font-mono text-[12px] text-[var(--ink)] tabular-nums">
                  {latitude?.toFixed(6)}, {longitude?.toFixed(6)} ({locationSource.toUpperCase()})
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="text-[var(--ink-3)]">{t.reportNew.areaLandmarkLabel}</dt>
                <dd className="max-w-[60%] text-right font-medium text-[var(--ink)]">
                  {areaName.trim() || t.reportNew.notSpecified}
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="text-[var(--ink-3)]">{t.reportNew.descriptionHeading}</dt>
                {issueType === "other" && customProblemTitle.trim() && (
                  <dd className="mt-1 font-semibold text-[var(--ink)]">
                    {customProblemTitle.trim()}
                  </dd>
                )}
                <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-[var(--ink)]">
                  {description.trim()}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap justify-between gap-3 border-t border-[var(--rule)] pt-4">
              <Button variant="outline" onClick={() => setStep("edit")} disabled={submitting}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {t.reportNew.backToEdit}
              </Button>
              <Button onClick={() => void handleSubmit()} loading={submitting} size="lg">
                {submitting ? t.reportNew.uploadingSubmitting : t.reportNew.submitReport}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <form
          onSubmit={goToPreview}
          className="border border-[var(--rule-ink)] bg-[var(--sheet)]"
        >
          <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-5 py-2">
            <span className="dateline text-[var(--ink-3)]">New record · citizen evidence</span>
            <span className="dateline text-[var(--press)]">Draft</span>
          </div>

          <div className="space-y-7 px-5 py-5 sm:px-6">
            <section className="space-y-3">
              <SectionHead
                index="01"
                title={t.reportNew.issueCategory}
                note={
                  categorySource === "ai_detected"
                    ? t.reportNew.aiAutoDetectedBadge
                    : t.reportNew.citizenSelectedBadge
                }
              />

              <div
                role="group"
                aria-label={t.reportNew.issueCategory}
                className="grid grid-cols-2 border border-[var(--rule-2)] bg-[var(--paper)]"
              >
                <button
                  type="button"
                  aria-pressed={detectionMode === "manual"}
                  onClick={() => {
                    setDetectionMode("manual");
                    setCategorySource("citizen");
                  }}
                  className={cn(
                    "flex flex-col items-start gap-0.5 px-3.5 py-2.5 text-left transition-colors",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
                    detectionMode === "manual"
                      ? "bg-[var(--ink)] text-[var(--paper)]"
                      : "bg-[var(--sheet)] text-[var(--ink)] hover:bg-[var(--paper)]"
                  )}
                >
                  <span className="flex items-center gap-2 text-[12.5px] font-semibold">
                    <Check
                      className={cn(
                        "h-3.5 w-3.5",
                        detectionMode === "manual" ? "text-[var(--press)]" : "opacity-40"
                      )}
                      aria-hidden="true"
                    />
                    {t.reportNew.modeManualLabel}
                  </span>
                  <span
                    className={cn(
                      "pl-5.5 text-[12px]",
                      detectionMode === "manual" ? "text-[var(--paper)]/75" : "text-[var(--ink-3)]"
                    )}
                  >
                    {t.reportNew.modeManualDesc}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={detectionMode === "ai"}
                  onClick={() => {
                    setDetectionMode("ai");
                    if (file && aiScreeningEnabled && token && !detection && !detecting) {
                      void runDetection(file, true);
                    }
                  }}
                  className={cn(
                    "flex flex-col items-start gap-0.5 border-l border-[var(--rule-2)] px-3.5 py-2.5 text-left transition-colors",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
                    detectionMode === "ai"
                      ? "bg-[var(--ink)] text-[var(--paper)]"
                      : "bg-[var(--sheet)] text-[var(--ink)] hover:bg-[var(--paper)]"
                  )}
                >
                  <span className="flex items-center gap-2 text-[12.5px] font-semibold">
                    <Cpu
                      className={cn(
                        "h-3.5 w-3.5",
                        detectionMode === "ai" ? "text-[var(--press)]" : "opacity-60"
                      )}
                      aria-hidden="true"
                    />
                    {t.reportNew.modeAiLabel}
                  </span>
                  <span
                    className={cn(
                      "pl-5.5 text-[12px]",
                      detectionMode === "ai" ? "text-[var(--paper)]/75" : "text-[var(--ink-3)]"
                    )}
                  >
                    {t.reportNew.modeAiDesc}
                  </span>
                </button>
              </div>

              {detectionMode === "manual" ? (
                <div className="space-y-3">
                  <div>
                    <button
                      type="button"
                      aria-expanded={categoryMenuOpen}
                      onClick={() => setCategoryMenuOpen((open) => !open)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 border border-[var(--rule-2)] bg-[var(--sheet)] px-3.5 py-3 text-left transition-colors",
                        "hover:bg-[var(--paper)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
                        categoryMenuOpen && "border-[var(--ink)]"
                      )}
                    >
                      <span className="min-w-0 space-y-0.5">
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 shrink-0 bg-[var(--press)]" aria-hidden="true" />
                          <span className="text-[13px] font-semibold text-[var(--ink)]">
                            {t.categories[issueType]}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--ink-3)]">
                            · {t.reportNew.categoryToggleHint}
                          </span>
                        </span>
                        <span className="block pl-4 text-[12px] text-[var(--ink-3)]">
                          {t.categoryDescriptions[issueType]}
                        </span>
                      </span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-[var(--ink-2)] transition-transform duration-150",
                          categoryMenuOpen && "rotate-180"
                        )}
                        aria-hidden="true"
                      />
                    </button>

                    {categoryMenuOpen && (
                      <div
                        role="listbox"
                        aria-label={t.reportNew.issueCategory}
                        className="divide-y divide-[var(--rule)] border border-t-0 border-[var(--ink)] bg-[var(--sheet)]"
                      >
                        {ISSUE_CATEGORIES.map((cat) => {
                          const selected = issueType === cat.value;
                          return (
                            <button
                              key={cat.value}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => {
                                setIssueType(cat.value);
                                setCategorySource("citizen");
                                setCategoryMenuOpen(false);
                              }}
                              className={cn(
                                "flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors",
                                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
                                selected
                                  ? "border-l-2 border-l-[var(--press)] bg-[var(--press-wash)]"
                                  : "hover:bg-[var(--paper)]"
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center border",
                                  selected
                                    ? "border-[var(--press)] bg-[var(--press)] text-white"
                                    : "border-[var(--rule-2)]"
                                )}
                                aria-hidden="true"
                              >
                                {selected && <Check className="h-2.5 w-2.5" />}
                              </span>
                              <span className="min-w-0">
                                <span className="block text-[12.5px] font-semibold text-[var(--ink)]">
                                  {t.categories[cat.value]}
                                </span>
                                <span className="block text-[12px] leading-relaxed text-[var(--ink-3)]">
                                  {t.categoryDescriptions[cat.value]}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {issueType === "other" && (
                    <div className="border border-[var(--rule-2)] bg-[var(--paper)] p-3.5">
                      <FormField
                        id="custom-problem-title"
                        label={t.reportNew.customProblemLabel}
                        required
                      >
                        <Input
                          id="custom-problem-title"
                          type="text"
                          required
                          minLength={3}
                          maxLength={120}
                          value={customProblemTitle}
                          onChange={(e) => setCustomProblemTitle(e.target.value)}
                          placeholder={t.reportNew.customProblemPlaceholder}
                        />
                      </FormField>
                    </div>
                  )}

                  {!selectedCategory.aiSupported && (
                    <p className="border-l-2 border-[var(--rule-2)] pl-2.5 text-[12px] leading-relaxed text-[var(--ink-3)]">
                      {t.reportNew.manualModePrefix}{" "}
                      <strong className="text-[var(--ink)]">{t.categories[selectedCategory.value]}</strong>{" "}
                      {t.reportNew.manualModeSuffix}
                    </p>
                  )}
                </div>
              ) : (
                <div className="border border-[var(--rule)] bg-[var(--paper)] p-3.5">
                  {!aiScreeningEnabled ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--active)]">
                      <span>{t.reportNew.aiAutoDetectUnavailable}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDetectionMode("manual");
                          setCategorySource("citizen");
                        }}
                      >
                        {t.reportNew.overrideManually}
                      </Button>
                    </div>
                  ) : detecting ? (
                    <div className="flex items-center gap-2.5 text-[12.5px] font-medium text-[var(--ink)]">
                      <Cpu className="h-4 w-4 animate-pulse text-[var(--press)]" aria-hidden="true" />
                      <span>{t.reportNew.aiAnalyzingPhoto}</span>
                    </div>
                  ) : detection?.suggested_issue_type ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[12px] text-[var(--ink-3)]">
                            {t.reportNew.aiDetectedCategoryLabel}
                          </span>
                          <IssueTypeBadge issueType={issueType} />
                          <span className="border border-[var(--verified)] bg-[var(--verified-wash)] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--verified)]">
                            {t.reportNew.aiAutoDetectedBadge}
                          </span>
                        </div>
                        <p className="text-[12px] text-[var(--ink-3)]">
                          {t.categoryDescriptions[issueType]}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDetectionMode("manual");
                          setCategorySource("citizen");
                        }}
                      >
                        {t.reportNew.overrideManually}
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="max-w-[52ch] text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                        {t.reportNew.aiAutoDetectNotice}
                      </p>
                      {file && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => void runDetection(file, true)}
                        >
                          <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.reportNew.runAiButton}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <SectionHead
                index="02"
                title={t.reportNew.photoLabel}
                note={file ? "1 photo attached" : undefined}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="max-w-[42ch] text-[12px] leading-relaxed text-[var(--ink-3)]">
                  {t.reportNew.exifNotice}
                </p>
                <label htmlFor="hazard-camera" className={cn(buttonClasses("outline", "sm"), "cursor-pointer")}>
                  <Camera className="h-3.5 w-3.5 text-[var(--press)]" aria-hidden="true" />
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
                className="flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-[var(--rule-2)] bg-[var(--paper)] px-4 py-6 text-center transition-colors hover:border-[var(--ink)]"
              >
                <Upload className="h-4 w-4 text-[var(--press)]" aria-hidden="true" />
                <span className="text-[12px] font-semibold text-[var(--ink)]">
                  {file ? file.name : t.reportNew.choosePhoto}
                </span>
                <span className="text-[12px] text-[var(--ink-3)]">JPEG · PNG · WebP · ≤ 5 MB</span>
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
                <div className="border border-[var(--rule)] bg-[var(--paper)] p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold text-[var(--ink)]">
                        {t.reportNew.aiScreeningTitle}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--ink-3)]">
                        {t.reportNew.aiScreeningHint}
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-[var(--ink-3)]">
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
                    <div className="mt-3 space-y-3 border-t border-[var(--rule)] pt-3">
                      <div className="flex flex-wrap gap-4 font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                        <span>
                          {t.reportNew.detectionsLabel}:{" "}
                          <strong className="text-[var(--ink)]">{detection.detections.length}</strong>
                        </span>
                        <span>
                          {t.reportNew.latencyLabel}:{" "}
                          <strong className="text-[var(--ink)]">{detection.inference_time_ms} ms</strong>
                        </span>
                        <span>
                          {t.reportNew.modelLabel}:{" "}
                          <strong className="text-[var(--ink)]">{detection.model}</strong>
                        </span>
                      </div>

                      {detection.advisory_summary && (
                        <p className="border-l-2 border-[var(--rule-2)] pl-2.5 text-[12px] leading-relaxed text-[var(--ink-2)]">
                          {detection.advisory_summary}
                        </p>
                      )}

                      {detection.suggested_issue_type && detection.suggested_issue_type !== issueType && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--review)]/40 bg-[var(--review-wash)] px-3 py-2 text-[12px] text-[var(--review)]">
                          <span>
                            {t.reportNew.switchCategoryPrefix}{" "}
                            <strong>{t.categories[detection.suggested_issue_type]}</strong>
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setIssueType(detection.suggested_issue_type!);
                              setCategorySource("ai_detected");
                            }}
                          >
                            {t.categories[detection.suggested_issue_type]}
                          </Button>
                        </div>
                      )}

                      {detection.detections.length > 0 ? (
                        <>
                          <div className="flex flex-wrap gap-1.5">
                            {detection.detections.map((d, i) => (
                              <span
                                key={`${i}-${d.bbox.x1}`}
                                className="border border-[var(--rule-2)] bg-[var(--sheet)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--ink)]"
                              >
                                #{i + 1} {d.class_name} · {Math.round(d.confidence * 100)}%
                              </span>
                            ))}
                          </div>
                          <p className="flex items-start gap-2 border-l-2 border-[var(--active)] bg-[var(--active-wash)] p-2.5 text-[12px] leading-relaxed text-[var(--active)]">
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {detection.severity_note} {t.reportNew.suggestedHeuristic}{" "}
                              <strong>
                                {detection.heuristic_severity
                                  ? t.severities[detection.heuristic_severity]
                                  : ""}
                              </strong>
                              .
                            </span>
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[12px] font-semibold text-[var(--ink)]">
                              {t.reportNew.confirmAiResult}
                            </span>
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
                        <p className="text-[12px] text-[var(--ink-3)]">{t.reportNew.noPotholeDetected}</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <SectionHead
                index="03"
                title={t.reportNew.pinLocationTitle}
                note={
                  latitude !== null && longitude !== null
                    ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
                    : undefined
                }
              />
              <div className="flex justify-end">
                <Button type="button" variant="outline" size="sm" onClick={useGps}>
                  <Crosshair className="h-3.5 w-3.5 text-[var(--press)]" aria-hidden="true" />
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
              <p className="font-mono text-[12px] text-[var(--ink-3)] tabular-nums">
                {latitude !== null && longitude !== null
                  ? `${t.reportNew.selectedLocationPrefix} ${latitude}, ${longitude} (${locationSource.toUpperCase()})`
                  : t.reportNew.locationHint}
              </p>

              {(duplicates.length > 0 || pendingNearbyCount > 0) && (
                <div
                  role="status"
                  className="space-y-2 border-l-2 border-[var(--active)] bg-[var(--active-wash)] p-3 text-[12px] leading-relaxed text-[var(--active)]"
                >
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {t.reportNew.duplicateTitle} ({duplicates.length + pendingNearbyCount})
                  </p>
                  <p className="opacity-90">{t.reportNew.duplicateNote}</p>
                  {pendingNearbyCount > 0 && (
                    <p className="font-medium opacity-90">
                      {pendingNearbyCount} {t.reportNew.pendingNearbyNote}
                    </p>
                  )}
                  {duplicates.length > 0 && (
                    <ul className="space-y-1.5 border-t border-[var(--active)]/30 pt-2">
                      {duplicates.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center justify-between gap-2">
                          <span className="truncate">
                            <strong className="font-mono">{formatTrackingId(m.id)}</strong> ·{" "}
                            {t.statuses[m.status]} · {m.description_excerpt}
                          </span>
                          <span className="shrink-0 font-mono font-semibold tabular-nums">
                            ~{m.distance_meters}m
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <SectionHead index="04" title={t.reportNew.descriptionLabel} note="Required" />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="report-area" label={t.reportNew.areaLabel} hint={t.reportNew.areaHint}>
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
            </section>

            <div className="flex flex-col gap-2 border-t border-[var(--rule)] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-[38ch] text-[12px] leading-relaxed text-[var(--ink-3)]">
                Submitting does not publish the hazard. A moderator verifies it before it appears on the
                public map.
              </p>
              <Button type="submit" size="lg" className="w-full sm:w-auto">
                {t.reportNew.reviewPreview}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default function NewReportPage() {
  const { t } = useLocale();
  return (
    <AuthGate nextPath="/report/new" description={t.reportNew.authGateDesc}>
      <NewReportContent />
    </AuthGate>
  );
}
