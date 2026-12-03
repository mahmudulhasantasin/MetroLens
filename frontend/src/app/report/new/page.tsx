"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Cpu, Crosshair, Upload, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BboxOverlay } from "@/components/BboxOverlay";
import { apiClient } from "@/lib/api-client";
import type { IssueType, PotholeDetectionResponse, SeverityLevel } from "@/lib/types";

const LocationPickerMap = dynamic(
  () => import("@/components/LeafletMap").then((m) => m.LocationPickerMap),
  { ssr: false, loading: () => <div className="h-64 rounded-lg bg-slate-100" /> }
);

export default function NewReportPage() {
  const router = useRouter();
  const { token, loading: authLoading } = useAuth();

  const [issueType, setIssueType] = useState<IssueType>("pothole");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [detection, setDetection] = useState<PotholeDetectionResponse | null>(null);
  const [userConfirmedAi, setUserConfirmedAi] = useState<boolean | null>(null);

  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationSource, setLocationSource] = useState<"gps" | "manual">("manual");
  const [severity, setSeverity] = useState<SeverityLevel>("medium");
  const [severitySource, setSeveritySource] = useState<"heuristic_bbox" | "user_provided">("user_provided");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authLoading && !token) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Sign in required</h1>
        <p className="mt-2 text-sm text-slate-600">Sign in to upload road evidence and run pothole AI detection.</p>
        <Link href="/login" className="mt-4 inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  const handleFileChange = (selected: File | null) => {
    setError(null);
    setDetection(null);
    setUserConfirmedAi(null);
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
    if (!token || !file) return;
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
      },
      () => setError("Could not acquire GPS fix. Click on the map to pick a location manually.")
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !file) {
      setError("Please attach a road photo.");
      return;
    }
    if (latitude === null || longitude === null) {
      setError("Please attach GPS coordinates or click a location on the map.");
      return;
    }
    if (issueType === "pothole" && detection && detection.detections.length > 0 && userConfirmedAi === null) {
      setError("Please confirm or reject the AI pothole detection before submitting.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("issue_type", issueType);
      form.append("description", description.trim());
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
      router.push(`/reports/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Report submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Submit Road Hazard Report</h1>
        <p className="text-sm text-slate-600">
          AI detection is active for potholes only. Garbage, waterlogging, and other issues are submitted manually.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <label className="block text-sm font-semibold text-slate-800">1. Issue Type</label>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(["pothole", "garbage", "waterlogging", "other"] as IssueType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setIssueType(t);
                  if (t !== "pothole") {
                    setDetection(null);
                    setUserConfirmedAi(null);
                    setSeveritySource("user_provided");
                  }
                }}
                className={`rounded-lg border px-3 py-2 text-sm font-medium capitalize ${
                  issueType === t
                    ? "border-teal-700 bg-teal-50 text-teal-900"
                    : "border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          {issueType !== "pothole" && (
            <p className="mt-2 text-xs text-slate-500">
              Manual report mode: {issueType} issues are not screened by the pothole AI model.
            </p>
          )}
        </div>

        <div className="space-y-3">
          <label className="block text-sm font-semibold text-slate-800">2. Upload Photo (JPEG, PNG, WebP &le; 5 MB)</label>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-sm font-medium text-slate-700 hover:border-teal-600">
            <Upload className="h-4 w-4 text-teal-700" />
            <span>{file ? file.name : "Choose road hazard photo"}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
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

          {issueType === "pothole" && file && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">AI Pothole Screening (YOLOv8s ONNX)</p>
                  <p className="text-xs text-slate-600">
                    Runs on CPU backend; first request after idle may take ~30s while server wakes.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={detecting}
                  onClick={() => void runDetection()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  <Cpu className="h-3.5 w-3.5" />
                  {detecting ? "Running AI..." : detection ? "Re-run Detection" : "Run AI Detection"}
                </button>
              </div>

              {detection && (
                <div className="space-y-3 border-t border-slate-200 pt-3 text-sm">
                  <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                    <span>Detections: <strong>{detection.detections.length}</strong></span>
                    <span>Inference time: <strong>{detection.inference_time_ms} ms</strong></span>
                    <span>Model: <strong>{detection.model}</strong></span>
                  </div>

                  {detection.detections.length > 0 ? (
                    <>
                      <p className="text-xs text-amber-900">
                        {detection.severity_note} Suggested heuristic severity: <strong className="capitalize">{detection.heuristic_severity}</strong>.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-800">Confirm AI result:</span>
                        <button
                          type="button"
                          onClick={() => setUserConfirmedAi(true)}
                          className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                            userConfirmedAi === true
                              ? "border-emerald-700 bg-emerald-600 text-white"
                              : "border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Confirm Pothole
                        </button>
                        <button
                          type="button"
                          onClick={() => setUserConfirmedAi(false)}
                          className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-semibold ${
                            userConfirmedAi === false
                              ? "border-rose-700 bg-rose-600 text-white"
                              : "border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject False Positive
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-700">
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
            <label className="text-sm font-semibold text-slate-800">3. Pin Location (GPS or Click Map)</label>
            <button
              type="button"
              onClick={useGps}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Crosshair className="h-3.5 w-3.5 text-teal-700" />
              Use Current GPS
            </button>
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
          <p className="text-xs text-slate-600">
            {latitude !== null && longitude !== null
              ? `Selected: ${latitude}, ${longitude} (${locationSource.toUpperCase()})`
              : "Click anywhere on the map or press Use Current GPS."}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-semibold text-slate-800">4. Severity</label>
            <select
              value={severity}
              onChange={(e) => {
                setSeverity(e.target.value as SeverityLevel);
                setSeveritySource("user_provided");
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <p className="mt-1 text-xs text-slate-500">Source: {severitySource.replace("_", " ")}</p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-800">5. Description</label>
          <textarea
            required
            minLength={10}
            maxLength={2000}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the hazard location, road lane impact, and visibility..."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {submitting ? "Uploading & Submitting Report..." : "Submit Hazard Report"}
        </button>
      </form>
    </div>
  );
}
