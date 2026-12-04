"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { FormField, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const { t } = useLocale();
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
        pushToast({ tone: "success", title: "Account created" });
        router.push("/dashboard");
      } else {
        setNotice("Account created! Please check your email to confirm your address before signing in.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="mx-auto my-10 max-w-md">
      <CardContent className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-[var(--fg)]">{t.auth.registerTitle}</h1>
        <p className="mt-1 text-sm text-[var(--fg-muted)]">{t.auth.registerSubtitle}</p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-950 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-100"
          >
            {notice}
          </div>
        )}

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

        <p className="mt-5 text-center text-sm text-[var(--fg-muted)]">
          {t.auth.alreadyRegistered}{" "}
          <Link href="/login" className="font-semibold text-[var(--accent)] hover:underline">
            {t.nav.signIn}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
