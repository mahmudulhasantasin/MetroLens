import React from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start border border-dashed border-[var(--rule-2)] bg-[var(--sheet)] px-6 py-10",
        className
      )}
    >
      <div className="flex items-center gap-2.5 text-[var(--ink-3)]">
        {icon && <span className="[&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
        <span className="dateline">No entries</span>
      </div>
      <h3 className="title-sm mt-3 text-[17px] text-[var(--ink)]">{title}</h3>
      <p className="mt-1.5 max-w-[52ch] text-[13px] leading-relaxed text-[var(--ink-3)]">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
