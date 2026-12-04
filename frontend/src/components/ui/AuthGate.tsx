"use client";

import React from "react";
import Link from "next/link";
import { Lock, ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { buttonClasses } from "./Button";
import { Card, CardContent } from "./Card";
import { Skeleton } from "./Skeleton";

interface AuthGateProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
  nextPath?: string;
  description?: string;
}

export function AuthGate({
  children,
  requireAdmin = false,
  nextPath,
  description = "Sign in with your MetroLens account to continue.",
}: AuthGateProps) {
  const { token, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Checking authentication">
        <Skeleton className="h-9 w-64" />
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
      <Card className="mx-auto my-8 max-w-md">
        <CardContent className="flex flex-col items-center py-10 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-subtle)] text-[var(--accent)]">
            <Lock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[var(--fg)]">Sign in required</h1>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">{description}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href={loginHref} className={buttonClasses("primary", "md")}>
              Sign In
            </Link>
            <Link href="/register" className={buttonClasses("outline", "md")}>
              Create Account
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (requireAdmin && profile?.role !== "admin") {
    return (
      <Card className="mx-auto my-8 max-w-md">
        <CardContent className="flex flex-col items-center py-10 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-[var(--fg)]">Administrator Access Required</h1>
          <p className="mt-2 text-sm text-[var(--fg-muted)]">
            This workspace is restricted to verified civic moderators.
          </p>
          <Link href="/dashboard" className={buttonClasses("outline", "md", "mt-6")}>
            Return to Citizen Dashboard
          </Link>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}
