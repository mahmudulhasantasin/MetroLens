"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="mx-auto my-14 max-w-md">
      <CardContent className="flex flex-col items-center py-10 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[var(--fg)]">Something went wrong</h1>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          {error.message || "An unexpected client error occurred while rendering this view."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={reset} size="md">
            Try Again
          </Button>
          <Link href="/" className={buttonClasses("outline", "md")}>
            Return Home
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
