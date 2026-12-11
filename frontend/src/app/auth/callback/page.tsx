"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "@/components/LocaleProvider";
import { Skeleton } from "@/components/ui/Skeleton";
import { buttonClasses } from "@/components/ui/Button";
import { getSupabaseBrowserClient } from "@/lib/supabase";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/dashboard";
  return raw;
}

function CallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale } = useLocale();
  const [failed, setFailed] = useState(false);
  const nextUrl = safeNextPath(searchParams.get("next"));
  const bn = locale === "bn";

  useEffect(() => {
    let settled = false;
    let unsub: (() => void) | undefined;

    const finish = (hasSession: boolean) => {
      if (settled) return;
      if (hasSession) {
        settled = true;
        router.replace(nextUrl);
      }
    };

    try {
      const supabase = getSupabaseBrowserClient();
      supabase.auth.getSession().then(({ data }) => finish(Boolean(data.session)));
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        finish(Boolean(session));
      });
      unsub = () => data.subscription.unsubscribe();
    } catch {
      // Defer so this stays out of the synchronous effect body (see react-hooks/set-state-in-effect).
      Promise.resolve().then(() => setFailed(true));
    }

    const timer = window.setTimeout(() => {
      if (!settled) setFailed(true);
    }, 10000);

    return () => {
      unsub?.();
      window.clearTimeout(timer);
    };
  }, [nextUrl, router]);

  return (
    <div className="mx-auto my-12 w-full max-w-[480px] border border-[var(--rule-ink)] bg-[var(--sheet)]">
      <div className="flex items-center justify-between border-b-2 border-[var(--ink)] px-5 py-2">
        <span className="dateline text-[var(--ink-3)]">
          {bn ? "নিরাপদ সাইন-ইন" : "Secure sign-in"}
        </span>
        <span className="dateline text-[var(--press)]">AUTH</span>
      </div>
      <div className="px-5 py-7 sm:px-6">
        {failed ? (
          <>
            <h1 className="display text-[22px] text-[var(--ink)]">
              {bn ? "সাইন-ইন সম্পন্ন করা যায়নি" : "Could not complete sign-in"}
            </h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-3)]">
              {bn
                ? "সেশন পাওয়া যায়নি। সাইন-ইন পেজে ফিরে ইমেইল ও পাসওয়ার্ড দিয়ে চেষ্টা করুন।"
                : "Your session did not arrive. Please return to the sign-in page and sign in with email and password."}
            </p>
            <Link href="/login" className={buttonClasses("primary", "md") + " mt-5"}>
              {bn ? "সাইন-ইনে ফিরুন" : "Back to sign in"}
            </Link>
          </>
        ) : (
          <>
            <h1 className="display text-[22px] text-[var(--ink)]">
              {bn ? "আপনাকে সাইন-ইন করা হচ্ছে…" : "Signing you in…"}
            </h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-3)]">
              {bn
                ? "MetroLens-এর সাথে আপনার অ্যাকাউন্ট যাচাই করা হচ্ছে।"
                : "Verifying your account with MetroLens."}
            </p>
            <Skeleton className="mt-5 h-20 w-full" />
          </>
        )}
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-12 w-full max-w-[480px]">
          <Skeleton className="h-40 w-full" />
        </div>
      }
    >
      <CallbackInner />
    </Suspense>
  );
}
