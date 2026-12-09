"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CheckCheck, Languages, Menu, Moon, Shield, Sun, User, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLocale } from "@/components/LocaleProvider";
import { useTheme } from "@/components/ThemeProvider";
import { Button, buttonClasses } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import type { NotificationItem } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

function LensMark() {
  return (
    <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true" className="shrink-0">
      <rect width="26" height="26" fill="var(--ink)" />
      <rect x="6.5" y="6.5" width="13" height="13" fill="none" stroke="var(--paper)" strokeWidth="1.5" />
      <circle cx="13" cy="13" r="3" fill="var(--press)" />
    </svg>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { token, profile, loading, error, backendWaking, refreshAuth, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { locale, t, toggleLocale } = useLocale();

  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;
  const setOpen = (next: boolean) => setOpenFor(next ? pathname : null);

  const [notifFor, setNotifFor] = useState<string | null>(null);
  const notifOpen = notifFor === pathname;
  const setNotifOpen = (next: boolean) => setNotifFor(next ? pathname : null);

  const [notificationList, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const notifications = token ? notificationList : [];

  const today = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date()),
    [locale]
  );

  useEffect(() => {
    if (!token) return;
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

  const links: Array<{ href: string; label: string }> = [
    { href: "/map", label: t.nav.publicMap },
    { href: "/report/new", label: t.nav.reportHazard },
    ...(profile
      ? [
          { href: "/dashboard", label: t.nav.dashboard },
          { href: "/reports", label: t.nav.myReports },
        ]
      : []),
    ...(profile?.role === "admin" ? [{ href: "/admin", label: t.nav.admin }] : []),
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40">
      <div className="hidden border-b border-black/20 bg-[var(--ink)] text-[var(--paper)] sm:block">
        <div className="mx-auto flex h-8 max-w-[1240px] items-center justify-between gap-4 px-6 lg:px-8">
          <span className="dateline opacity-75" suppressHydrationWarning>
            {today || "\u00a0"} · Dhaka
          </span>
          <span className="dateline opacity-75">Verified reports only · Moderated record</span>
        </div>
      </div>

      <div className="border-b border-[var(--rule-ink)] bg-[var(--paper)]/95 backdrop-blur-[6px]">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            aria-label="MetroLens home"
            className="flex items-center gap-2.5 rounded-[1px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--press)]"
          >
            <LensMark />
            <span className="flex flex-col leading-none">
              <span className="text-[15px] font-extrabold tracking-[0.1em] text-[var(--ink)] uppercase">
                MetroLens
              </span>
              <span className="mt-1 hidden text-[12px] font-medium tracking-[0.02em] text-[var(--ink-3)] sm:block">
                ঢাকার নাগরিক রেকর্ড
              </span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-5 lg:flex">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={cn(
                  "border-b-2 pb-1 text-[12.5px] font-semibold transition-colors",
                  isActive(l.href)
                    ? "border-[var(--press)] text-[var(--press)]"
                    : "border-transparent text-[var(--ink-2)] hover:border-[var(--rule-2)] hover:text-[var(--ink)]"
                )}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={locale === "en" ? "Switch language to Bangla" : "Switch language to English"}
              className="inline-flex h-8 items-center gap-1.5 rounded-[1px] border border-[var(--rule-2)] px-2 text-[12px] font-bold tracking-[0.04em] text-[var(--ink-2)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              <Languages className="h-3 w-3 text-[var(--press)]" aria-hidden="true" />
              {locale === "en" ? "বাংলা" : "EN"}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light edition" : "Switch to night edition"}
              title={theme === "dark" ? "Day edition" : "Night edition"}
              className="flex h-8 w-8 items-center justify-center rounded-[1px] border border-[var(--rule-2)] text-[var(--ink-2)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
            >
              {theme === "dark" ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {loading ? (
              <span className="px-2 text-[12px] text-[var(--ink-3)]">{t.nav.checkingSession}</span>
            ) : profile ? (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen(!notifOpen)}
                    aria-label={t.nav.notifications}
                    aria-expanded={notifOpen}
                    className="relative flex h-8 w-8 items-center justify-center rounded-[1px] border border-[var(--rule-2)] text-[var(--ink-2)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                  >
                    <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center bg-[var(--press)] px-1 font-mono text-[12px] font-bold text-white tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div
                      role="region"
                      aria-label={t.nav.notifications}
                      className="fixed top-[6.1rem] right-4 z-50 w-[21rem] max-w-[calc(100vw-2rem)] border border-[var(--rule-ink)] bg-[var(--sheet)]"
                    >
                      <div className="flex items-center justify-between border-b-2 border-[var(--ink)] px-3.5 py-2">
                        <span className="dateline text-[var(--ink)]">{t.nav.notifications}</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleMarkAllRead()}
                            className="inline-flex items-center gap-1 text-[12px] font-bold tracking-[0.04em] text-[var(--press)] uppercase hover:underline"
                          >
                            <CheckCheck className="h-3 w-3" aria-hidden="true" />
                            {t.nav.markAllRead}
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 divide-y divide-[var(--rule)] overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="p-4 text-center text-[12px] text-[var(--ink-3)]">
                            {t.nav.noNotifications}
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => void handleOpenNotification(n)}
                              className={cn(
                                "block w-full px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--sheet-deep)]",
                                !n.is_read && "bg-[var(--press-wash)]/60"
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-[12px] font-semibold text-[var(--ink)]">
                                  {n.title}
                                </span>
                                {!n.is_read && (
                                  <span className="mt-1 h-1.5 w-1.5 shrink-0 bg-[var(--press)]" />
                                )}
                              </div>
                              <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-[var(--ink-3)]">
                                {n.message}
                              </p>
                              <p className="dateline mt-1 text-[12px] text-[var(--ink-3)]">
                                {formatDateTime(n.created_at)}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href={profile.role === "admin" ? "/admin" : "/dashboard"}
                  className="inline-flex h-8 items-center gap-1.5 border border-[var(--rule-2)] px-2 text-[12px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
                >
                  {profile.role === "admin" ? (
                    <Shield className="h-3 w-3 text-[var(--press)]" aria-hidden="true" />
                  ) : (
                    <User className="h-3 w-3 text-[var(--ink-3)]" aria-hidden="true" />
                  )}
                  <span className="max-w-[120px] truncate">
                    {profile.full_name || profile.email || profile.role}
                  </span>
                </Link>
                <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                  {t.nav.signOut}
                </Button>
              </>
            ) : (
              <>
                <Link href="/login" className={buttonClasses("ghost", "sm")}>
                  {t.nav.signIn}
                </Link>
                <Link href="/register" className={buttonClasses("secondary", "sm")}>
                  {t.nav.register}
                </Link>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={locale === "en" ? "Switch language to Bangla" : "Switch language to English"}
              className="inline-flex h-8 items-center rounded-[1px] border border-[var(--rule-2)] px-2 text-[12px] font-bold text-[var(--ink)]"
            >
              {locale === "en" ? "বাংলা" : "EN"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="flex h-8 w-8 items-center justify-center rounded-[1px] border border-[var(--rule-2)] text-[var(--ink)]"
              aria-label="Toggle navigation"
              aria-expanded={open}
            >
              {open ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {open && (
          <div className="border-t border-[var(--rule)] bg-[var(--paper)] px-4 py-3 md:hidden">
            <nav aria-label="Mobile navigation" className="flex flex-col">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between border-b border-[var(--rule)] py-2.5 text-[14px] font-semibold",
                    isActive(l.href) ? "text-[var(--press)]" : "text-[var(--ink)]"
                  )}
                >
                  {l.label}
                  <span aria-hidden="true" className="text-[var(--ink-3)]">
                    →
                  </span>
                </Link>
              ))}
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-1.5 border border-[var(--rule-2)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink)]"
                >
                  {theme === "dark" ? (
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {theme === "dark" ? "Day edition" : "Night edition"}
                </button>
                {profile ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      void signOut();
                    }}
                    className="ml-auto border border-[var(--ink)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ink)]"
                  >
                    {t.nav.signOut}
                  </button>
                ) : (
                  <div className="ml-auto flex gap-2">
                    <Link href="/login" className={buttonClasses("outline", "sm")}>
                      {t.nav.signIn}
                    </Link>
                    <Link href="/register" className={buttonClasses("primary", "sm")}>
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
              "border-t px-4 py-1.5 text-[12px] sm:px-6 lg:px-8",
              backendWaking
                ? "border-[var(--active)] bg-[var(--active-wash)] text-[var(--active)]"
                : "border-[var(--alert)] bg-[var(--alert-wash)] text-[var(--alert)]"
            )}
          >
            <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-2">
              <span>{error}</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void refreshAuth()}
                  className="font-bold underline underline-offset-2"
                >
                  Retry
                </button>
                {!backendWaking && (
                  <Link href="/login" className="font-bold underline underline-offset-2">
                    {t.nav.signIn}
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
