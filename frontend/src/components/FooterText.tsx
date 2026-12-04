"use client";

import React from "react";
import { useLocale } from "@/components/LocaleProvider";

export function FooterText() {
  const { t } = useLocale();
  return (
    <footer className="mt-12 border-t border-[var(--border)] bg-[var(--surface)] py-6 text-center text-xs text-[var(--fg-muted)]">
      <div className="mx-auto max-w-7xl px-4">{t.footer}</div>
    </footer>
  );
}
