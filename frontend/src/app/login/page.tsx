"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthAside } from "@/components/AuthAside";
import { useAuth } from "@/components/AuthProvider";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";
import { useLocale } from "@/components/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { FormField, Input } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { getSupabaseBrowserClient } from "@/lib/supabase";

const DEMO_EMAIL = (process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "").trim();
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  return raw;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLocale();
  const { pushToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextUrl = safeNextPath(searchParams.get("next"));

  const signInWithCredentials = async (targetEmail: string, targetPassword: string) => {
    const supabase = getSupabaseBrowserClient();
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: targetEmail,
      password: targetPassword,
    });
    if (authErr) throw new Error(authErr.message);
    await refreshAuth();
    pushToast({ tone: "success", title: t.auth.signedInToast });
    router.push(nextUrl);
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

  const handleDemoLogin = async () => {
    if (!DEMO_EMAIL || !DEMO_PASSWORD) return;
    setError(null);
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setDemoSubmitting(true);
    try {
      await signInWithCredentials(DEMO_EMAIL, DEMO_PASSWORD);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.signInFailed);
    } finally {
      setDemoSubmitting(false);
    }
  };

  const hasDemo = Boolean(DEMO_EMAIL && DEMO_PASSWORD);

  return (
    <div className="mx-auto my-8 grid w-full max-w-[1080px] gap-10 lg:my-14 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-16">
      <div className="w-full max-w-[420px] border border-[var(--rule-ink)] bg-[var(--sheet)]">
        <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-5 py-2">
          <span className="dateline text-[var(--ink-3)]">
            {locale === "bn" ? "নাগরিক প্রবেশ" : "Citizen access"}
          </span>
          <span className="dateline text-[var(--press)]">{t.chrome.location}</span>
        </div>

        <div className="px-5 py-6 sm:px-7 sm:py-8">
          <h1 className="display text-[clamp(1.5rem,4vw,1.9rem)] text-[var(--ink)]">
            {t.auth.signInTitle}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-3)]">
            {t.auth.signInSubtitle}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3 py-2 text-[12px] leading-relaxed text-[var(--alert)]"
            >
              {error}
            </div>
          )}

          <div className="mt-5">
            <GoogleAuthButton nextPath={nextUrl} onError={setError} />
            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-[var(--rule)]" />
              <span className="dateline text-[var(--ink-3)]">{t.auth.orDivider}</span>
              <span className="h-px flex-1 bg-[var(--rule)]" />
            </div>
          </div>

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
                {demoSubmitting ? t.auth.demoSigningIn : t.auth.demoLogin}
              </Button>
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[var(--rule)]" />
                <span className="dateline text-[var(--ink-3)]">or by account</span>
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
                placeholder="citizen@example.com"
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rule)] bg-[var(--paper)] px-5 py-3">
          <span className="text-[12px] text-[var(--ink-3)]">{t.auth.needAccount}</span>
          <Link
            href="/register"
            className="text-[12px] font-bold text-[var(--press)] underline decoration-1 underline-offset-4 hover:text-[var(--press-deep)]"
          >
            {t.nav.register}
          </Link>
        </div>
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
      }    >
      <LoginForm />
    </Suspense>
  );
}
