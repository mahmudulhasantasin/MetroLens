import type { IssueType, ReportStatus, SeverityLevel, SeveritySource } from "./types";

export interface IssueCategoryMeta {
  value: IssueType;
  label: string;
  shortLabel: string;
  description: string;
  aiSupported: boolean;
  markerColor: string;
}

export const ISSUE_CATEGORIES: IssueCategoryMeta[] = [
  {
    value: "pothole",
    label: "Pothole / Road Damage",
    shortLabel: "Pothole",
    description: "Road surface craters, asphalt collapse, or deep wheel-track damage.",
    aiSupported: true,
    markerColor: "#0f766e",
  },
  {
    value: "waterlogging",
    label: "Waterlogging",
    shortLabel: "Waterlogging",
    description: "Standing stormwater, blocked drains, or flooded roadway sections.",
    aiSupported: false,
    markerColor: "#0284c7",
  },
  {
    value: "garbage",
    label: "Garbage / Waste",
    shortLabel: "Garbage",
    description: "Uncollected roadside waste piles, illegal dumping, or overflowing bins.",
    aiSupported: false,
    markerColor: "#d97706",
  },
  {
    value: "broken_streetlight",
    label: "Broken Streetlight",
    shortLabel: "Streetlight",
    description: "Unlit, flickering, or physically damaged public street lamps.",
    aiSupported: false,
    markerColor: "#ca8a04",
  },
  {
    value: "damaged_sidewalk",
    label: "Damaged Sidewalk",
    shortLabel: "Sidewalk",
    description: "Cracked pavement slabs, open utility pits, or obstructed footpaths.",
    aiSupported: false,
    markerColor: "#4f46e5",
  },
  {
    value: "road_sign_damage",
    label: "Road Sign Damage",
    shortLabel: "Road Sign",
    description: "Bent, missing, obscured, or unreadable traffic and street signage.",
    aiSupported: false,
    markerColor: "#e11d48",
  },
  {
    value: "other",
    label: "Other Civic Issues",
    shortLabel: "Other",
    description: "Any public infrastructure hazard not covered by the categories above.",
    aiSupported: false,
    markerColor: "#475569",
  },
];

export const ISSUE_CATEGORY_MAP: Record<IssueType, IssueCategoryMeta> = Object.fromEntries(
  ISSUE_CATEGORIES.map((c) => [c.value, c])
) as Record<IssueType, IssueCategoryMeta>;

export type BadgeTone = "neutral" | "amber" | "info" | "teal" | "emerald" | "rose" | "orange";

export interface StatusMeta {
  value: ReportStatus;
  label: string;
  description: string;
  tone: BadgeTone;
}

export const REPORT_STATUS_MAP: Record<ReportStatus, StatusMeta> = {
  pending: {
    value: "pending",
    label: "Submitted",
    description: "Awaiting initial moderator triage.",
    tone: "amber",
  },
  submitted: {
    value: "submitted",
    label: "Submitted",
    description: "Awaiting initial moderator triage.",
    tone: "amber",
  },
  under_review: {
    value: "under_review",
    label: "Under Review",
    description: "Moderator is inspecting submitted evidence.",
    tone: "info",
  },
  verified: {
    value: "verified",
    label: "Verified",
    description: "Confirmed hazard published to the public map.",
    tone: "teal",
  },
  in_progress: {
    value: "in_progress",
    label: "In Progress",
    description: "Active remediation underway.",
    tone: "orange",
  },
  resolved: {
    value: "resolved",
    label: "Resolved",
    description: "Hazard marked fixed and closed.",
    tone: "emerald",
  },
  rejected: {
    value: "rejected",
    label: "Rejected",
    description: "Did not meet verification criteria.",
    tone: "rose",
  },
};

export const SEVERITY_META: Record<SeverityLevel, { label: string; tone: BadgeTone }> = {
  low: { label: "Low", tone: "neutral" },
  medium: { label: "Medium", tone: "orange" },
  high: { label: "High", tone: "rose" },
};

export const SEVERITY_SOURCE_LABELS: Record<SeveritySource, string> = {
  heuristic_bbox: "Heuristic bbox",
  user_provided: "User provided",
  admin_verified: "Admin verified",
};
