"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, ClipboardList, MapPin } from "lucide-react";
import { AuthGate } from "@/components/ui";
import { cn } from "@/lib/utils";

const ADMIN_NAV = [
  { href: "/admin", label: "Command Overview", icon: BarChart3, exact: true },
  { href: "/admin/reports", label: "Moderation Queue", icon: ClipboardList, exact: false },
  { href: "/map", label: "Public Map", icon: MapPin, exact: false },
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
      <div className="flex flex-col gap-6 lg:flex-row">
        <aside aria-label="Admin navigation" className="lg:w-56 lg:shrink-0">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2">
            <p className="hidden px-3 pt-1.5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-muted)] lg:block">
              Operations
            </p>
            <nav className="flex gap-1 overflow-x-auto lg:flex-col">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                      active
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "text-[var(--fg-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--fg)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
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
