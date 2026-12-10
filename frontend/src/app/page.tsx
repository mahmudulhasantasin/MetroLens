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
  stage: number;
}

const SAMPLE_CASES: SampleCase[] = [
  {
    id: "banani",
    areaEn: "Banani Rd 11, Dhaka",
    areaBn: "বনানী রোড ১১, ঢাকা",
    coords: "23.7937, 90.4066",
    issueType: "pothole",
    jurisdiction: "dncc",
    statusEn: "Verified · Public map",
    statusBn: "যাচাইকৃত · পাবলিক ম্যাপ",
    stage: 2,
  },
  {
    id: "gulistan",
    areaEn: "Gulistan Zero Point, Dhaka",
    areaBn: "গুলিস্তান জিরো পয়েন্ট, ঢাকা",
    coords: "23.7245, 90.4110",
    issueType: "waterlogging",
    jurisdiction: "dscc",
    statusEn: "In progress · Public map",
    statusBn: "চলমান · পাবলিক ম্যাপ",
    stage: 3,
  },
  {
    id: "uttara",
    areaEn: "Uttara Sector 7, Dhaka",
    areaBn: "উত্তরা সেক্টর ৭, ঢাকা",
    coords: "23.8759, 90.3795",
    issueType: "broken_streetlight",
    jurisdiction: "dncc",
    statusEn: "Under review · Not public",
    statusBn: "পর্যালোচনাধীন · প্রকাশ্য নয়",
    stage: 1,
  },
];

