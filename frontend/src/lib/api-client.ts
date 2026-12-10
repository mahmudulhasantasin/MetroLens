import { getSupabaseBrowserClient } from "./supabase";
import type {
  AdminAnalyticsResponse,
  AdminReportsResponse,
  AreaHealthResponse,
  AuthVerifyResponse,
  CommunityVerificationResponse,
  ContributionSummary,
  DuplicateCheckResponse,
  IssueType,
  MyReportsResponse,
  NotificationItem,
  NotificationsResponse,
  PotholeDetectionResponse,
  PublicConfigResponse,
  PublicReportItem,
  PublicReportsResponse,
  PublicStatsResponse,
  ReportDetail,
  ReportStatus,
  SeverityLevel,
  StatusHistoryItem,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { token?: string; timeoutMs?: number; _retried?: boolean } = {}
): Promise<T> {
  const { token, timeoutMs = 45000, headers, _retried = false, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const reqHeaders = new Headers(headers);
  if (token) {
    reqHeaders.set("Authorization", `Bearer ${token}`);
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: reqHeaders,
      signal: controller.signal,
    });

    if (res.status === 401 && token && !_retried && typeof window !== "undefined") {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data } = await supabase.auth.refreshSession();
        const nextToken = data.session?.access_token;
        if (nextToken && nextToken !== token) {
          clearTimeout(timer);
          return requestJson<T>(path, { ...options, token: nextToken, _retried: true });
        }
      } catch {
        // Fall through to normal 401 handling if session refresh fails.
      }
    }

    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    if (text) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        if (!res.ok) {
          throw new ApiClientError(
            res.status,
            `HTTP_${res.status}`,
            `Request failed with status ${res.status}`
          );
        }
        throw new ApiClientError(
          res.status,
          "INVALID_RESPONSE",
          "Backend returned a non-JSON response."
        );
      }
    }

    if (!res.ok) {
      const errObj = parsed?.error as { code?: string; message?: string } | undefined;
      throw new ApiClientError(
        res.status,
        errObj?.code ?? `HTTP_${res.status}`,
        errObj?.message ?? `Request failed with status ${res.status}`
      );
    }
    return parsed as T;
  } catch (err) {
    if (err instanceof ApiClientError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        504,
        "REQUEST_TIMEOUT",
        "Backend request timed out. If the server is waking from Render idle sleep, please retry in ~30 seconds."
      );
    }
    throw new ApiClientError(
      503,
      "NETWORK_ERROR",
      "Could not reach the MetroLens backend API. Verify NEXT_PUBLIC_API_BASE_URL or retry shortly."
    );
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  pingHealth() {
    return requestJson<{ status: string; service: string }>("/health", {
      method: "GET",
      timeoutMs: 25000,
    });
  },

  getConfig() {
    return requestJson<PublicConfigResponse>("/api/v1/config", {
      method: "GET",
      timeoutMs: 15000,
    });
  },

  verifyAuth(token: string) {
    return requestJson<AuthVerifyResponse>("/api/v1/auth/verify", {
      method: "POST",
      token,
      timeoutMs: 45000,
    });
  },

  getPublicStats() {
    return requestJson<PublicStatsResponse>("/api/v1/public/stats", { method: "GET" });
  },

  getAreaHealth() {
    return requestJson<AreaHealthResponse>("/api/v1/public/area-health", { method: "GET" });
  },

  getPublicReports(
    params: {
      issue_type?: string;
      status?: string;
      severity?: string;
      search?: string;
      lat?: number;
      lng?: number;
      radius_km?: number;
      page?: number;
      page_size?: number;
    } = {},
    token?: string | null
  ) {
    const qs = new URLSearchParams();
    if (params.issue_type) qs.set("issue_type", params.issue_type);
    if (params.status) qs.set("status", params.status);
    if (params.severity) qs.set("severity", params.severity);
    if (params.search) qs.set("search", params.search);
    if (params.lat !== undefined) qs.set("lat", String(params.lat));
    if (params.lng !== undefined) qs.set("lng", String(params.lng));
    if (params.radius_km !== undefined) qs.set("radius_km", String(params.radius_km));
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    const q = qs.toString();
    return requestJson<PublicReportsResponse>(`/api/v1/reports/public${q ? `?${q}` : ""}`, {
      method: "GET",
      token: token ?? undefined,
    });
  },

  checkDuplicates(
    token: string,
    params: { issue_type: string; lat: number; lng: number; radius_m?: number }
  ) {
    const qs = new URLSearchParams({
      issue_type: params.issue_type,
      lat: String(params.lat),
      lng: String(params.lng),
    });
    if (params.radius_m) qs.set("radius_m", String(params.radius_m));
    return requestJson<DuplicateCheckResponse>(`/api/v1/reports/check-duplicates?${qs.toString()}`, {
      method: "GET",
      token,
    });
  },

  verifyPublicReport(token: string, reportId: string) {
    return requestJson<CommunityVerificationResponse>(`/api/v1/reports/${reportId}/verify`, {
      method: "POST",
      token,
    });
  },

  unverifyPublicReport(token: string, reportId: string) {
    return requestJson<CommunityVerificationResponse>(`/api/v1/reports/${reportId}/verify`, {
      method: "DELETE",
      token,
    });
  },

  getNotifications(token: string) {
    return requestJson<NotificationsResponse>("/api/v1/notifications", {
      method: "GET",
      token,
    });
  },

  markNotificationRead(token: string, notificationId: string) {
    return requestJson<NotificationItem>(`/api/v1/notifications/${notificationId}/read`, {
      method: "PATCH",
      token,
    });
  },

  markAllNotificationsRead(token: string) {
    return requestJson<{ marked_read: number }>("/api/v1/notifications/read-all", {
      method: "POST",
      token,
    });
  },

  detectPotholes(token: string, file: File, issueType: IssueType = "pothole") {
    const form = new FormData();
    form.append("file", file);
    form.append("issue_type", issueType);
    return requestJson<PotholeDetectionResponse>("/api/v1/detection/screen", {
      method: "POST",
      token,
      body: form,
      timeoutMs: 90000,
    });
  },

  submitReport(token: string, formData: FormData) {
    return requestJson<ReportDetail>("/api/v1/reports", {
      method: "POST",
      token,
      body: formData,
      timeoutMs: 45000,
    });
  },

  getMyReports(
    token: string,
    params: { status?: string; issue_type?: string; search?: string; page?: number; page_size?: number } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.issue_type) qs.set("issue_type", params.issue_type);
    if (params.search) qs.set("search", params.search);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    const q = qs.toString();
    return requestJson<MyReportsResponse>(`/api/v1/reports/me${q ? `?${q}` : ""}`, {
      method: "GET",
      token,
    });
  },

  getMyContributions(token: string) {
    return requestJson<ContributionSummary>("/api/v1/me/contributions", {
      method: "GET",
      token,
    });
  },

  getReportById(token: string, reportId: string) {
    return requestJson<ReportDetail>(`/api/v1/reports/${reportId}`, {
      method: "GET",
      token,
    });
  },

  getPublicReportById(reportId: string, token?: string | null) {
    return requestJson<PublicReportItem>(`/api/v1/reports/public/${reportId}`, {
      method: "GET",
      token: token ?? undefined,
    });
  },

  getReportHistory(token: string, reportId: string) {
    return requestJson<StatusHistoryItem[]>(`/api/v1/reports/${reportId}/history`, {
      method: "GET",
      token,
    });
  },

  updatePendingReport(
    token: string,
    reportId: string,
    body: {
      description?: string;
      area_name?: string;
      latitude?: number;
      longitude?: number;
      location_source?: "gps" | "manual";
      severity?: SeverityLevel;
    }
  ) {
    return requestJson<ReportDetail>(`/api/v1/reports/${reportId}`, {
      method: "PATCH",
      token,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  getAdminReports(
    token: string,
    params: {
      status?: string;
      issue_type?: string;
      severity?: string;
      ai_detected?: string;
      search?: string;
      page?: number;
      page_size?: number;
    } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.issue_type) qs.set("issue_type", params.issue_type);
    if (params.severity) qs.set("severity", params.severity);
    if (params.ai_detected) qs.set("ai_detected", params.ai_detected);
    if (params.search) qs.set("search", params.search);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    const q = qs.toString();
    return requestJson<AdminReportsResponse>(`/api/v1/admin/reports${q ? `?${q}` : ""}`, {
      method: "GET",
      token,
    });
  },

  updateAdminReportStatus(
    token: string,
    reportId: string,
    body: { status: ReportStatus; admin_notes?: string; reason?: string; severity?: SeverityLevel }
  ) {
    return requestJson<ReportDetail>(`/api/v1/admin/reports/${reportId}/status`, {
      method: "PATCH",
      token,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  uploadResolutionEvidence(token: string, reportId: string, formData: FormData) {
    return requestJson<ReportDetail>(`/api/v1/admin/reports/${reportId}/resolution-evidence`, {
      method: "POST",
      token,
      body: formData,
      timeoutMs: 45000,
    });
  },

  getAdminAnalytics(token: string) {
    return requestJson<AdminAnalyticsResponse>("/api/v1/admin/analytics", {
      method: "GET",
      token,
    });
  },
};
