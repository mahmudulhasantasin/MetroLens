"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { apiClient } from "@/lib/api-client";
import type { PublicReportItem } from "@/lib/types";

const PublicHazardMap = dynamic(
  () => import("@/components/LeafletMap").then((m) => m.PublicHazardMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[520px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500">
        Loading OpenStreetMap...
      </div>
    ),
  }
);

export default function PublicMapPage() {
  const [reports, setReports] = useState<PublicReportItem[]>([]);
  const [issueType, setIssueType] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .getPublicReports({
        issue_type: issueType || undefined,
        status: statusFilter || undefined,
        page_size: 100,
      })
      .then((res) => {
        if (!active) return;
        setReports(res.items);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load public hazards.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [issueType, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Public Verified Hazard Map</h1>
          <p className="text-sm text-slate-600">
            Displays admin-verified and resolved reports only. No reporter PII or private photos are exposed.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            aria-label="Filter by issue type"
          >
            <option value="">All Issue Types</option>
            <option value="pothole">Pothole</option>
            <option value="garbage">Garbage</option>
            <option value="waterlogging">Waterlogging</option>
            <option value="other">Other</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            aria-label="Filter by status"
          >
            <option value="">Verified & Resolved</option>
            <option value="verified">Verified Only</option>
            <option value="resolved">Resolved Only</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <PublicHazardMap reports={reports} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>
          {loading ? "Loading markers..." : `Showing ${reports.length} approved public hazard(s).`}
        </span>
        <span>Red = High severity verified &middot; Teal = Verified &middot; Emerald = Resolved</span>
      </div>
    </div>
  );
}
