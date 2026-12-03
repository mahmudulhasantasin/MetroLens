"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import { apiClient } from "@/lib/api-client";
import type { MyReportsResponse } from "@/lib/types";

export default function MyReportsPage() {
  const { token, loading: authLoading } = useAuth();
  const [data, setData] = useState<MyReportsResponse | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [issueType, setIssueType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !token) return;
    let active = true;
    apiClient
      .getMyReports(token, {
        status: statusFilter || undefined,
        issue_type: issueType || undefined,
      })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to fetch reports.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, token, statusFilter, issueType]);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Reports</h1>
          <p className="text-sm text-slate-600">Review your submissions, AI detection status, and moderation progress.</p>
        </div>
        <div className="flex flex-wrap gap-2">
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
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading reports...</p>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No reports match your current filter.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.items.map((r) => (
            <Link
              key={r.id}
              href={`/reports/${r.id}`}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-shadow hover:shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <IssueTypeBadge issueType={r.issue_type} />
                <StatusBadge status={r.status} />
                <SeverityBadge severity={r.severity} source={r.severity_source} />
              </div>
              <p className="mt-3 line-clamp-2 text-sm text-slate-800">{r.description}</p>
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>{r.ai_detected ? `AI detected (${Math.round((r.ai_confidence ?? 0) * 100)}%)` : "Manual / No AI box"}</span>
                <span>{new Date(r.created_at).toLocaleDateString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
