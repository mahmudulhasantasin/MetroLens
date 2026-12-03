import type {
  AdminAnalyticsResponse,
  AdminReportsResponse,
  AuthVerifyResponse,
  MyReportsResponse,
  PotholeDetectionResponse,
  PublicReportsResponse,
  PublicStatsResponse,
  ReportDetail,
  ReportStatus,
  SeverityLevel,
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
  options: RequestInit & { token?: string; timeoutMs?: number } = {}
): Promise<T> {
  const { token, timeoutMs = 45000, headers, ...rest } = options;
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
    const text = await res.text();
    const parsed = text ? JSON.parse(text) : {};
    if (!res.ok) {
      const errObj = parsed?.error;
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

  getPublicReports(params: { issue_type?: string; status?: string; page?: number; page_size?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.issue_type) qs.set("issue_type", params.issue_type);
    if (params.status) qs.set("status", params.status);
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    const q = qs.toString();
    return requestJson<PublicReportsResponse>(`/api/v1/reports/public${q ? `?${q}` : ""}`, {
      method: "GET",
    });
  },

  detectPotholes(token: string, file: File) {
    const form = new FormData();
    form.append("file", file);
    return requestJson<PotholeDetectionResponse>("/api/v1/detection/potholes", {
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

  getMyReports(token: string, params: { status?: string; issue_type?: string; page?: number } = {}) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.issue_type) qs.set("issue_type", params.issue_type);
    if (params.page) qs.set("page", String(params.page));
    const q = qs.toString();
    return requestJson<MyReportsResponse>(`/api/v1/reports/me${q ? `?${q}` : ""}`, {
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

  updatePendingReport(
    token: string,
    reportId: string,
    body: {
      description?: string;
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
    params: { status?: string; issue_type?: string; ai_detected?: string; search?: string; page?: number } = {}
  ) {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.issue_type) qs.set("issue_type", params.issue_type);
    if (params.ai_detected) qs.set("ai_detected", params.ai_detected);
    if (params.search) qs.set("search", params.search);
    if (params.page) qs.set("page", String(params.page));
    const q = qs.toString();
    return requestJson<AdminReportsResponse>(`/api/v1/admin/reports${q ? `?${q}` : ""}`, {
      method: "GET",
      token,
    });
  },

  updateAdminReportStatus(
    token: string,
    reportId: string,
    body: { status: ReportStatus; admin_notes?: string; severity?: SeverityLevel }
  ) {
    return requestJson<ReportDetail>(`/api/v1/admin/reports/${reportId}/status`, {
      method: "PATCH",
      token,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  getAdminAnalytics(token: string) {
    return requestJson<AdminAnalyticsResponse>("/api/v1/admin/analytics", {
      method: "GET",
      token,
    });
  },
};