const STAGES = ["Reported", "Verified", "In progress", "Resolved"];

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
    <div className="space-y-16 pb-4">
      {/* ── The record, first ───────────────────────────────── */}
      <section className="grid items-start gap-10 pt-2 lg:grid-cols-12 lg:gap-12">
        <div className="flex flex-col lg:col-span-7">
          <h1 className="display max-w-[17ch] text-[clamp(2.35rem,5.6vw,4rem)] text-[var(--ink)]">
            {t.landing.tagline}
          </h1>
          <p className="prose-measure mt-5 text-[15px] leading-relaxed text-[var(--ink-3)] sm:text-base">
            {t.landing.subtitle}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <Link
              id="hero-primary-action"
              href="/report/new"
              className={buttonClasses("primary", "lg")}
            >
              {t.landing.reportCta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/map" className={buttonClasses("outline", "lg")}>
              <MapPin className="h-4 w-4 text-[var(--press)]" aria-hidden="true" />
              {t.landing.mapCta}
            </Link>
          </div>

          <ul className="mt-8 grid gap-x-6 gap-y-2 border-t border-[var(--rule)] pt-4 sm:grid-cols-3">
            {t.landing.trustItems.map((item) => (
              <li key={item} className="flex items-start gap-2 text-[12px] leading-snug text-[var(--ink-2)]">
                <CheckCircle2 className="mt-px h-3.5 w-3.5 shrink-0 text-[var(--verified)]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Sample record sheet */}
        <aside className="lg:col-span-5" aria-label={t.landing.previewLabel}>
          <div className="border border-[var(--rule-ink)] bg-[var(--sheet)] shadow-[0_16px_38px_-30px_rgba(10,10,8,0.55)]">
            <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-4 py-2.5">
              <span className="dateline text-[var(--ink)]">{t.landing.previewLabel}</span>
              <span className="stamp text-[var(--press)]">Sample</span>
            </div>

            <div className="flex flex-wrap gap-1 border-b border-[var(--rule)] px-4 py-2.5" role="tablist">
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
                      "rounded-[1px] border px-2 py-1 text-[12px] font-semibold transition-colors",
                      selected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                        : "border-transparent text-[var(--ink-3)] hover:border-[var(--rule-2)] hover:text-[var(--ink)]"
                    )}
                  >
                    {t.categories[sample.issueType]}
                  </button>
                );
              })}
            </div>

            <div className="px-4 pt-4">
              <p className="font-mono text-[12px] tracking-[0.08em] text-[var(--ink-3)] tabular-nums">
                {activeSample.coords}
              </p>
              <p className="title-sm mt-1 text-[19px] text-[var(--ink)]">
                {locale === "bn" ? activeSample.areaBn : activeSample.areaEn}
              </p>

              <div className="mt-4" aria-hidden="true">
                <div className="flex items-center gap-1">
                  {STAGES.map((stage, i) => (
                    <React.Fragment key={stage}>
                      <span
                        className={cn(
                          "h-2.5 w-2.5 shrink-0 border",
                          i < activeSample.stage - 1
                            ? "border-[var(--ink)] bg-[var(--ink)]"
                            : i === activeSample.stage - 1
                              ? "border-[var(--press)] bg-[var(--press)]"
                              : "border-[var(--rule-2)] bg-transparent"
                        )}
                      />
                      {i < STAGES.length - 1 && (
                        <span
                          className={cn(
                            "h-px flex-1",
                            i < activeSample.stage - 1 ? "bg-[var(--ink)]" : "bg-[var(--rule)]"
                          )}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <div className="mt-2 flex justify-between">
                  {STAGES.map((stage, i) => (
                    <span
                      key={stage}
                      className={cn(
                        "text-[12px] font-semibold tracking-[0.04em] uppercase",
                        i === activeSample.stage - 1
                          ? "text-[var(--press)]"
                          : i < activeSample.stage - 1
                            ? "text-[var(--ink-2)]"
                            : "text-[var(--ink-3)]"
                      )}
                    >
                      {stage}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <dl className="mt-4 divide-y divide-[var(--rule)] border-t border-[var(--rule)] px-4 text-[12px]">
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="text-[var(--ink-3)]">{t.landing.previewJurisdictionLabel}</dt>
                <dd className="text-right font-semibold text-[var(--ink)]">
                  {locale === "bn" ? activeJurisdiction.bn : activeJurisdiction.en}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="text-[var(--ink-3)]">{t.landing.previewDepartmentLabel}</dt>
                <dd className="text-right font-semibold text-[var(--ink)]">
                  {locale === "bn" ? activeDepartment.bn : activeDepartment.en}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-2.5">
                <dt className="text-[var(--ink-3)]">{t.landing.previewStatusLabel}</dt>
                <dd className="text-right">
                  <Badge tone={activeSample.stage >= 2 ? "teal" : "amber"}>
                    {locale === "bn" ? activeSample.statusBn : activeSample.statusEn}
                  </Badge>
                </dd>
              </div>
            </dl>

            <p className="flex items-start gap-2 border-t border-[var(--rule)] px-4 py-3 text-[12px] leading-relaxed text-[var(--ink-3)]">
              <ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-[var(--press)]" aria-hidden="true" />
              <span>{t.landing.previewRuleNote}</span>
            </p>
          </div>
        </aside>
      </section>

      {/* ── Front-page photograph ───────────────────────────── */}
      <figure className="border border-[var(--rule-ink)] bg-[var(--sheet)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/dhaka-metro-rail.jpg"
          alt="Dhaka Metro Rail train arriving at Agargaon station platform, MRT Line 6"
          width={1600}
          height={1067}
          loading="lazy"
          decoding="async"
          className="block h-[300px] w-full object-cover grayscale sm:h-[380px] lg:h-[420px]"
          style={{ objectPosition: "50% 62%" }}
        />
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-[var(--rule)] px-3 py-2.5 sm:px-4">
          <span className="dateline text-[var(--ink-3)]">
            {locale === "bn"
              ? "আর্কাইভ ছবি · ঢাকা মেট্রো রেল, এমআরটি লাইন-৬ — আগারগাঁও স্টেশন"
              : "Archive photograph · Dhaka Metro Rail, MRT Line 6 — Agargaon station"}
          </span>
          <span className="dateline text-[var(--ink-3)]">
            {locale === "bn"
              ? "ছবি: Wasiul Bahar · Wikimedia Commons · CC BY-SA 4.0"
              : "Photograph: Wasiul Bahar · Wikimedia Commons · CC BY-SA 4.0"}
          </span>
        </figcaption>
      </figure>

      {/* ── Live figures ────────────────────────────────────── */}
      {statsStatus === "loaded" && stats && (
        <section
          aria-label="Live platform report metrics"
          className="grid border-y-2 border-[var(--ink)] sm:grid-cols-3"
        >
          {[
            { label: t.landing.totalReports, value: stats.total_reports, note: t.landing.statsLive, tone: "ink" },
            {
              label: t.landing.verifiedHazards,
              value: stats.verified_reports,
              note: t.landing.statsVerifiedNote,
              tone: "press",
            },
            {
              label: t.landing.resolvedReports,
              value: stats.resolved_reports,
              note: t.landing.statsResolvedNote,
              tone: "verified",
            },
          ].map((item, i) => (
            <div
              key={item.label}
              className={cn(
                "px-0 py-6 sm:px-6",
                i > 0 && "border-t border-[var(--rule)] sm:border-t-0 sm:border-l"
              )}
            >
              <p className="dateline text-[var(--ink-3)]">{item.label}</p>
              <p
                className={cn(
                  "display mt-2 text-[clamp(2.1rem,4vw,2.9rem)] tabular-nums",
                  item.tone === "press" && "text-[var(--press)]",
                  item.tone === "verified" && "text-[var(--verified)]",
                  item.tone === "ink" && "text-[var(--ink)]"
                )}
              >
                {item.value.toLocaleString()}
              </p>
              <p className="mt-1 max-w-[34ch] text-[12px] leading-relaxed text-[var(--ink-3)]">
                {item.note}
              </p>
            </div>
          ))}
        </section>
      )}

      {/* ── How a report becomes a record ───────────────────── */}
      <section className="grid gap-8 border-t-2 border-[var(--ink)] pt-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <h2 className="display max-w-[16ch] text-[clamp(1.7rem,3.2vw,2.3rem)] text-[var(--ink)]">
            {t.landing.workflowTitle}
          </h2>
          <p className="mt-3 max-w-[44ch] text-[13px] leading-relaxed text-[var(--ink-3)]">
            {t.landing.workflowSubtitle}
          </p>
        </div>

        <ol className="grid border-t border-[var(--rule)] lg:col-span-8 sm:grid-cols-3 sm:border-t-0">
          {[
            { title: t.landing.step1Title, desc: t.landing.step1Desc },
            { title: t.landing.step2Title, desc: t.landing.step2Desc },
            { title: t.landing.step3Title, desc: t.landing.step3Desc },
          ].map((step, i) => (
            <li
              key={step.title}
              className={cn(
                "border-b border-[var(--rule)] py-5 sm:border-b-0 sm:py-0",
                i > 0 && "sm:border-l sm:pl-5",
                i < 2 && "sm:pr-5"
              )}
            >
              <span className="font-mono text-[12px] font-semibold tracking-[0.1em] text-[var(--press)]">
                {locale === "bn" ? "ধাপ" : "STEP"} {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="title-sm mt-2 text-[15px] text-[var(--ink)]">{step.title}</h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--ink-3)]">{step.desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Category directory ──────────────────────────────── */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[var(--rule)] pt-8">
          <div>
            <h2 className="display max-w-[22ch] text-[clamp(1.7rem,3.2vw,2.3rem)] text-[var(--ink)]">
              {t.landing.directoryTitle}
            </h2>
            <p className="mt-2 max-w-[62ch] text-[13px] leading-relaxed text-[var(--ink-3)]">
              {t.landing.directorySubtitle}
            </p>
          </div>
          <Link href="/report/new" className={buttonClasses("secondary", "md")}>
            {t.landing.directoryCta}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="border border-[var(--rule)]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--ink)]">
                <th className="px-4 py-2.5 text-[12px] font-bold tracking-[0.1em] text-[var(--ink-3)] uppercase">
                  {t.landing.directoryCategoryCol}
                </th>
                <th className="hidden px-4 py-2.5 text-[12px] font-bold tracking-[0.1em] text-[var(--ink-3)] uppercase sm:table-cell">
                  Detail
                </th>
                <th className="px-4 py-2.5 text-right text-[12px] font-bold tracking-[0.1em] text-[var(--ink-3)] uppercase">
                  {t.landing.directoryDepartmentCol}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rule)]">
              {ISSUE_CATEGORIES.map((cat) => {
                const dept = DEPARTMENT_LABELS[cat.value];
                return (
                  <tr key={cat.value} className="group transition-colors hover:bg-[var(--sheet)]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0"
                          style={{ backgroundColor: cat.markerColor }}
                          aria-hidden="true"
                        />
                        <span className="text-[13px] font-semibold text-[var(--ink)]">
                          {t.categories[cat.value]}
                        </span>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-[12px] leading-relaxed text-[var(--ink-3)] sm:table-cell">
                      {t.categoryDescriptions[cat.value]}
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] font-semibold text-[var(--ink-2)]">
                      {locale === "bn" ? dept.bn : dept.en}
                      <span className="ml-1.5 hidden font-normal text-[var(--ink-3)] sm:inline">
                        · rule-based
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Disclosure footnote ─────────────────────────────── */}
      <section
        aria-label="AI-assisted screening note"
        className="grid gap-3 border-t border-[var(--rule)] pt-5 text-[12px] leading-relaxed text-[var(--ink-3)] sm:grid-cols-[auto_1fr]"
      >
        <Info className="h-4 w-4 text-[var(--press)]" aria-hidden="true" />
        <div className="space-y-1">
          <p>
            <strong className="font-semibold text-[var(--ink)]">{t.landing.aiNoticeTitle}.</strong>{" "}
            {t.landing.aiNoticeBody}
          </p>
          <p className="text-[var(--ink-3)]">{t.landing.googleDisclosure}</p>
        </div>
      </section>

      {/* ── Close ───────────────────────────────────────────── */}
      <section className="flex flex-col gap-6 bg-[var(--ink)] px-6 py-9 text-[var(--paper)] sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:bg-[var(--sheet-deep)] dark:text-[var(--ink)]">
        <div>
          <p className="display max-w-[22ch] text-[clamp(1.5rem,3vw,2rem)]">
            A broken road stays broken until someone records it.
          </p>
          <p className="mt-2 max-w-[52ch] text-[12px] leading-relaxed opacity-75">
            Two minutes, one photo, one pin. Moderators verify before anything becomes public.
          </p>
        </div>
        <Link
          href="/report/new"
          className={buttonClasses(
            "secondary",
            "lg",
            "shrink-0 border-[var(--paper)] bg-transparent text-[var(--paper)] hover:bg-[var(--paper)] hover:text-[var(--ink)] dark:border-[var(--rule-2)] dark:text-[var(--ink)] dark:hover:border-[var(--ink)] dark:hover:bg-[var(--ink)] dark:hover:text-[var(--paper)]"
          )}
        >
          {t.landing.reportCta}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
