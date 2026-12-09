"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-12 w-full max-w-[480px] border border-[var(--rule-ink)] bg-[var(--sheet)]">
      <div className="flex items-center justify-between border-b-2 border-[var(--ink)] px-5 py-2">
        <span className="dateline text-[var(--ink-3)]">Fault report</span>
        <span className="dateline text-[var(--press)]">Interrupted</span>
      </div>
      <div className="px-6 py-8">
        <span className="flex h-9 w-9 items-center justify-center border border-[var(--press)] text-[var(--press)]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <h1 className="display mt-4 text-[26px] text-[var(--ink)]">Something went wrong</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-3)]">
          {error.message || "An unexpected client error occurred while rendering this view."}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={reset} size="md">
            Try Again
          </Button>
          <Link href="/" className={buttonClasses("outline", "md")}>
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
