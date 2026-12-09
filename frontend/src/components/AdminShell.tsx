"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthGate } from "@/components/ui";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Command Overview", exact: true },
  { href: "/admin/reports", label: "Moderation Queue", exact: false },
  { href: "/map", label: "Public Map", exact: false },
];

export function AdminShell({
  children,
  nextPath = "/admin",
}: {
  children: React.ReactNode;
  nextPath?: string;
}) {
  const pathname = usePathname();

  return (
    <AuthGate
      requireAdmin
      nextPath={nextPath}
      description="Sign in with an authorized moderator account to access MetroLens operations."
    >
      <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
        <aside aria-label="Admin navigation" className="lg:w-52 lg:shrink-0">
          <div className="border-t-2 border-[var(--ink)] pt-2">
            <p className="dateline px-2 text-[var(--ink-3)]">Operations desk</p>
            <nav className="mt-2 flex gap-1 overflow-x-auto lg:flex-col lg:gap-0">
              {ADMIN_NAV.map((item, i) => {
                const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group inline-flex shrink-0 items-center gap-2.5 border-b border-[var(--rule)] px-2 py-2.5 transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--press)]",
                      active
                        ? "text-[var(--ink)]"
                        : "text-[var(--ink-3)] hover:text-[var(--ink)]"
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono text-[12px] tabular-nums",
                        active ? "text-[var(--press)]" : "text-[var(--rule-2)]"
                      )}
                      aria-hidden="true"
                    >
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="text-[12.5px] font-semibold">{item.label}</span>
                    {active && (
                      <span
                        className="ml-auto hidden h-2.5 w-2.5 bg-[var(--press)] lg:block"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </aside>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AuthGate>
  );
}
