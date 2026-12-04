"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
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
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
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
import { ISSUE_CATEGORIES, ISSUE_CATEGORY_MAP } from "@/lib/constants";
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedReport, setSubmittedReport] = useState<ReportDetail | null>(null);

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
          if (active) setDuplicates(res.matches);
        })
        .catch(() => {
          if (active) setDuplicates([]);
        });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [token, issueType, latitude, longitude]);

  const selectedCategory = ISSUE_CATEGORY_MAP[issueType];

  const handleFileChange = (selected: File | null) => {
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
    if (selected.size > 5 * 1024 * 1024) {
      setError("Image exceeds the 5 MB upload limit.");
      return;
    }
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const runDetection = async () => {
    if (!token || !file || issueType !== "pothole") return;
    setError(null);
    setDetecting(true);
    try {
      const res = await apiClient.detectPotholes(token, file);
      setDetection(res);
      if (res.heuristic_severity) {
        setSeverity(res.heuristic_severity);
        setSeveritySource("heuristic_bbox");
      } else {
        setSeveritySource("user_provided");
      }
      setUserConfirmedAi(res.detections.length === 0 ? false : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI detection failed.");
    } finally {
      setDetecting(false);
    }
  };

  const useGps = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError("Browser geolocation is unavailable. Click on the map instead.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocationSource("gps");
        pushToast({ tone: "info", title: "GPS coordinates captured" });
      },
      () => setError("Could not acquire GPS fix. Click on the map to pick a location manually.")
    );
  };

  const validateForPreview = (): boolean => {
    if (!file) {
      setError("Please attach a supporting photo (JPEG, PNG, or WebP).");
      return false;
    }
    if (issueType === "pothole" && detection && detection.detections.length > 0 && userConfirmedAi === null) {
      setError("Please confirm or reject the AI pothole detection before continuing.");
      return false;
    }
    if (latitude === null || longitude === null) {
      setError("Please capture GPS coordinates or click a pin on the map.");
      return false;
    }
    if (description.trim().length < 10) {
      setError("Please write at least 10 characters describing the hazard.");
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
      form.append("severity_source", issueType === "pothole" ? severitySource : "user_provided");
      if (issueType === "pothole" && detection) {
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
        title: "Hazard report submitted",
        description: `Tracking ID ${formatTrackingId(created.id)}`,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Report submission failed.");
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
    setError(null);
    setSubmittedReport(null);
  };

  const copyTrackingId = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ tone: "success", title: "Tracking ID copied" });
    } catch {
      pushToast({ tone: "error", title: "Could not copy to clipboard" });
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
                <h1 className="text-xl font-bold text-[var(--fg)]">Report Submitted for Moderation</h1>
                <p className="mt-1 text-sm text-[var(--fg-muted)]">
                  Your evidence has been stored privately. Moderators will review it before publishing to the public map.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  Report Tracking ID
                </span>
                <Button variant="outline" size="sm" onClick={() => void copyTrackingId(shortId)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy {shortId}
                </Button>
              </div>
              <p className="font-mono-data text-lg font-bold text-[var(--fg)]">{shortId}</p>
              <p className="font-mono-data break-all text-xs text-[var(--fg-muted)]">
                Reference UUID: {submittedReport.id}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <IssueTypeBadge issueType={submittedReport.issue_type} />
              <StatusBadge status={submittedReport.status} />
              <SeverityBadge severity={submittedReport.severity} source={submittedReport.severity_source} />
            </div>

            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <div>
                <span className="text-[var(--fg-muted)]">Coordinates</span>
                <p className="font-mono-data font-medium text-[var(--fg)]">
                  {submittedReport.latitude.toFixed(5)}, {submittedReport.longitude.toFixed(5)}
                </p>
              </div>
              <div>
                <span className="text-[var(--fg-muted)]">Submitted At</span>
                <p className="font-medium text-[var(--fg)]">{formatDateTime(submittedReport.created_at)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 border-t border-[var(--border)] pt-5">
              <Link href={`/reports/${submittedReport.id}`} className={buttonClasses("primary", "md")}>
                View Report &amp; Status Timeline
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Button variant="outline" onClick={resetWizard}>
                Submit Another Report
              </Button>
              <Link href="/dashboard" className={buttonClasses("ghost", "md")}>
                Back to Dashboard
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

      <ol className="grid grid-cols-3 gap-2 text-xs font-semibold" aria-label="Reporting workflow steps">
        <li
          className={cn(
            "rounded-lg border px-3 py-2 text-center",
            step === "edit"
              ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
          )}
        >
          1. Evidence &amp; Location
        </li>
        <li
          className={cn(
            "rounded-lg border px-3 py-2 text-center",
            step === "preview"
              ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
          )}
        >
          2. Review Preview
        </li>
        <li className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-center text-[var(--fg-muted)]">
          3. Tracking ID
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
              <h2 className="text-lg font-bold text-[var(--fg)]">Preview Report Before Submission</h2>
              <p className="text-sm text-[var(--fg-muted)]">
                Verify your photo, category, coordinates, and description before uploading.
              </p>
            </div>

            {previewUrl && (
              <BboxOverlay
                imageUrl={previewUrl}
                alt="Report photo preview"
                detections={issueType === "pothole" ? (detection?.detections ?? []) : []}
                imageWidth={detection?.image_width}
                imageHeight={detection?.image_height}
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <IssueTypeBadge issueType={issueType} />
              <SeverityBadge
                severity={severity}
                source={issueType === "pothole" ? severitySource : "user_provided"}
              />
              {issueType === "pothole" && detection ? (
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg)]">
                  {detection.detections.length > 0
                    ? `AI detected (${detection.detections.length} box, ${
                        userConfirmedAi ? "confirmed by you" : "rejected by you"
                      })`
                    : "AI screened (no pothole box above threshold)"}
                </span>
              ) : (
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--fg-muted)]">
                  Manual citizen report (no AI detection)
                </span>
              )}
            </div>

            <dl className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase text-[var(--fg-muted)]">Coordinates</dt>
                <dd className="mt-1 font-mono-data text-[var(--fg)]">
                  {latitude?.toFixed(6)}, {longitude?.toFixed(6)} ({locationSource.toUpperCase()})
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase text-[var(--fg-muted)]">Area / Landmark</dt>
                <dd className="mt-1 text-[var(--fg)]">{areaName.trim() || "Not specified"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase text-[var(--fg-muted)]">Description</dt>
                <dd className="mt-1 whitespace-pre-wrap text-[var(--fg)]">{description.trim()}</dd>
              </div>
            </dl>

            <div className="flex flex-wrap justify-between gap-3 border-t border-[var(--border)] pt-4">
              <Button variant="outline" onClick={() => setStep("edit")} disabled={submitting}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Edit
              </Button>
              <Button onClick={() => void handleSubmit()} loading={submitting} size="lg">
                {submitting ? "Uploading & Submitting..." : "Confirm & Submit Report"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={goToPreview}>
          <Card>
            <CardContent className="space-y-6 p-6">
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[var(--fg)]">Issue Category</p>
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
                          if (cat.value !== "pothole") {
                            setDetection(null);
                            setUserConfirmedAi(null);
                            setSeveritySource("user_provided");
                          }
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
                          <span className="text-sm font-semibold text-[var(--fg)]">{cat.label}</span>
                          {cat.aiSupported && (
                            <span className="rounded bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-fg)]">
                              AI Option
                            </span>
                          )}
                        </div>
                        <span className="mt-1 text-xs text-[var(--fg-muted)]">{cat.description}</span>
                      </button>
                    );
                  })}
                </div>
                {!selectedCategory.aiSupported && (
                  <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs text-[var(--fg-muted)]">
                    Manual mode: <strong className="text-[var(--fg)]">{selectedCategory.label}</strong> reports are submitted for human moderator review without AI inference.
                  </p>
                )}
              </div>

              <div className="space-y-3">
                <label htmlFor="hazard-photo" className="block text-sm font-semibold text-[var(--fg)]">
                  Supporting Photo (JPEG, PNG, WebP &le; 5 MB)
                </label>
                <label
                  htmlFor="hazard-photo"
                  className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--surface-subtle)] p-6 text-center text-sm font-medium text-[var(--fg)] transition-colors hover:border-[var(--accent)]"
                >
                  <Upload className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                  <span>{file ? file.name : "Choose road hazard photo"}</span>
                  <span className="text-xs font-normal text-[var(--fg-muted)]">
                    EXIF metadata is stripped automatically before storage
                  </span>
                  <input
                    id="hazard-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  />
                </label>

                {previewUrl && (
                  <BboxOverlay
                    imageUrl={previewUrl}
                    alt="Uploaded hazard preview"
                    detections={issueType === "pothole" ? (detection?.detections ?? []) : []}
                    imageWidth={detection?.image_width}
                    imageHeight={detection?.image_height}
                  />
                )}

                {issueType === "pothole" && file && (
                  <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[var(--fg)]">
                          Optional AI Pothole Screening (YOLOv8s ONNX)
                        </p>
                        <p className="text-xs text-[var(--fg-muted)]">
                          Runs server-side on CPU; cold wake-up on free hosting may take up to 30s.
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        loading={detecting}
                        onClick={() => void runDetection()}
                      >
                        <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                        {detecting ? "Running AI..." : detection ? "Re-run Detection" : "Run AI Detection"}
                      </Button>
                    </div>

                    {detection && (
                      <div className="space-y-3 border-t border-[var(--border)] pt-3 text-sm">
                        <div className="flex flex-wrap gap-4 font-mono-data text-xs text-[var(--fg-muted)]">
                          <span>Detections: <strong className="text-[var(--fg)]">{detection.detections.length}</strong></span>
                          <span>Latency: <strong className="text-[var(--fg)]">{detection.inference_time_ms} ms</strong></span>
                          <span>Model: <strong className="text-[var(--fg)]">{detection.model}</strong></span>
                        </div>

                        {detection.detections.length > 0 ? (
                          <>
                            <div className="flex flex-wrap gap-2">
                              {detection.detections.map((d, i) => (
                                <span
                                  key={`${i}-${d.bbox.x1}`}
                                  className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono-data text-xs text-[var(--fg)]"
                                >
                                  #{i + 1} pothole &middot; {Math.round(d.confidence * 100)}%
                                </span>
                              ))}
                            </div>
                            <p className="flex items-start gap-2 rounded-lg border border-amber-300/70 bg-amber-50 p-2.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>
                                {detection.severity_note} Suggested heuristic severity:{" "}
                                <strong className="capitalize">{detection.heuristic_severity}</strong>.
                              </span>
                            </p>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[var(--fg)]">Confirm AI result:</span>
                              <Button
                                type="button"
                                size="sm"
                                variant={userConfirmedAi === true ? "primary" : "outline"}
                                onClick={() => setUserConfirmedAi(true)}
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Confirm Pothole
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={userConfirmedAi === false ? "danger" : "outline"}
                                onClick={() => setUserConfirmedAi(false)}
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                                Reject False Positive
                              </Button>
                            </div>
                          </>
                        ) : (
                          <p className="text-xs text-[var(--fg-muted)]">
                            No potholes detected above confidence threshold. You can still submit this report for human review.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--fg)]">Pin Location (GPS or Map Click)</span>
                  <Button type="button" variant="outline" size="sm" onClick={useGps}>
                    <Crosshair className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Use Current GPS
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
                    ? `Selected: ${latitude}, ${longitude} (${locationSource.toUpperCase()})`
                    : "Click anywhere on the map or press Use Current GPS."}
                </p>

                {duplicates.length > 0 && (
                  <div
                    role="status"
                    className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
                  >
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                      {t.reportNew.duplicateTitle} ({duplicates.length})
                    </p>
                    <p className="opacity-90">{t.reportNew.duplicateNote}</p>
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
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="report-area"
                  label="Area / Neighborhood"
                  hint="Optional locality name for public map search"
                >
                  <Input
                    id="report-area"
                    type="text"
                    maxLength={120}
                    value={areaName}
                    onChange={(e) => setAreaName(e.target.value)}
                    placeholder="e.g., Banani Road 11"
                  />
                </FormField>

                <FormField
                  id="report-severity"
                  label="Severity"
                  hint={`Source: ${severitySource.replace("_", " ")}`}
                >
                  <Select
                    id="report-severity"
                    value={severity}
                    onChange={(e) => {
                      setSeverity(e.target.value as SeverityLevel);
                      setSeveritySource("user_provided");
                    }}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </Select>
                </FormField>
              </div>

              <FormField
                id="report-description"
                label="Hazard Description"
                hint="Include lane impact, nearby landmarks, or pedestrian risk (min 10 chars)"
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
                  placeholder="Describe the hazard location, road lane impact, and visibility..."
                />
              </FormField>

              <Button type="submit" size="lg" className="w-full">
                Review Report Preview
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
  return (
    <AuthGate
      nextPath="/report/new"
      description="Sign in to upload road hazard photos and run optional pothole AI screening."
    >
      <NewReportContent />
    </AuthGate>
  );
}
