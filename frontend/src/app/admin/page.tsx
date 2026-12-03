"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { apiClient } from "@/lib/api-client";
import type { AdminAnalyticsResponse } from "@/lib/types";

export default function AdminDashboardPage() {
  const { token, profile, loading: authLoading } = useAuth();
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !token || profile?.role !== "admin") return;
    let active = true;
    apiClient
      .getAdminAnalytics(token)
      .then((res) => {
        if (!active) return;
        setAnalytics(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load admin analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, token, profile]);

  if (!authLoading && (!token || profile?.role !== "admin")) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Administrator Access Required</h1>
        <p className="mt-2 text-sm text-slate-600">Only verified admin accounts can inspect analytics and moderate reports.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Overview & Live Analytics</h1>
          <p className="text-sm text-slate-600">Aggregated directly from PostgreSQL reports and AI detection logs.</p>
        </div>
        <Link
          href="/admin/reports"
          className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Open Moderation Queue
        </Link>
      </div>

      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}

      {loading ? (
        <p className="text-sm text-slate-500">Loading analytics...</p>
      ) : analytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Object.entries(analytics.reports_by_status).map(([st, count]) => (
              <div key={st} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">{st.replace("_", " ")}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{count}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">Reports by Issue Type</h2>
              <div className="mt-3 space-y-2 text-sm">
                {Object.entries(analytics.reports_by_issue_type).map(([t, count]) => (
                  <div key={t} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                    <span className="capitalize text-slate-700">{t}</span>
                    <span className="font-semibold text-slate-900">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">ONNX AI Inference Telemetry</h2>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-700">Total ONNX inferences</span>
                  <span className="font-semibold">{analytics.ai_metrics.total_inferences}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-700">Avg CPU inference latency</span>
                  <span className="font-semibold">
                    {analytics.ai_metrics.avg_inference_time_ms !== null
                      ? `${analytics.ai_metrics.avg_inference_time_ms} ms`
                      : "N/A"}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-1.5">
                  <span className="text-slate-700">AI-detected reports</span>
                  <span className="font-semibold">{analytics.ai_metrics.ai_detected_reports}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">User-confirmed AI reports</span>
                  <span className="font-semibold">{analytics.ai_metrics.user_confirmed_ai_reports}</span>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
