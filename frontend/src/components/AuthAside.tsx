"use client";

import React from "react";
import { useLocale } from "@/components/LocaleProvider";
import { cn } from "@/lib/utils";

/**
 * The page-side field note that sits beside the access sheet: what the record is
 * and how a citizen photograph becomes a verified public entry.
 */
export function AuthAside({ className }: { className?: string }) {
  const { t } = useLocale();

  const steps = [
    { title: t.landing.step1Title, desc: t.landing.step1Desc },
    { title: t.landing.step2Title, desc: t.landing.step2Desc },
    { title: t.landing.step3Title, desc: t.landing.step3Desc },
  ];

  return (
    <aside
      aria-label={t.landing.workflowTitle}
      className={cn("border-t-2 border-[var(--ink)] pt-4", className)}
    >
      <h2 className="title-sm max-w-[22ch] text-[clamp(1.35rem,2vw,1.6rem)] text-[var(--ink)]">
        {t.landing.workflowTitle}
      </h2>
      <p className="mt-2 max-w-[44ch] text-[12.5px] leading-relaxed text-[var(--ink-3)]">
        {t.landing.workflowSubtitle}
      </p>

      <ol className="mt-6 border-t border-[var(--rule)]">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3 border-b border-[var(--rule)] py-3">
            <span className="mt-0.5 font-mono text-[12px] font-semibold text-[var(--press)] tabular-nums">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <p className="text-[12.5px] font-semibold text-[var(--ink)]">{step.title}</p>
              <p className="mt-0.5 max-w-[42ch] text-[12px] leading-relaxed text-[var(--ink-3)]">
                {step.desc}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-[var(--ink-3)]">
        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[var(--verified)]" aria-hidden="true" />
        {t.landing.statsVerifiedNote}
      </p>
    </aside>
  );
}
