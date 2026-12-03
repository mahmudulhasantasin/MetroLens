"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { AuthVerifyResponse } from "@/lib/types";

interface AuthContextValue {
  token: string | null;
  profile: AuthVerifyResponse | null;
  loading: boolean;
  error: string | null;
  backendWaking: boolean;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  token: null,
  profile: null,
  loading: true,
  error: null,
  backendWaking: false,
  refreshAuth: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<AuthVerifyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [backendWaking, setBackendWaking] = useState(false);

  const syncSession = useCallback(async (accessToken: string | null) => {
    setToken(accessToken);
    if (!accessToken) {
      setProfile(null);
      setError(null);
      setBackendWaking(false);
      setLoading(false);
      return;
    }
    try {
      const verified = await apiClient.verifyAuth(accessToken);
      setProfile(verified);
      setError(null);
      setBackendWaking(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        try {
          const supabase = getSupabaseBrowserClient();
          const { data: refreshed } = await supabase.auth.refreshSession();
          const newToken = refreshed.session?.access_token ?? null;
          if (newToken && newToken !== accessToken) {
            const verified = await apiClient.verifyAuth(newToken);
            setToken(newToken);
            setProfile(verified);
            setError(null);
            setBackendWaking(false);
            return;
          }
          await supabase.auth.signOut();
        } catch {
          // Ignore secondary cleanup error; fall through to expired-session message.
        }
        setToken(null);
        setProfile(null);
        setBackendWaking(false);
        setError("Your session expired or could not be verified. Please sign in again.");
      } else if (err instanceof ApiClientError && (err.status === 503 || err.status === 504)) {
        setProfile(null);
        setBackendWaking(true);
        setError(
          "Backend API is waking up from Render idle sleep (may take ~30–60s) or is temporarily unavailable. Please click Retry shortly."
        );
      } else {
        setProfile(null);
        setBackendWaking(false);
        setError(err instanceof Error ? err.message : "Failed to verify authentication session.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase.auth.getSession();
      await syncSession(data.session?.access_token ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Supabase configuration missing.");
      setLoading(false);
    }
  }, [syncSession]);

  useEffect(() => {
    // Non-blocking warm-up ping so Render Free begins waking early without stalling UI.
    void apiClient.pingHealth().catch(() => {});

    let unsub: (() => void) | undefined;
    try {
      const supabase = getSupabaseBrowserClient();
      supabase.auth.getSession().then(({ data }) => {
        void syncSession(data.session?.access_token ?? null);
      });
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        void syncSession(session?.access_token ?? null);
      });
      unsub = () => listener.subscription.unsubscribe();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Supabase environment not configured.";
      void Promise.resolve().then(() => {
        setError(msg);
        setLoading(false);
      });
    }
    return () => {
      if (unsub) unsub();
    };
  }, [syncSession]);

  const signOut = useCallback(async () => {
    try {
      const supabase = getSupabaseBrowserClient();
      await supabase.auth.signOut();
    } finally {
      setToken(null);
      setProfile(null);
      setError(null);
      setBackendWaking(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{ token, profile, loading, error, backendWaking, refreshAuth, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
