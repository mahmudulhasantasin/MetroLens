"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CheckCheck, Eye, Languages, MapPin, Menu, Moon, Shield, Sun, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { useTheme } from "@/components/ThemeProvider";
import { Button, buttonClasses } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import type { NotificationItem } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { token, profile, loading, error, backendWaking, refreshAuth, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { locale, t, toggleLocale } = useLocale();

  const [open, setOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!token) {
      return;
    }
    let active = true;
    apiClient
      .getNotifications(token)
      .then((res) => {
        if (!active) return;
        setNotifications(res.items);
        setUnreadCount(res.unread_count);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token, pathname]);

  const handleOpenNotification = async (item: NotificationItem) => {
    setNotifOpen(false);
    if (token && !item.is_read) {
      try {
        await apiClient.markNotificationRead(token, item.id);
        setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Navigate cleanly even if read mark fails transiently.
      }
    }
    router.push(`/reports/${item.report_id}`);
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    try {
      await apiClient.markAllNotificationsRead(token);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient failures.
    }
  };

  const navLink = (href: string, label: string, mobile = false) => {
    const active = pathname === href || (href !== "/" && pathname.startsWith(href));
    return (
      <Link
        href={href}
        onClick={() => setOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
          mobile ? "w-full" : "",
          active
            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
            : "text-[var(--fg-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--fg)]"
        )}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg font-semibold text-[var(--fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)]">
            <Eye className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-bold tracking-wider">METROLENS</span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {navLink("/map", t.nav.publicMap)}
          {profile && navLink("/dashboard", t.nav.dashboard)}
          {profile && navLink("/report/new", t.nav.reportHazard)}
          {profile && navLink("/reports", t.nav.myReports)}
          {profile?.role === "admin" && navLink("/admin", t.nav.admin)}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={locale === "en" ? "Switch language to Bangla" : "Switch language to English"}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--fg)] transition-colors hover:bg-[var(--surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <Languages className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <span>{locale === "en" ? "বাংলা" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>

          {loading ? (
            <span className="px-2 text-xs text-[var(--fg-muted)]">{t.nav.checkingSession}</span>
          ) : profile ? (
            <>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label={t.nav.notifications}
                  aria-expanded={notifOpen}
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface-subtle)] hover:text-[var(--fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <Bell className="h-4 w-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 font-mono-data text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="region"
                    aria-label={t.nav.notifications}
                    className="fixed top-16 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xl"
                  >
                    <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--fg)]">
                        {t.nav.notifications}
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleMarkAllRead()}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          {t.nav.markAllRead}
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 divide-y divide-[var(--border)] overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="p-4 text-center text-xs text-[var(--fg-muted)]">
                          {t.nav.noNotifications}
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void handleOpenNotification(n)}
                            className={cn(
                              "w-full px-4 py-3 text-left transition-colors hover:bg-[var(--surface-subtle)]",
                              !n.is_read && "bg-[var(--accent-subtle)]/50"
                            )}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-[var(--fg)]">{n.title}</span>
                              {!n.is_read && (
                                <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                              )}
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--fg-muted)]">{n.message}</p>
                            <p className="mt-1 font-mono-data text-[10px] text-[var(--fg-muted)]">
                              {formatDateTime(n.created_at)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1 text-xs font-medium text-[var(--fg)]">
                {profile.role === "admin" ? (
                  <Shield className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                ) : (
                  <MapPin className="h-3.5 w-3.5 text-[var(--fg-muted)]" aria-hidden="true" />
                )}
                <span className="max-w-[140px] truncate">{profile.full_name || profile.email || profile.role}</span>
              </span>
              <Button variant="outline" size="sm" onClick={() => void signOut()}>
                {t.nav.signOut}
              </Button>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClasses("ghost", "sm")}>
                {t.nav.signIn}
              </Link>
              <Link href="/register" className={buttonClasses("primary", "sm")}>
                {t.nav.getStarted}
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={toggleLocale}
            aria-label={locale === "en" ? "Switch language to Bangla" : "Switch language to English"}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-semibold text-[var(--fg)]"
          >
            <span>{locale === "en" ? "বাংলা" : "EN"}</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg)] hover:bg-[var(--surface-subtle)]"
            aria-label="Toggle navigation"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navLink("/map", t.nav.publicMap, true)}
            {profile && navLink("/dashboard", t.nav.dashboard, true)}
            {profile && navLink("/report/new", t.nav.reportHazard, true)}
            {profile && navLink("/reports", t.nav.myReports, true)}
            {profile?.role === "admin" && navLink("/admin", t.nav.admin, true)}
            <div className="mt-2 border-t border-[var(--border)] pt-3">
              {profile ? (
                <Button
                  variant="outline"
                  size="md"
                  className="w-full justify-start"
                  onClick={() => {
                    setOpen(false);
                    void signOut();
                  }}
                >
                  {t.nav.signOut} ({profile.full_name || profile.role})
                </Button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/login" onClick={() => setOpen(false)} className={buttonClasses("outline", "md")}>
                    {t.nav.signIn}
                  </Link>
                  <Link href="/register" onClick={() => setOpen(false)} className={buttonClasses("primary", "md")}>
                    {t.nav.register}
                  </Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className={cn(
            "border-t px-4 py-2 text-xs sm:px-6",
            backendWaking
              ? "border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-100"
              : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-100"
          )}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshAuth()}
                className="rounded border border-current px-2 py-0.5 font-semibold hover:opacity-80"
              >
                Retry
              </button>
              {!backendWaking && (
                <Link href="/login" className="font-semibold underline">
                  {t.nav.signIn}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
