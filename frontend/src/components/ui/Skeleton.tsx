import React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-pulse rounded-[1px] bg-[var(--sheet-deep)]", className)}
      {...props}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="border border-[var(--rule)] bg-[var(--sheet)] p-4">
      <Skeleton className="h-2.5 w-24" />
      <Skeleton className="mt-3 h-7 w-14" />
      <Skeleton className="mt-2 h-2.5 w-32" />
    </div>
  );
}

export function ReportCardSkeleton() {
  return (
    <div className="border border-[var(--rule)] bg-[var(--sheet)] p-4">
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="mt-3 flex gap-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-4 w-20" />
      </div>
      <Skeleton className="mt-3 h-3.5 w-full" />
      <Skeleton className="mt-2 h-3.5 w-2/3" />
      <div className="mt-4 flex justify-between border-t border-[var(--rule)] pt-2.5">
        <Skeleton className="h-2.5 w-24" />
        <Skeleton className="h-2.5 w-16" />
      </div>
    </div>
  );
}
