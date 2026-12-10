"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthAside } from "@/components/AuthAside";
import { useAuth } from "@/components/AuthProvider";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";
import { useLocale } from "@/components/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { FormField, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const { locale, t } = useLocale();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName.trim() } },
      });
      if (signUpErr) throw new Error(signUpErr.message);
      if (data.session) {
        await refreshAuth();
        pushToast({ tone: "success", title: t.auth.accountCreatedToast });
        router.push("/dashboard");
      } else {
        setNotice(t.auth.confirmEmailNotice);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t.auth.registrationFailed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto my-8 grid w-full max-w-[1080px] gap-10 lg:my-14 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start lg:gap-16">
      <div className="w-full max-w-[420px] border border-[var(--rule-ink)] bg-[var(--sheet)]">
        <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--ink)] px-5 py-2">
          <span className="dateline text-[var(--ink-3)]">
            {locale === "bn" ? "নতুন অবদানকারী" : "New contributor"}
          </span>
          <span className="dateline text-[var(--press)]">{t.chrome.location}</span>
        </div>

        <div className="px-5 py-6 sm:px-7 sm:py-8">
          <h1 className="display text-[clamp(1.5rem,4vw,1.9rem)] text-[var(--ink)]">
            {t.auth.registerTitle}
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-[var(--ink-3)]">
            {t.auth.registerSubtitle}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 border-l-2 border-[var(--alert)] bg-[var(--alert-wash)] px-3 py-2 text-[12px] leading-relaxed text-[var(--alert)]"
            >
              {error}
            </div>
          )}
          {notice && (
            <div
              role="status"
              className="mt-5 border-l-2 border-[var(--verified)] bg-[var(--verified-wash)] px-3 py-2 text-[12px] leading-relaxed text-[var(--verified)]"
            >
              {notice}
            </div>
          )}

          <div className="mt-5">
            <GoogleAuthButton nextPath="/dashboard" onError={setError} />
            <div className="my-4 flex items-center gap-3">
              <span className="h-px flex-1 bg-[var(--rule)]" />
              <span className="dateline text-[var(--ink-3)]">{t.auth.orDivider}</span>
              <span className="h-px flex-1 bg-[var(--rule)]" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <FormField id="reg-name" label={t.auth.fullName} required>
              <Input
                id="reg-name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Rivera"
              />
            </FormField>

            <FormField id="reg-email" label={t.auth.email} required>
              <Input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="citizen@example.com"
              />
            </FormField>

            <FormField id="reg-password" label={t.auth.password} hint={t.auth.passwordHint} required>
              <Input
                id="reg-password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </FormField>

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              {submitting ? t.auth.creatingAccount : t.auth.createAccount}
            </Button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rule)] bg-[var(--paper)] px-5 py-3">
          <span className="text-[12px] text-[var(--ink-3)]">{t.auth.alreadyRegistered}</span>
          <Link
            href="/login"
            className="text-[12px] font-bold text-[var(--press)] underline decoration-1 underline-offset-4 hover:text-[var(--press-deep)]"
          >
            {t.nav.signIn}
          </Link>
        </div>
      </div>

      <AuthAside className="hidden lg:block lg:pt-1" />
    </div>
  );
}
