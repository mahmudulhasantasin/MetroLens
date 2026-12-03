"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Eye, MapPin, Menu, Shield, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

export function Navbar() {
  const pathname = usePathname();
  const { profile, loading, error, backendWaking, refreshAuth, signOut } = useAuth();
  const [open, setOpen] = useState(false);

  const navLink = (href: string, label: string) => {
    const active = pathname === href || (href !== "/" && pathname.startsWith(href));
    return (
      <Link
        href={href}
        onClick={() => setOpen(false)}
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          active ? "bg-teal-700 text-white" : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Eye className="h-4 w-4" />
          </span>
          <span className="font-bold tracking-wider">METROLENS</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navLink("/map", "Public Map")}
          {profile && navLink("/dashboard", "Dashboard")}
          {profile && navLink("/report/new", "Report Hazard")}
          {profile && navLink("/reports", "My Reports")}
          {profile?.role === "admin" && navLink("/admin", "Admin")}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {loading ? (
            <span className="text-xs text-slate-500">Checking session...</span>
          ) : profile ? (
            <>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                {profile.role === "admin" ? <Shield className="h-3.5 w-3.5 text-teal-700" /> : <MapPin className="h-3.5 w-3.5 text-slate-500" />}
                {profile.full_name || profile.email || profile.role}
              </span>
              <button
                onClick={() => void signOut()}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-teal-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-800"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-md p-2 text-slate-700 hover:bg-slate-100 md:hidden"
          aria-label="Toggle navigation"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            {navLink("/map", "Public Map")}
            {profile && navLink("/dashboard", "Dashboard")}
            {profile && navLink("/report/new", "Report Hazard")}
            {profile && navLink("/reports", "My Reports")}
            {profile?.role === "admin" && navLink("/admin", "Admin")}
            <div className="mt-2 border-t border-slate-200 pt-2">
              {profile ? (
                <button
                  onClick={() => {
                    setOpen(false);
                    void signOut();
                  }}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-left text-sm font-medium text-slate-700"
                >
                  Sign Out ({profile.full_name || profile.role})
                </button>
              ) : (
                <div className="flex gap-2">
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-700"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-md bg-teal-700 px-3 py-2 text-center text-sm font-medium text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className={`border-t px-4 py-2 text-xs sm:px-6 ${
            backendWaking
              ? "border-amber-200 bg-amber-50 text-amber-950"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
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
                <Link href="/login" className="underline font-semibold">
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
