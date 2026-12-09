"use client";

import React from "react";
import Link from "next/link";
import { useLocale } from "@/components/LocaleProvider";

export function FooterText() {
  const { t } = useLocale();
  return (
    <footer className="mt-14 border-t-2 border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)] dark:border-[var(--rule-2)] dark:bg-[var(--sheet)] dark:text-[var(--ink)]">
      <div className="mx-auto grid max-w-[1240px] gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="sm:col-span-2">
          <p className="text-[15px] font-extrabold tracking-[0.1em] uppercase">MetroLens</p>
          <p className="mt-2 max-w-[36ch] text-[12px] leading-relaxed opacity-70">
            A moderated public record of Dhaka&rsquo;s road and civic hazards. Verified entries only;
            private evidence and reporter identities stay private.
          </p>
        </div>

        <div>
          <p className="dateline opacity-55">The record</p>
          <ul className="mt-3 space-y-2 text-[12px]">
            <li>
              <Link href="/map" className="opacity-80 underline-offset-4 hover:underline hover:opacity-100">
                {t.nav.publicMap}
              </Link>
            </li>
            <li>
              <Link href="/report/new" className="opacity-80 underline-offset-4 hover:underline hover:opacity-100">
                {t.nav.reportHazard}
              </Link>
            </li>
            <li>
              <Link href="/register" className="opacity-80 underline-offset-4 hover:underline hover:opacity-100">
                {t.nav.register}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="dateline opacity-55">Disclosures</p>
          <ul className="mt-3 space-y-2 text-[12px] leading-relaxed opacity-75">
            <li>Department assignments are rule-based proposals, not government dispatch.</li>
            <li>Bounding-box severity is a heuristic estimate, never an AI prediction.</li>
            <li>Photos submitted for screening may be processed by the Google Gemini API.</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-1 px-4 py-3 text-[12px] leading-relaxed opacity-60 sm:px-6 lg:px-8">
          {t.footer}
        </div>
      </div>
    </footer>
  );
}
