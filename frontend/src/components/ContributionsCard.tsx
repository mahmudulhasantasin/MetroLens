"use client";

import React, { useEffect, useState } from "react";
import { Award, BadgeCheck, Target } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { apiClient } from "@/lib/api-client";
import type { ContributionSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ContributionsCardProps {
  token: string;
  /** Bump this value after a submission so points refresh immediately. */
  refreshKey?: number;
}

export function ContributionsCard({ token, refreshKey = 0 }: ContributionsCardProps) {
  const { locale, t } = useLocale();
  const [data, setData] = useState<ContributionSummary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient
      .getMyContributions(token)
      .then((res) => {
        if (!active) return;
        setData(res);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token, refreshKey]);

  if (failed) return null;

  const label = (en: string, bn: string) => (locale === "bn" ? bn : en);

  if (!data) {
    return (
      <section
        aria-label={t.contributions.title}
        className="border border-[var(--rule)] bg-[var(--sheet)] px-4 py-5"
      >
        <div className="h-3 w-24 animate-pulse bg-[var(--sheet-deep)]" />
        <div className="mt-4 h-9 w-32 animate-pulse bg-[var(--sheet-deep)]" />
      </section>
    );
  }

  return (
    <section
      aria-labelledby="contributions-heading"
      className="border border-[var(--rule-ink)] bg-[var(--sheet)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] px-4 py-2.5">
        <h2
          id="contributions-heading"
          className="flex items-center gap-2 text-[13px] font-extrabold tracking-[0.08em] text-[var(--ink)] uppercase"
        >
          <Award className="h-3.5 w-3.5 text-[var(--press)]" aria-hidden="true" />
          {t.contributions.title}
        </h2>
        <span className="border border-[var(--press)] px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-[var(--press)] uppercase">
          {label(data.level.label_en, data.level.label_bn)}
        </span>
      </div>

      <div className="grid gap-px bg-[var(--rule)] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="bg-[var(--sheet)] px-4 py-4">
          <p className="dateline text-[var(--ink-3)]">{t.contributions.points}</p>
          <p className="display mt-1 flex items-baseline gap-1.5 text-[clamp(2.2rem,4vw,2.8rem)] text-[var(--press)] tabular-nums">
            {data.points.toLocaleString()}
            <span className="text-[11px] font-semibold tracking-[0.04em] text-[var(--ink-3)] uppercase">
              {t.contributions.pointsSuffix}
            </span>
          </p>
          <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--ink-3)]">
            {t.contributions.pointsNote}
          </p>

          <div className="mt-3">
            <div className="flex items-baseline justify-between gap-2 text-[10.5px] tracking-[0.05em] text-[var(--ink-3)] uppercase">
              <span>{t.contributions.progress}</span>
              <span className="font-mono tabular-nums">
                {data.next_level
                  ? `${data.points} / ${data.next_level.min_points}`
                  : t.contributions.maxLevel}
              </span>
            </div>
            <div
              className="mt-1.5 h-2 w-full bg-[var(--sheet-deep)]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={data.progress_pct}
              aria-label={t.contributions.progress}
            >
              <div className="h-full bg-[var(--press)]" style={{ width: `${data.progress_pct}%` }} />
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--ink-3)]">
              <Target className="h-3 w-3 text-[var(--press)]" aria-hidden="true" />
              {data.next_level
                ? `${t.contributions.nextLevel}: ${label(data.next_level.label_en, data.next_level.label_bn)} · ${data.points_to_next_level} ${t.contributions.pointsSuffix}`
                : t.contributions.maxLevel}
            </p>
          </div>
        </div>

        <div className="bg-[var(--sheet)] px-4 py-4">
          <p className="dateline text-[var(--ink-3)]">{t.contributions.breakdownTitle}</p>
          <dl className="mt-2 divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
            {data.breakdown.map((item) => (
              <div key={item.key} className="flex items-baseline justify-between gap-3 py-1.5">
                <dt className="text-[12px] text-[var(--ink-2)]">
                  {label(item.label_en, item.label_bn)}
                  <span className="ml-1.5 font-mono text-[10.5px] text-[var(--ink-3)] tabular-nums">
                    ×{item.count}
                  </span>
                </dt>
                <dd className="font-mono text-[12px] font-semibold text-[var(--ink)] tabular-nums">
                  +{item.points}
                </dd>
              </div>
            ))}
          </dl>

          <p className="dateline mt-3 text-[var(--ink-3)]">{t.contributions.badgesTitle}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {data.badges.map((badge) => (
              <li
                key={badge.code}
                title={label(badge.description_en, badge.description_bn)}
                className={cn(
                  "inline-flex items-center gap-1 border px-1.5 py-0.5 text-[10.5px] font-semibold",
                  badge.earned
                    ? "border-[var(--verified)] bg-[var(--verified-wash,#e4f0e8)] text-[var(--verified)]"
                    : "border-[var(--rule-2)] text-[var(--ink-3)] opacity-70"
                )}
              >
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                {label(badge.label_en, badge.label_bn)}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="border-t border-[var(--rule)] px-4 py-2 text-[10.5px] leading-relaxed text-[var(--ink-3)]">
        {label(data.disclaimer_en, data.disclaimer_bn)}
      </p>
    </section>
  );
}
