import React from "react";
import type { IssueType, ReportStatus, SeverityLevel, SeveritySource } from "@/lib/types";

const STATUS_STYLES: Record<ReportStatus, string> = {
  pending: "bg-amber-100 text-amber-900 border-amber-200",
  under_review: "bg-blue-100 text-blue-900 border-blue-200",
  verified: "bg-teal-100 text-teal-900 border-teal-200",
  resolved: "bg-emerald-100 text-emerald-900 border-emerald-200",
  rejected: "bg-rose-100 text-rose-900 border-rose-200",
};

const SEVERITY_STYLES: Record<SeverityLevel, string> = {
  low: "bg-slate-100 text-slate-700 border-slate-200",
  medium: "bg-orange-100 text-orange-900 border-orange-200",
  high: "bg-red-100 text-red-900 border-red-200",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLES[status]}`}>
      {status.replace("_", " ")}
    </span>
  );
}

export function SeverityBadge({ severity, source }: { severity: SeverityLevel; source: SeveritySource }) {
  const sourceLabel =
    source === "heuristic_bbox"
      ? "Heuristic bbox"
      : source === "admin_verified"
        ? "Admin verified"
        : "User provided";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${SEVERITY_STYLES[severity]}`}>
      <span className="capitalize font-semibold">{severity}</span>
      <span className="opacity-75">({sourceLabel})</span>
    </span>
  );
}

export function IssueTypeBadge({ issueType }: { issueType: IssueType }) {
  return (
    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-800">
      {issueType}
    </span>
  );
}
