"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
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
  const { t } = useLocale();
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

  return (
    <Card className="mx-auto my-10 max-w-md">
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-[var(--fg)]">{t.auth.signInTitle}</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">{t.auth.signInSubtitle}</p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {DEMO_EMAIL && DEMO_PASSWORD && (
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
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[var(--border)]" />
              <span className="mx-3 shrink-0 text-xs uppercase tracking-wider text-[var(--fg-muted)]">
                or
              </span>
              <div className="flex-grow border-t border-[var(--border)]" />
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
            variant={DEMO_EMAIL && DEMO_PASSWORD ? "outline" : "primary"}
            loading={submitting}
            disabled={demoSubmitting}
            className="w-full"
            size="lg"
          >
            {submitting ? t.auth.signingIn : t.nav.signIn}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-[var(--fg-muted)]">
          {t.auth.needAccount}{" "}
          <Link href="/register" className="font-semibold text-[var(--accent)] hover:underline">
            {t.nav.register}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-10 max-w-md">
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
