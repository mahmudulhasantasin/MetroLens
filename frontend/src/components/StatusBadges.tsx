"use client";

import React from "react";
import { useLocale } from "@/components/LocaleProvider";
import { Badge } from "@/components/ui/Badge";
import {
  REPORT_STATUS_MAP,
  SEVERITY_META,
  SEVERITY_SOURCE_LABELS,
  type BadgeTone,
} from "@/lib/constants";
import type { IssueType, PriorityInfo, PriorityLevel, ReportStatus, SeverityLevel, SeveritySource } from "@/lib/types";

const PRIORITY_TONES: Record<PriorityLevel, BadgeTone> = {
  low: "neutral",
  medium: "info",
  high: "orange",
  critical: "rose",
};

export function StatusBadge({ status }: { status: ReportStatus }) {
  const { t } = useLocale();
  const meta = REPORT_STATUS_MAP[status];
  const label = t.statuses[status] ?? meta?.label ?? status.replace(/_/g, " ");
  return <Badge tone={meta?.tone ?? "neutral"}>{label}</Badge>;
}

export function SeverityBadge({ severity, source }: { severity: SeverityLevel; source: SeveritySource }) {
  const { t } = useLocale();
  const sev = SEVERITY_META[severity] ?? { label: severity, tone: "neutral" as const };
  const sourceLabel = SEVERITY_SOURCE_LABELS[source] ?? source;
  return (
    <Badge tone={sev.tone}>
      <span>{t.severities[severity] ?? sev.label}</span>
      <span className="font-normal opacity-80">({sourceLabel})</span>
    </Badge>
  );
}

export function IssueTypeBadge({ issueType }: { issueType: IssueType }) {
  const { t } = useLocale();
  return <Badge tone="neutral">{t.categories[issueType] ?? issueType.replace(/_/g, " ")}</Badge>;
}

export function PriorityBadge({ priority }: { priority: PriorityInfo }) {
  const { t } = useLocale();
  return (
    <Badge tone={PRIORITY_TONES[priority.level] ?? "neutral"}>
      <span>{t.priorities[priority.level]}</span>
      <span className="font-mono-data font-normal opacity-80">{priority.score}/100</span>
    </Badge>
  );
}
