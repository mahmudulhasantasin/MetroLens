"use client";

import React, { useState } from "react";
import { useLocale } from "@/components/LocaleProvider";
import { getSupabaseBrowserClient } from "@/lib/supabase";

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84a10.13 10.13 0 0 1-4.39 6.65v5.52h7.1c4.16-3.83 6.57-9.47 6.57-16.18Z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.94 0 10.92-1.97 14.56-5.32l-7.1-5.52c-1.97 1.32-4.49 2.1-7.46 2.1-5.74 0-10.6-3.87-12.34-9.07H4.34v5.7A21.99 21.99 0 0 0 24 46Z"
      />
      <path
        fill="#FBBC05"
        d="M11.66 28.19a13.22 13.22 0 0 1 0-8.38v-5.7H4.34a21.99 21.99 0 0 0 0 19.78l7.32-5.7Z"
      />
      <path
        fill="#EA4335"
        d="M24 9.75c3.23 0 6.13 1.11 8.41 3.29l6.3-6.3C34.9 3.08 29.93 1 24 1 14.99 1 7.22 6.16 4.34 13.11l7.32 5.7C13.4 13.62 18.26 9.75 24 9.75Z"
      />
    </svg>
  );
}

interface GoogleAuthButtonProps {
  /** Where to send the citizen after Google finishes. */
  nextPath?: string;
  onError?: (message: string) => void;
}

export function GoogleAuthButton({ nextPath = "/dashboard", onError }: GoogleAuthButtonProps) {
  const { t } = useLocale();
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const next = encodeURIComponent(nextPath);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${next}`,
        },
      });
      if (error) throw error;
      // On success the browser navigates away; keep the button in its loading state.
    } catch (err) {
      setLoading(false);
      onError?.(err instanceof Error ? err.message : t.auth.googleFailed);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={loading}
      className="inline-flex w-full items-center justify-center gap-2 border border-[var(--ink)] bg-[var(--sheet)] px-4 py-2.5 text-[13px] font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--sheet-deep)] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <GoogleMark />
      {loading ? t.auth.googleRedirecting : t.auth.continueWithGoogle}
    </button>
  );
}
