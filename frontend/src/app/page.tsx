"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Cpu, MapPin, ShieldCheck } from "lucide-react";
import { apiClient } from "@/lib/api-client";
import type { PublicStatsResponse } from "@/lib/types";

export default function LandingPage() {
  const [stats, setStats] = useState<PublicStatsResponse | null>(null);
  const [statsStatus, setStatsStatus] = useState<"loading" | "loaded" | "unavailable">("loading");

  useEffect(() => {
    let active = true;
    apiClient
      .getPublicStats()
      .then((res) => {
        if (!active) return;
        setStats(res);
        setStatsStatus("loaded");
      })
      .catch(() => {
        if (!active) return;
        setStatsStatus("unavailable");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-12 py-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            <Cpu className="h-3.5 w-3.5" />
            AI-Powered Urban Intelligence Platform
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            METROLENS
            <span className="mt-2 block text-2xl font-semibold text-teal-700 sm:text-3xl">
              See Your City. Improve Your City.
            </span>
          </h1>
          <p className="text-base leading-relaxed text-slate-600 sm:text-lg">
            MetroLens helps citizens photograph road potholes, waterlogging, and roadside garbage, screen pothole imagery using server-side ONNX Runtime detection, pin exact GPS or map locations, and publish admin-verified hazards to an open public map.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/report/new"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Report a Road Hazard
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/map"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <MapPin className="h-4 w-4 text-teal-700" />
              View Verified Public Map
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Submitted Reports</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">
            {statsStatus === "loading" ? "..." : stats ? stats.total_reports : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {statsStatus === "unavailable"
              ? "Live database stats unavailable while backend is offline/waking."
              : "Live count from PostgreSQL records."}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Verified Hazards</p>
          <p className="mt-2 text-3xl font-bold text-teal-700">
            {statsStatus === "loading" ? "..." : stats ? stats.verified_reports : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">Admin-verified reports visible on the public map.</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Resolved Reports</p>
          <p className="mt-2 text-3xl font-bold text-emerald-700">
            {statsStatus === "loading" ? "..." : stats ? stats.resolved_reports : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">Marked resolved by platform administrators.</p>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <Cpu className="h-6 w-6 text-teal-700" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">1. Upload & AI Screen</h2>
          <p className="mt-2 text-sm text-slate-600">
            Upload a road photo. FastAPI validates the image in memory and runs YOLOv8s ONNX pothole detection on CPU, returning bounding boxes and confidence scores.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <CheckCircle2 className="h-6 w-6 text-teal-700" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">2. Confirm & Locate</h2>
          <p className="mt-2 text-sm text-slate-600">
            You confirm or reject the AI detection, capture GPS or pick an OpenStreetMap pin, and review the heuristic bounding-box severity estimate before submitting.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <ShieldCheck className="h-6 w-6 text-teal-700" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">3. Admin Verify & Publish</h2>
          <p className="mt-2 text-sm text-slate-600">
            Administrators inspect private evidence and approve valid hazards. Only verified and resolved reports appear publicly—never private user data or raw photos.
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">AI Detection Scope & Transparency</p>
            <p className="mt-1 text-amber-900">
              AI screening detects potholes only and may miss hazards in low light, heavy rain, or glare. Garbage, waterlogging, and other issues are submitted manually without AI claims. Bounding-box severity estimates are transparent heuristics—not engineering assessments—and MetroLens does not claim automated government dispatch.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
