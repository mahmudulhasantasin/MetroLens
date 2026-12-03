"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { IssueTypeBadge, SeverityBadge, StatusBadge } from "@/components/StatusBadges";
import { apiClient } from "@/lib/api-client";
import type { MyReportsResponse } from "@/lib/types";

export default function CitizenDashboardPage() {
  const { token, profile, loading: authLoading } = useAuth();
  const [data, setData] = useState<MyReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !token) return;
    let active = true;
    apiClient
      .getMyReports(token, { page: 1 })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load dashboard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, authLoading]);

  if (!authLoading && !token) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Sign in required</h1>
        <p className="mt-2 text-sm text-slate-600">Please sign in to view your citizen dashboard.</p>
        <Link href="/login" className="mt-4 inline-block rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="text-sm text-slate-600">Track your submitted hazard reports and submit new evidence.</p>
        </div>
        <Link
          href="/report/new"
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
        >
          <PlusCircle className="h-4 w-4" />
          New Hazard Report
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-500">Total Submitted</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{loading ? "..." : (summary?.total ?? 0)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-500">Pending Review</p>
          <p className="mt-2 text-3xl font-bold text-amber-700">{loading ? "..." : (summary?.pending ?? 0)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-slate-500">Resolved</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">{loading ? "..." : (summary?.resolved ?? 0)}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent Reports</h2>
          <Link href="/reports" className="text-sm font-medium text-teal-700 hover:underline">
            View all
          </Link>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Loading your reports...</p>
        ) : !data || data.items.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-600">You have not submitted any hazard reports yet.</p>
            <Link
              href="/report/new"
              className="mt-3 inline-block rounded-lg border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50"
            >
              Submit your first report
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {data.items.slice(0, 5).map((r) => (
              <Link
                key={r.id}
                href={`/reports/${r.id}`}
                className="flex flex-col gap-2 py-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <IssueTypeBadge issueType={r.issue_type} />
                    <StatusBadge status={r.status} />
                    <SeverityBadge severity={r.severity} source={r.severity_source} />
                  </div>
                  <p className="line-clamp-1 text-sm text-slate-700">{r.description}</p>
                </div>
                <span className="text-xs text-slate-500">{new Date(r.created_at).toLocaleString()}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
