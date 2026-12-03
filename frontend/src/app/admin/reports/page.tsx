"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { BboxOverlay } from "@/components/BboxOverlay";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import { apiClient } from "@/lib/api-client";
import type { ReportDetail, ReportStatus, SeverityLevel } from "@/lib/types";

export default function AdminReportsQueuePage() {
  const { token, profile, loading: authLoading } = useAuth();
  const [reports, setReports] = useState<ReportDetail[]>([]);
  const [selected, setSelected] = useState<ReportDetail | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [issueType, setIssueType] = useState("");
  const [search, setSearch] = useState("");

  const [nextStatus, setNextStatus] = useState<ReportStatus>("verified");
  const [adminNotes, setAdminNotes] = useState("");
  const [overrideSeverity, setOverrideSeverity] = useState<SeverityLevel | "">("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !token || profile?.role !== "admin") return;
    let active = true;
    apiClient
      .getAdminReports(token, {
        status: statusFilter || undefined,
        issue_type: issueType || undefined,
        search: search || undefined,
      })
      .then((res) => {
        if (!active) return;
        setReports(res.items);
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
  }, [authLoading, token, profile, statusFilter, issueType, search]);

  const openReport = (r: ReportDetail) => {
    setSelected(r);
    setNextStatus(r.status === "pending" ? "verified" : r.status);
    setAdminNotes(r.admin_notes ?? "");
    setOverrideSeverity(r.severity);
  };

  const handleTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selected) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiClient.updateAdminReportStatus(token, selected.id, {
        status: nextStatus,
        admin_notes: adminNotes,
        severity: overrideSeverity || undefined,
      });
      setSelected(updated);
      setReports((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update report status.");
    } finally {
      setSaving(false);
    }
  };

  if (!authLoading && (!token || profile?.role !== "admin")) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Administrator Access Required</h1>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Report Moderation</h1>
          <p className="text-sm text-slate-600">Verify citizen evidence, review AI detections, and manage report status.</p>
        </div>
        <Link href="/admin" className="text-sm font-medium text-teal-700 hover:underline">
          &larr; Analytics Overview
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search description or notes..."
          className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
        <select
          value={issueType}
          onChange={(e) => setIssueType(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Types</option>
          <option value="pothole">Pothole</option>
          <option value="garbage">Garbage</option>
          <option value="waterlogging">Waterlogging</option>
          <option value="other">Other</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="verified">Verified</option>
          <option value="resolved">Resolved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {loading ? (
            <p className="text-sm text-slate-500">Loading reports...</p>
          ) : reports.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              No reports found.
            </div>
          ) : (
            reports.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => openReport(r)}
                className={`w-full rounded-xl border p-4 text-left transition-colors ${
                  selected?.id === r.id
                    ? "border-teal-700 bg-teal-50/40"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <IssueTypeBadge issueType={r.issue_type} />
                  <StatusBadge status={r.status} />
                  <SeverityBadge severity={r.severity} source={r.severity_source} />
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-800">{r.description}</p>
                <div className="mt-2 flex justify-between text-xs text-slate-500">
                  <span>{r.ai_detected ? `AI (${Math.round((r.ai_confidence ?? 0) * 100)}%)` : "Manual"}</span>
                  <span>{new Date(r.created_at).toLocaleString()}</span>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          {!selected ? (
            <p className="py-12 text-center text-sm text-slate-500">Select a report on the left to inspect evidence and update status.</p>
          ) : (
            <div className="space-y-4">
              {selected.image_url && (
                <BboxOverlay
                  imageUrl={selected.image_url}
                  alt="Report evidence"
                  detections={selected.bounding_boxes}
                />
              )}
              <div className="text-xs text-slate-600">
                <p><strong>Location:</strong> {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)} ({selected.location_source})</p>
                <p><strong>AI Confirmation:</strong> {selected.user_confirmed_ai === null ? "N/A" : selected.user_confirmed_ai ? "Confirmed" : "Rejected"}</p>
              </div>
              <form onSubmit={handleTransition} className="space-y-3 border-t border-slate-200 pt-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600">Next Status</label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="pending">Pending</option>
                    <option value="under_review">Under Review</option>
                    <option value="verified">Verified</option>
                    <option value="resolved">Resolved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600">Admin Severity Verification</label>
                  <select
                    value={overrideSeverity}
                    onChange={(e) => setOverrideSeverity(e.target.value as SeverityLevel)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-600">Admin Notes</label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Verification decision notes..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {saving ? "Updating..." : "Update Report Status"}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
