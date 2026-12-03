"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { BboxOverlay } from "@/components/BboxOverlay";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import { apiClient } from "@/lib/api-client";
import type { ReportDetail, SeverityLevel } from "@/lib/types";

export default function ReportDetailsPage() {
  const params = useParams<{ id: string }>();
  const { token, profile, loading: authLoading } = useAuth();

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editDesc, setEditDesc] = useState("");
  const [editSeverity, setEditSeverity] = useState<SeverityLevel>("medium");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !token || !params.id) return;
    let active = true;
    apiClient
      .getReportById(token, params.id)
      .then((res) => {
        if (!active) return;
        setReport(res);
        setEditDesc(res.description);
        setEditSeverity(res.severity);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, token, params.id]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !report) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await apiClient.updatePendingReport(token, report.id, {
        description: editDesc.trim(),
        severity: editSeverity,
      });
      setReport(updated);
      setNotice("Pending report updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  if (!authLoading && !token) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Sign in required</h1>
        <Link href="/login" className="mt-4 inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  if (loading) return <p className="text-sm text-slate-500">Loading report details...</p>;
  if (error && !report) return <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>;
  if (!report) return null;

  const canCitizenEdit = report.status === "pending" && profile?.user_id === report.user_id;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <IssueTypeBadge issueType={report.issue_type} />
          <StatusBadge status={report.status} />
          <SeverityBadge severity={report.severity} source={report.severity_source} />
        </div>
        <Link href="/reports" className="text-sm font-medium text-teal-700 hover:underline">
          &larr; Back to My Reports
        </Link>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
      {notice && <div className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">{notice}</div>}

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          {report.image_url ? (
            <BboxOverlay
              imageUrl={report.image_url}
              alt="Submitted road evidence"
              detections={report.bounding_boxes}
            />
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500">
              Private image preview unavailable.
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">User Description</p>
            <p className="mt-1 text-slate-900">{report.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
            <div>
              <span className="text-slate-500">Coordinates</span>
              <p className="font-medium text-slate-900">
                {report.latitude.toFixed(5)}, {report.longitude.toFixed(5)} ({report.location_source.toUpperCase()})
              </p>
            </div>
            <div>
              <span className="text-slate-500">AI Detection</span>
              <p className="font-medium text-slate-900">
                {report.ai_detected
                  ? `Detected (${Math.round((report.ai_confidence ?? 0) * 100)}%)`
                  : "No AI pothole box"}
              </p>
            </div>
            <div>
              <span className="text-slate-500">User AI Confirmation</span>
              <p className="font-medium text-slate-900">
                {report.user_confirmed_ai === null
                  ? "N/A (Manual)"
                  : report.user_confirmed_ai
                    ? "Confirmed by citizen"
                    : "Rejected by citizen"}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Submitted</span>
              <p className="font-medium text-slate-900">{new Date(report.created_at).toLocaleString()}</p>
            </div>
          </div>

          {report.admin_notes && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
              <p className="text-xs font-semibold uppercase text-blue-900">Admin Verification Notes</p>
              <p className="mt-1 text-sm text-blue-950">{report.admin_notes}</p>
            </div>
          )}

          {canCitizenEdit && (
            <form onSubmit={handleSave} className="space-y-3 border-t border-slate-200 pt-4">
              <p className="text-xs font-semibold uppercase text-slate-600">Edit Pending Report</p>
              <textarea
                rows={2}
                minLength={10}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={editSeverity}
                onChange={(e) => setEditSeverity(e.target.value as SeverityLevel)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
