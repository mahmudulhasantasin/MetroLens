"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Shield, User } from "lucide-react";
import { AuthAside } from "@/components/AuthAside";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { FormField, Input } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { cn } from "@/lib/utils";

const DEMO_CITIZEN_EMAIL = (process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "").trim();
const DEMO_CITIZEN_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";
const DEMO_ADMIN_EMAIL = (process.env.NEXT_PUBLIC_DEMO_ADMIN_EMAIL ?? "").trim();
const DEMO_ADMIN_PASSWORD = process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD ?? "";

function safeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();
  const { t } = useLocale();
  const { pushToast } = useToast();

  const rawNext = safeNextPath(searchParams.get("next"));
  const initialRole: "citizen" | "authority" =
    rawNext?.startsWith("/admin") || searchParams.get("role") === "authority"
      ? "authority"
      : "citizen";

  const [roleMode, setRoleMode] = useState<"citizen" | "authority">(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const destination =
    roleMode === "authority"
      ? rawNext && rawNext.startsWith("/admin")
        ? rawNext
        : "/admin"
      : rawNext ?? "/dashboard";

  const signInWithCredentials = async (targetEmail: string, targetPassword: string) => {
    const supabase = getSupabaseBrowserClient();
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: targetEmail,
      password: targetPassword,
    });
    if (authErr) throw new Error(authErr.message);
    await refreshAuth();
    pushToast({ tone: "success", title: t.auth.signedInToast });
    router.push(destination);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signInWithCredentials(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.signInFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const activeDemoEmail = roleMode === "authority" ? DEMO_ADMIN_EMAIL : DEMO_CITIZEN_EMAIL;
  const activeDemoPassword = roleMode === "authority" ? DEMO_ADMIN_PASSWORD : DEMO_CITIZEN_PASSWORD;
  const hasDemo = Boolean(activeDemoEmail && activeDemoPassword);

  const handleDemoLogin = async () => {
    if (!hasDemo) return;
    setError(null);
    setEmail(activeDemoEmail);
    setPassword(activeDemoPassword);
    setDemoSubmitting(true);
    try {
      await signInWithCredentials(activeDemoEmail, activeDemoPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.signInFailed);
    } finally {
      setDemoSubmitting(false);
    }
  };

  const switchRole = (nextRole: "citizen" | "authority") => {
    setRoleMode(nextRole);
    setError(null);
  };

  return (
    <div className="mx-auto my-8 grid w-full max-w-[1080px] gap-10 lg:my-14 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-16">
      <div className="w-full max-w-[420px] border border-[var(--rule-ink)] bg-[var(--sheet)]">
        <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-5 py-2">
          <span className="dateline text-[var(--ink-3)]">
            {roleMode === "authority" ? t.auth.authorityAccessLabel : t.auth.citizenAccessLabel}
          </span>
          <span className="dateline text-[var(--press)]">{t.chrome.location}</span>
        </div>

        <div role="tablist" aria-label="Account role" className="grid grid-cols-2 border-b border-[var(--rule)]">
          <button
            type="button"
            role="tab"
            aria-selected={roleMode === "citizen"}
            onClick={() => switchRole("citizen")}
            className={cn(
              "flex items-center justify-center gap-2 px-4 py-2.5 text-[12.5px] font-semibold transition-colors",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
              roleMode === "citizen"
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "bg-[var(--paper)] text-[var(--ink-2)] hover:bg-[var(--sheet-deep)]"
            )}
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            {t.auth.citizenTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={roleMode === "authority"}
            onClick={() => switchRole("authority")}
            className={cn(
              "flex items-center justify-center gap-2 border-l border-[var(--rule)] px-4 py-2.5 text-[12.5px] font-semibold transition-colors",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--press)]",
              roleMode === "authority"
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "bg-[var(--paper)] text-[var(--ink-2)] hover:bg-[var(--sheet-deep)]"
            )}
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            {t.auth.authorityTab}
          </button>
        </div>

        <div className="px-5 py-6 sm:px-7 sm:py-8">
          <h1 className="display text-[clamp(1.5rem,4vw,1.9rem)] text-[var(--ink)]">
            {t.auth.signInTitle}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-3)]">
            {roleMode === "authority" ? t.auth.authoritySubtitle : t.auth.signInSubtitle}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3 py-2 text-[12px] leading-relaxed text-[var(--alert)]"
            >
              {error}
            </div>
          )}

          {hasDemo && (
            <div className="mt-5 space-y-4">
              <Button
                type="button"
                size="lg"
                loading={demoSubmitting}
                disabled={submitting}
                onClick={() => void handleDemoLogin()}
                className="w-full"
              >
                {demoSubmitting
                  ? roleMode === "authority"
                    ? t.auth.authorityDemoSigningIn
                    : t.auth.demoSigningIn
                  : roleMode === "authority"
                    ? t.auth.authorityDemoLogin
                    : t.auth.demoLogin}
              </Button>
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[var(--rule)]" />
                <span className="dateline text-[var(--ink-3)]">{t.auth.orDivider}</span>
                <span className="h-px flex-1 bg-[var(--rule)]" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <FormField id="login-email" label={t.auth.email} required>
              <Input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  roleMode === "authority" ? "demo.admin@metrolens.app" : "demo.citizen@metrolens.app"
                }
              />
            </FormField>

            <FormField id="login-password" label={t.auth.password} required>
              <Input
                id="login-password"
                type="password"
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>

            <Button
              type="submit"
              variant={hasDemo ? "outline" : "primary"}
              loading={submitting}
              disabled={demoSubmitting}
              className="w-full"
              size="lg"
            >
              {submitting ? t.auth.signingIn : t.nav.signIn}
            </Button>
          </form>
        </div>

        {roleMode === "citizen" && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rule)] bg-[var(--paper)] px-5 py-3">
            <span className="text-[12px] text-[var(--ink-3)]">{t.auth.needAccount}</span>
            <Link
              href="/register"
              className="text-[12px] font-bold text-[var(--press)] underline decoration-1 underline-offset-4 hover:text-[var(--press-deep)]"
            >
              {t.nav.register}
            </Link>
          </div>
        )}
      </div>

      <AuthAside className="hidden lg:block lg:pt-1" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-8 w-full max-w-[420px]">
          <Skeleton className="h-[26rem] w-full" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
