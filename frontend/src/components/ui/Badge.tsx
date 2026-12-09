import React from "react";
import type { BadgeTone } from "@/lib/constants";
import { cn } from "@/lib/utils";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "border-[var(--rule-2)] bg-[var(--sheet)] text-[var(--ink-2)]",
  amber:
    "border-[var(--active)] bg-[var(--active-wash)] text-[var(--active)]",
  info:
    "border-[var(--review)] bg-[var(--review-wash)] text-[var(--review)]",
  teal:
    "border-[var(--verified)] bg-[var(--verified-wash)] text-[var(--verified)]",
  emerald:
    "border-[var(--verified)] bg-[var(--verified-wash)] text-[var(--verified)]",
  orange:
    "border-[var(--active)] bg-[var(--active-wash)] text-[var(--active)]",
  rose:
    "border-[var(--alert)] bg-[var(--alert-wash)] text-[var(--alert)]",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[var(--slate)]",
  amber: "bg-[var(--active)]",
  info: "bg-[var(--review)]",
  teal: "bg-[var(--verified)]",
  emerald: "bg-[var(--verified)]",
  orange: "bg-[var(--active)]",
  rose: "bg-[var(--alert)]",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

export function Badge({ tone = "neutral", dot = true, className, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[2px] border px-1.5 py-[3px] text-[12px] font-semibold leading-none whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
      {...props}
    >
      {dot && (
        <span className={cn("h-[5px] w-[5px] shrink-0 rounded-[1px]", DOT_CLASSES[tone])} aria-hidden="true" />
      )}
      {children}
    </span>
  );
}
