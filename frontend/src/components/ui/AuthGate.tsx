"use client";

import React from "react";
import Link from "next/link";
import { Lock, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { buttonClasses } from "./Button";
import { Skeleton } from "./Skeleton";

interface AuthGateProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
  nextPath?: string;
  description?: string;
}

function GateCard({
  icon,
  title,
  description,
  footer,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  footer: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto my-8 max-w-lg border border-t-2 border-[var(--rule)] border-t-[var(--ink)] bg-[var(--sheet)]">
      <div className="px-6 pt-6 pb-7 sm:px-8">
        <h1 className="display text-[26px] text-[var(--ink)]">{title}</h1>
        <p className="mt-2 max-w-[46ch] text-[13px] leading-relaxed text-[var(--ink-3)]">
          {description}
        </p>
        <div className="mt-6 flex flex-wrap gap-2">{children}</div>
      </div>
      <div className="flex items-center gap-2 border-t border-[var(--rule)] px-6 py-2.5 text-[var(--press)] sm:px-8">
        {icon}
        <span className="dateline text-[var(--ink-3)]">{footer}</span>
      </div>
    </div>
  );
}

export function AuthGate({
  children,
  requireAdmin = false,
  nextPath,
  description,
}: AuthGateProps) {
  const { token, profile, loading } = useAuth();
  const { t } = useLocale();
  const gateDescription = description ?? t.chrome.signInDescription;

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Checking authentication">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  if (!token) {
    const loginHref = nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login";
    return (
      <GateCard
        icon={<Lock className="h-4 w-4" aria-hidden="true" />}
        title={t.chrome.signInRequired}
        description={gateDescription}
        footer={t.chrome.accessControl}
      >
        <Link href={loginHref} className={buttonClasses("primary", "md")}>
          {t.chrome.signIn}
        </Link>
        <Link href="/register" className={buttonClasses("secondary", "md")}>
          {t.chrome.createAccount}
        </Link>
      </GateCard>
    );
  }

  if (requireAdmin && profile?.role !== "admin") {
    return (
      <GateCard
        icon={<ShieldAlert className="h-4 w-4" aria-hidden="true" />}
        title={t.chrome.moderatorRequired}
        description={t.chrome.moderatorDescription}
        footer={t.chrome.accessControl}
      >
        <Link href="/dashboard" className={buttonClasses("primary", "md")}>
          {t.chrome.returnToDashboard}
        </Link>
        <Link href="/map" className={buttonClasses("secondary", "md")}>
          {t.nav.publicMap}
        </Link>
      </GateCard>
    );
  }

  return <>{children}</>;
}
