"use client";

import React from "react";
import { useLocale } from "@/components/LocaleProvider";

export function SkipLink() {
  const { t } = useLocale();
  return (
    <a href="#main" className="skip-link">
      {t.chrome.skipToContent}
    </a>
  );
}
