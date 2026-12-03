export type UserRole = "citizen" | "admin";
export type IssueType = "pothole" | "garbage" | "waterlogging" | "other";
export type LocationSource = "gps" | "manual";
export type SeverityLevel = "low" | "medium" | "high";
export type SeveritySource = "heuristic_bbox" | "user_provided" | "admin_verified";
export type ReportStatus = "pending" | "under_review" | "verified" | "resolved" | "rejected";

export interface AuthVerifyResponse {
  user_id: string;
  email: string | null;
  full_name: string | null;
  role: UserRole;
}

export interface BoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DetectionItem {
  class_name: string;
  confidence: number;
  bbox: BoundingBox;
}

export interface PotholeDetectionResponse {
  success: boolean;
  detection_log_id: string;
  model: string;
  model_version: string;
  inference_time_ms: number;
  image_width: number;
  image_height: number;
  heuristic_severity: SeverityLevel | null;
  severity_note: string;
  detections: DetectionItem[];
}

export interface ReportDetail {
  id: string;
  user_id: string;
  issue_type: IssueType;
  description: string;
  image_url: string | null;
  latitude: number;
  longitude: number;
  location_source: LocationSource;
  ai_detected: boolean;
  user_confirmed_ai: boolean | null;
  ai_confidence: number | null;
  bounding_boxes: DetectionItem[];
  severity: SeverityLevel;
  severity_source: SeveritySource;
  status: ReportStatus;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportSummaryCounts {
  total: number;
  pending: number;
  under_review: number;
  verified: number;
  resolved: number;
  rejected: number;
}

export interface MyReportsResponse {
  items: ReportDetail[];
  total: number;
  page: number;
  page_size: number;
  summary: ReportSummaryCounts;
}

export interface PublicReportItem {
  id: string;
  issue_type: IssueType;
  description: string;
  latitude: number;
  longitude: number;
  ai_detected: boolean;
  ai_confidence: number | null;
  severity: SeverityLevel;
  severity_source: SeveritySource;
  status: "verified" | "resolved";
  created_at: string;
  updated_at: string;
}

export interface PublicReportsResponse {
  items: PublicReportItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface PublicStatsResponse {
  total_reports: number;
  verified_reports: number;
  resolved_reports: number;
}

export interface AdminReportsResponse {
  items: ReportDetail[];
  total: number;
  page: number;
  page_size: number;
}

export interface AdminAnalyticsResponse {
  reports_by_status: Record<string, number>;
  reports_by_issue_type: Record<string, number>;
  ai_metrics: {
    total_inferences: number;
    avg_inference_time_ms: number | null;
    ai_detected_reports: number;
    user_confirmed_ai_reports: number;
  };
  daily_counts: Array<{ date: string; count: number }>;
}
