"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Cpu, MapPin, ShieldCheck } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StatCardSkeleton } from "@/components/ui/Skeleton";
import { apiClient } from "@/lib/api-client";
import type { PublicStatsResponse } from "@/lib/types";

export default function LandingPage() {
  const { t } = useLocale();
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
    <div className="space-y-10 py-4">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-10">
        <div className="max-w-3xl space-y-5">
          <h1 className="text-3xl font-bold tracking-tight text-[var(--fg)] sm:text-5xl">
            METROLENS
            <span className="mt-2 block text-xl font-semibold text-[var(--accent)] sm:text-3xl">
              {t.landing.tagline}
            </span>
          </h1>
          <p className="max-w-[68ch] text-base leading-relaxed text-[var(--fg-muted)] sm:text-lg">
            {t.landing.subtitle}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/report/new" className={buttonClasses("primary", "lg")}>
              {t.landing.reportCta}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/map" className={buttonClasses("outline", "lg")}>
              <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              {t.landing.mapCta}
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="Live platform report metrics">
        {statsStatus === "loading" ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  {t.landing.totalReports}
                </p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--fg)]">
                  {stats ? stats.total_reports : "—"}
                </p>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">
                  {statsStatus === "unavailable" ? t.landing.statsOffline : t.landing.statsLive}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  {t.landing.verifiedHazards}
                </p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-[var(--accent)]">
                  {stats ? stats.verified_reports : "—"}
                </p>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.landing.statsVerifiedNote}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  {t.landing.resolvedReports}
                </p>
                <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {stats ? stats.resolved_reports : "—"}
                </p>
                <p className="mt-1 text-xs text-[var(--fg-muted)]">{t.landing.statsResolvedNote}</p>
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      <section aria-label="Civic reporting pipeline">
        <div className="grid divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface)] md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-6">
            <Cpu className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-[var(--fg)]">{t.landing.step1Title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">{t.landing.step1Desc}</p>
          </div>
          <div className="p-6">
            <CheckCircle2 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-[var(--fg)]">{t.landing.step2Title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">{t.landing.step2Desc}</p>
          </div>
          <div className="p-6">
            <ShieldCheck className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-[var(--fg)]">{t.landing.step3Title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-muted)]">{t.landing.step3Desc}</p>
          </div>
        </div>
      </section>

      <section
        aria-label="AI detection scope and limitations"
        className="rounded-xl border border-amber-300/80 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
          <div>
            <p className="font-semibold">{t.landing.aiNoticeTitle}</p>
            <p className="mt-1 leading-relaxed opacity-90">{t.landing.aiNoticeBody}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
