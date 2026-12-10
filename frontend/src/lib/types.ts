export type UserRole = "citizen" | "admin";

export type IssueType =
  | "pothole"
  | "waterlogging"
  | "garbage"
  | "broken_streetlight"
  | "damaged_sidewalk"
  | "road_sign_damage"
  | "other";

export type LocationSource = "gps" | "manual";
export type SeverityLevel = "low" | "medium" | "high";
export type SeveritySource = "heuristic_bbox" | "user_provided" | "admin_verified";
export type ReportStatus =
  | "pending"
  | "submitted"
  | "under_review"
  | "verified"
  | "in_progress"
  | "resolved"
  | "rejected";

export type PriorityLevel = "low" | "medium" | "high" | "critical";

export interface PriorityInfo {
  score: number;
  level: PriorityLevel;
  source: "rule_based";
  reasons: string[];
}

export type JurisdictionCode = "dncc" | "dscc" | "unknown";

export interface JurisdictionInfo {
  code: JurisdictionCode;
  label_en: string;
  label_bn: string;
}

export interface DepartmentInfo {
  code: string;
  label_en: string;
  label_bn: string;
  source: "rule_based";
}

export interface PublicConfigResponse {
  ai_screening_enabled: boolean;
}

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
  provider?: "onnx" | "gemini";
  model: string;
  model_version: string;
  inference_time_ms: number;
  image_width: number;
  image_height: number;
  suggested_issue_type?: IssueType | null;
  advisory_summary?: string | null;
  heuristic_severity: SeverityLevel | null;
  severity_note: string;
  detections: DetectionItem[];
}

export interface StatusHistoryItem {
  id: string;
  previous_status: string;
  new_status: string;
  changed_by: string | null;
  changed_by_label: string;
  reason: string | null;
  created_at: string;
}

export interface ReportDetail {
  id: string;
  user_id: string;
  issue_type: IssueType;
  description: string;
  area_name?: string | null;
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
  resolution_image_url?: string | null;
  resolution_notes?: string | null;
  resolved_by?: string | null;
  resolved_at?: string | null;
  verification_count?: number;
  viewer_verified?: boolean;
  priority?: PriorityInfo | null;
  jurisdiction?: JurisdictionInfo | null;
  assigned_department?: DepartmentInfo | null;
  status_history?: StatusHistoryItem[];
  created_at: string;
  updated_at: string;
}

export interface ReportSummaryCounts {
  total: number;
  pending: number;
  under_review: number;
  verified: number;
  in_progress?: number;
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
  area_name?: string | null;
  latitude: number;
  longitude: number;
  distance_km?: number | null;
  ai_detected: boolean;
  ai_confidence: number | null;
  severity: SeverityLevel;
  severity_source: SeveritySource;
  status: "verified" | "in_progress" | "resolved";
  verification_count?: number;
  viewer_verified?: boolean;
  priority?: PriorityInfo | null;
  jurisdiction?: JurisdictionInfo | null;
  assigned_department?: DepartmentInfo | null;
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

export interface DuplicateReportMatch {
  id: string;
  issue_type: IssueType;
  status: ReportStatus;
  severity: SeverityLevel;
  area_name?: string | null;
  description_excerpt: string;
  distance_meters: number;
  created_at: string;
}

export interface DuplicateCheckResponse {
  matches: DuplicateReportMatch[];
  pending_nearby_count?: number;
  radius_meters: number;
}

export interface CommunityVerificationResponse {
  report_id: string;
  verification_count: number;
  viewer_verified: boolean;
}

export interface AreaHealthItem {
  area_name: string;
  total_approved: number;
  active_issues: number;
  resolved_issues: number;
  high_severity_active: number;
  resolution_rate_pct: number;
  health_label: "Healthy" | "Watch" | "Needs Attention";
}

export interface AreaHealthResponse {
  items: AreaHealthItem[];
  methodology: string;
  disclaimer: string;
}

export interface NotificationItem {
  id: string;
  report_id: string;
  title: string;
  message: string;
  previous_status?: string | null;
  new_status: string;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  unread_count: number;
  total: number;
}

export interface AdminReportsResponse {
  items: ReportDetail[];
  total: number;
  page: number;
  page_size: number;
}

export interface AreaDistributionItem {
  area_name: string;
  total: number;
  unresolved: number;
}

export interface RecentActivityItem {
  id: string;
  issue_type: IssueType;
  status: ReportStatus;
  severity: SeverityLevel;
  area_name?: string | null;
  description: string;
  updated_at: string;
}

export interface AdminAnalyticsResponse {
  total_reports: number;
  reports_by_status: Record<string, number>;
  reports_by_issue_type: Record<string, number>;
  reports_by_severity: Record<string, number>;
  area_distribution: AreaDistributionItem[];
  recent_activity: RecentActivityItem[];
  ai_metrics: {
    total_inferences: number;
    avg_inference_time_ms: number | null;
    ai_detected_reports: number;
    user_confirmed_ai_reports: number;
  };
  daily_counts: Array<{ date: string; count: number }>;
}

export interface ContributionBreakdownItem {
  key: "submitted" | "verified" | "confirmations" | string;
  label_en: string;
  label_bn: string;
  count: number;
  points_each: number;
  points: number;
}

export interface ContributionBadge {
  code: string;
  label_en: string;
  label_bn: string;
  description_en: string;
  description_bn: string;
  earned: boolean;
}

export interface ContributionLevel {
  code: string;
  label_en: string;
  label_bn: string;
  min_points: number;
}

export interface ContributionSummary {
  points: number;
  level: ContributionLevel;
  next_level: ContributionLevel | null;
  points_to_next_level: number | null;
  progress_pct: number;
  breakdown: ContributionBreakdownItem[];
  badges: ContributionBadge[];
  award_rules: Record<string, number>;
  disclaimer_en: string;
  disclaimer_bn: string;
}
