import React from "react";
import { CheckCircle2, Circle, Clock, ShieldCheck, Wrench, XCircle } from "lucide-react";
import { REPORT_STATUS_MAP } from "@/lib/constants";
import type { ReportDetail, ReportStatus } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

interface TimelineStep {
  key: string;
  label: string;
  detail: string;
  timestamp?: string | null;
  actor?: string | null;
  state: "completed" | "current" | "upcoming" | "rejected";
  icon: React.ReactNode;
}

const STAGE_ORDER: Record<ReportStatus, number> = {
  pending: 0,
  submitted: 0,
  under_review: 1,
  verified: 2,
  in_progress: 3,
  resolved: 4,
  rejected: -1,
};

function iconForStatus(st: string) {
  switch (st) {
    case "resolved":
      return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
    case "rejected":
      return <XCircle className="h-3.5 w-3.5" aria-hidden="true" />;
    case "verified":
      return <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />;
    case "in_progress":
      return <Wrench className="h-3.5 w-3.5" aria-hidden="true" />;
    default:
      return <Clock className="h-3.5 w-3.5" aria-hidden="true" />;
  }
}

export function ReportTimeline({ report }: { report: ReportDetail }) {
  const history = report.status_history ?? [];

  if (history.length > 0) {
    const steps: TimelineStep[] = [
      {
        key: "initial-submit",
        label: "Submitted",
        detail: report.ai_detected
          ? "Uploaded with server-side pothole screening."
          : "Uploaded as a manual citizen hazard report.",
        timestamp: report.created_at,
        state: "completed",
        icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
      },
      ...history.map((ev, idx) => {
        const meta = REPORT_STATUS_MAP[ev.new_status as ReportStatus];
        const isLast = idx === history.length - 1;
        return {
          key: ev.id,
          label: meta?.label ?? ev.new_status.replace(/_/g, " "),
          detail: ev.reason || `Transitioned from ${ev.previous_status.replace(/_/g, " ")}.`,
          timestamp: ev.created_at,
          actor: ev.changed_by_label,
          state:
            ev.new_status === "rejected"
              ? ("rejected" as const)
              : isLast && ev.new_status !== "resolved"
                ? ("current" as const)
                : ("completed" as const),
          icon: iconForStatus(ev.new_status),
        };
      }),
    ];

    return <TimelineList steps={steps} />;
  }

  const rank = STAGE_ORDER[report.status] ?? 0;
  const fallbackSteps: TimelineStep[] =
    report.status === "rejected"
      ? [
          {
            key: "submitted",
            label: "Report Submitted",
            detail: report.ai_detected
              ? "Submitted with server-side AI hazard screening."
              : "Submitted as a manual citizen report.",
            timestamp: report.created_at,
            state: "completed",
            icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            key: "rejected",
            label: "Rejected by Moderator",
            detail: report.admin_notes || "Submission did not meet verification requirements.",
            timestamp: report.reviewed_at || report.updated_at,
            state: "rejected",
            icon: <XCircle className="h-3.5 w-3.5" aria-hidden="true" />,
          },
        ]
      : [
          {
            key: "submitted",
            label: "Submitted",
            detail: report.ai_detected
              ? "Uploaded with server-side pothole screening."
              : "Uploaded as a manual citizen hazard report.",
            timestamp: report.created_at,
            state: rank === 0 ? "current" : "completed",
            icon: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            key: "under_review",
            label: "Under Review",
            detail: "Moderator triage and evidence inspection.",
            timestamp: rank === 1 ? report.reviewed_at || report.updated_at : null,
            state: rank > 1 ? "completed" : rank === 1 ? "current" : "upcoming",
            icon: <Clock className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            key: "verified",
            label: "Verified & Published",
            detail: "Confirmed hazard visible on the public OpenStreetMap view.",
            timestamp: rank >= 2 ? report.reviewed_at : null,
            state: rank > 2 ? "completed" : rank === 2 ? "current" : "upcoming",
            icon: <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            key: "in_progress",
            label: "In Progress",
            detail: "Tracked as active remediation.",
            timestamp: rank === 3 ? report.updated_at : null,
            state: rank > 3 ? "completed" : rank === 3 ? "current" : "upcoming",
            icon: <Wrench className="h-3.5 w-3.5" aria-hidden="true" />,
          },
          {
            key: "resolved",
            label: "Resolved",
            detail: "Hazard marked resolved by platform administrators.",
            timestamp: rank === 4 ? report.resolved_at || report.updated_at : null,
            state: rank === 4 ? "completed" : "upcoming",
            icon:
              rank === 4 ? (
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Circle className="h-3.5 w-3.5" aria-hidden="true" />
              ),
          },
        ];

  return <TimelineList steps={fallbackSteps} />;
}

function TimelineList({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol aria-label="Report status timeline" className="relative">
      <span
        aria-hidden="true"
        className="absolute top-2 bottom-4 left-[9px] w-px bg-[var(--rule)]"
      />
      {steps.map((step) => (
        <li key={step.key} className="relative flex gap-3.5 pb-5 last:pb-0">
          <span
            className={cn(
              "relative z-10 mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-[1px] border",
              step.state === "completed" &&
                "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]",
              step.state === "current" &&
                "border-[var(--press)] bg-[var(--press)] text-white",
              step.state === "rejected" &&
                "border-[var(--press)] bg-[var(--sheet)] text-[var(--press)]",
              step.state === "upcoming" &&
                "border-[var(--rule-2)] bg-[var(--sheet)] text-[var(--ink-3)]"
            )}
          >
            {step.icon}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <p
                className={cn(
                  "text-[12.5px] font-semibold",
                  step.state === "upcoming" ? "text-[var(--ink-3)]" : "text-[var(--ink)]"
                )}
              >
                {step.label}
              </p>
              {step.timestamp && (
                <time
                  dateTime={step.timestamp}
                  className="font-mono text-[12px] text-[var(--ink-3)] tabular-nums"
                >
                  {formatDateTime(step.timestamp)}
                </time>
              )}
            </div>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--ink-3)]">{step.detail}</p>
            {step.actor && (
              <p className="mt-0.5 text-[12px] font-medium text-[var(--ink-3)]">
                Recorded by {step.actor}
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
