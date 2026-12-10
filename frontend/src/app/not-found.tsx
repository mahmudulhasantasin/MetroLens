"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { useLocale } from "@/components/LocaleProvider";
import { buttonClasses } from "@/components/ui/Button";

export default function NotFound() {
  const { locale, t } = useLocale();
  const bn = locale === "bn";
  return (
    <div className="mx-auto my-12 w-full max-w-[480px] border border-[var(--rule-ink)] bg-[var(--sheet)]">
      <div className="flex items-center justify-between border-b-2 border-[var(--ink)] px-5 py-2">
        <span className="dateline text-[var(--ink-3)]">{bn ? "রেকর্ড খোঁজা" : "Record lookup"}</span>
        <span className="dateline text-[var(--press)]">404</span>
      </div>
      <div className="px-6 py-8">
        <span className="flex h-9 w-9 items-center justify-center border border-[var(--rule-2)] text-[var(--press)]">
          <MapPin className="h-4 w-4" aria-hidden="true" />
        </span>
        <h1 className="display mt-4 text-[26px] text-[var(--ink)]">
          {bn ? "পেজ পাওয়া যায়নি" : "Page not found"}
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-3)]">
          {bn
            ? "আপনার অনুরোধ করা রুটটি নেই বা সরিয়ে ফেলা হয়েছে।"
            : "The route you requested does not exist or may have moved."}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/" className={buttonClasses("primary", "md")}>
            {bn ? "হোমে ফিরুন" : "Return Home"}
          </Link>
          <Link href="/map" className={buttonClasses("outline", "md")}>
            {t.nav.publicMap}
          </Link>
        </div>
      </div>
    </div>
  );
}
