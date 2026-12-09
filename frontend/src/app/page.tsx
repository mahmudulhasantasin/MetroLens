"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Info, MapPin, ShieldCheck } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { DEPARTMENT_LABELS, ISSUE_CATEGORIES, JURISDICTION_LABELS } from "@/lib/constants";
import type { IssueType, JurisdictionCode, PublicStatsResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SampleCase {
  id: string;
  areaEn: string;
  areaBn: string;
  coords: string;
  issueType: IssueType;
  jurisdiction: JurisdictionCode;
  statusEn: string;
  statusBn: string;
}

const SAMPLE_CASES: SampleCase[] = [
  {
    id: "banani",
    areaEn: "Banani Rd 11, Dhaka",
    areaBn: "বনানী রোড ১১, ঢাকা",
    coords: "23.7937, 90.4066",
    issueType: "pothole",
    jurisdiction: "dncc",
    statusEn: "Verified · Public Map",
    statusBn: "যাচাইকৃত · পাবলিক ম্যাপ",
  },
  {
    id: "gulistan",
    areaEn: "Gulistan Zero Point, Dhaka",
    areaBn: "গুলিস্তান জিরো পয়েন্ট, ঢাকা",
    coords: "23.7245, 90.4110",
    issueType: "waterlogging",
    jurisdiction: "dscc",
    statusEn: "Verified · Public Map",
    statusBn: "যাচাইকৃত · পাবলিক ম্যাপ",
  },
  {
    id: "uttara",
    areaEn: "Uttara Sector 7, Dhaka",
    areaBn: "উত্তরা সেক্টর ৭, ঢাকা",
    coords: "23.8759, 90.3795",
    issueType: "broken_streetlight",
    jurisdiction: "dncc",
    statusEn: "Under Review",
    statusBn: "পর্যালোচনাধীন",
  },
];

export default function LandingPage() {
  const { t, locale } = useLocale();
  const [stats, setStats] = useState<PublicStatsResponse | null>(null);
  const [statsStatus, setStatsStatus] = useState<"loading" | "loaded" | "unavailable">("loading");
  const [activeSampleId, setActiveSampleId] = useState<string>("banani");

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

  const activeSample = SAMPLE_CASES.find((s) => s.id === activeSampleId) ?? SAMPLE_CASES[0];
  const activeJurisdiction = JURISDICTION_LABELS[activeSample.jurisdiction];
  const activeDepartment = DEPARTMENT_LABELS[activeSample.issueType];

  return (
    <div className="space-y-16 py-4 sm:py-8">
      {/* Asymmetric Editorial Hero */}
      <section className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="space-y-6 lg:col-span-7">
          <h1 className="text-balance text-3xl font-bold tracking-[-0.025em] text-[var(--fg)] sm:text-5xl sm:leading-[1.12]">
            {t.landing.tagline}
          </h1>
          <p className="max-w-[65ch] text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
            {t.landing.subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link href="/report/new" className={buttonClasses("primary", "lg")}>
              {t.landing.reportCta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/map" className={buttonClasses("outline", "lg")}>
              <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              {t.landing.mapCta}
            </Link>
          </div>

          <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-[var(--border)] pt-5 text-xs font-medium text-[var(--fg-muted)] sm:text-sm">
            {t.landing.trustItems.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Interactive Dhaka Routing Preview */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <span className="text-xs font-semibold text-[var(--fg)]">{t.landing.previewLabel}</span>
            <Badge tone={activeSample.jurisdiction === "dncc" ? "teal" : "info"}>
              {activeSample.jurisdiction.toUpperCase()}
            </Badge>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label={t.landing.previewLabel}>
            {SAMPLE_CASES.map((sample) => {
              const selected = sample.id === activeSample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveSampleId(sample.id)}
                  className={cn(
                    "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]",
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                      : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)]"
                  )}
                >
                  {t.categories[sample.issueType]}
                </button>
              );
            })}
          </div>

          <dl className="mt-4 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 text-sm">
            <div className="flex items-start justify-between gap-4 py-3">
              <dt className="text-xs font-medium text-[var(--fg-muted)]">
                {t.landing.previewLocationLabel}
              </dt>
              <dd className="text-right">
                <p className="font-medium text-[var(--fg)]">
                  {locale === "bn" ? activeSample.areaBn : activeSample.areaEn}
                </p>
                <p className="font-mono-data text-xs text-[var(--fg-muted)]">{activeSample.coords}</p>
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium text-[var(--fg-muted)]">
                {t.landing.previewJurisdictionLabel}
              </dt>
              <dd className="text-right font-semibold text-[var(--fg)]">
                {locale === "bn" ? activeJurisdiction.bn : activeJurisdiction.en}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium text-[var(--fg-muted)]">
                {t.landing.previewDepartmentLabel}
              </dt>
              <dd className="text-right font-semibold text-[var(--accent)]">
                {locale === "bn" ? activeDepartment.bn : activeDepartment.en}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium text-[var(--fg-muted)]">
                {t.landing.previewStatusLabel}
              </dt>
              <dd className="text-right font-medium text-[var(--fg)]">
                {locale === "bn" ? activeSample.statusBn : activeSample.statusEn}
              </dd>
            </div>
          </dl>

          <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span>{t.landing.previewRuleNote}</span>
          </p>
        </div>
      </section>

      {/* Live Verified Metrics Band — hidden completely when backend is unreachable */}
      {statsStatus === "loaded" && stats && (
        <section
          aria-label="Live platform report metrics"
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
        >
          <div className="grid divide-y divide-[var(--border)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                {t.landing.totalReports}
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--fg)]">
                {stats.total_reports}
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.landing.statsLive}</p>
            </div>
            <div className="p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                {t.landing.verifiedHazards}
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--accent)]">
                {stats.verified_reports}
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.landing.statsVerifiedNote}</p>
            </div>
            <div className="p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                {t.landing.resolvedReports}
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {stats.resolved_reports}
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.landing.statsResolvedNote}</p>
            </div>
          </div>
        </section>
      )}

      {/* Editorial Workflow Section */}
      <section className="grid gap-8 border-t border-[var(--border)] pt-12 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-balance text-2xl font-bold tracking-[-0.02em] text-[var(--fg)] sm:text-3xl">
            {t.landing.workflowTitle}
          </h2>
          <p className="max-w-[50ch] text-sm leading-relaxed text-[var(--fg-muted)] sm:text-base">
            {t.landing.workflowSubtitle}
          </p>
        </div>

        <ol className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface)] lg:col-span-7">
          <li className="p-6">
            <h3 className="text-base font-semibold text-[var(--fg)]">{t.landing.step1Title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t.landing.step1Desc}
            </p>
          </li>
          <li className="p-6">
            <h3 className="text-base font-semibold text-[var(--fg)]">{t.landing.step2Title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t.landing.step2Desc}
            </p>
          </li>
          <li className="p-6">
            <h3 className="text-base font-semibold text-[var(--fg)]">{t.landing.step3Title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">
              {t.landing.step3Desc}
            </p>
          </li>
        </ol>
      </section>

      {/* Supported Civic Issues & Proposed Departments Directory */}
      <section className="space-y-5 border-t border-[var(--border)] pt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="text-balance text-2xl font-bold tracking-[-0.02em] text-[var(--fg)] sm:text-3xl">
              {t.landing.directoryTitle}
            </h2>
            <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--fg-muted)]">
              {t.landing.directorySubtitle}
            </p>
          </div>
          <Link href="/report/new" className={buttonClasses("outline", "md")}>
            {t.landing.directoryCta}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="grid grid-cols-12 border-b border-[var(--border)] bg-[var(--surface-subtle)] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
            <span className="col-span-6 sm:col-span-7">{t.landing.directoryCategoryCol}</span>
            <span className="col-span-6 text-right sm:col-span-5">
              {t.landing.directoryDepartmentCol}
            </span>
          </div>
          <ul className="divide-y divide-[var(--border)]">
            {ISSUE_CATEGORIES.map((cat) => {
              const dept = DEPARTMENT_LABELS[cat.value];
              return (
                <li
                  key={cat.value}
                  className="grid grid-cols-12 items-center gap-3 px-5 py-3.5 text-sm"
                >
                  <div className="col-span-6 flex items-center gap-3 sm:col-span-7">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.markerColor }}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-medium text-[var(--fg)]">{t.categories[cat.value]}</p>
                      <p className="hidden text-xs text-[var(--fg-muted)] sm:block">
                        {t.categoryDescriptions[cat.value]}
                      </p>
                    </div>
                  </div>
                  <div className="col-span-6 text-right font-medium text-[var(--accent)] sm:col-span-5">
                    {locale === "bn" ? dept.bn : dept.en}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* AI-assisted & Data Disclosure Note */}
      <section
        aria-label="AI-assisted screening note"
        className="rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3 text-xs text-[var(--fg-muted)]"
      >
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <div className="space-y-1">
            <p>
              <strong className="font-semibold text-[var(--fg)]">{t.landing.aiNoticeTitle}:</strong>{" "}
              {t.landing.aiNoticeBody}
            </p>
            <p className="opacity-85">{t.landing.googleDisclosure}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
