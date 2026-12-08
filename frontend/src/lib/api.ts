/* =========================================================
   Attendify – API layer
   Talks to the Spring Boot backend over REST.
   Throws ApiError({ status, message, errors }) with:
   400 validation · 401 unauthenticated · 403 forbidden
   404 not found · 409 conflict
   ========================================================= */

import {
  addDaysISO,
  fromISO,
  todayISO,
  type AttendanceFilters,
  type AttendanceRow,
  type AttendanceStatus,
  type ClassRow,
  type CollegeClass,
  type LoginResult,
  type Paged,
  type ReportFilters,
  type ReportResult,
  type ReportType,
  type SaveSessionPayload,
  type Student,
  type StudentRow,
  type StudentStats,
  type Subject,
  type SubjectRow,
  type Teacher,
  type TeacherRow,
  type TeacherStats,
  type User,
  type AdminStats,
  type CameraDetectionLogItem,
  type ConsentRecordItem,
  type MyPrivacyData,
  type Notice,
  type NoticePayload,
  type ParentAlertLogItem,
  type PrivacyAuditLogItem,
  type PrivacyComplaintItem,
  type PrivacyPolicyMetadata,
  type PrivacyRequestItem,
  type RetentionPolicyItem,
  type SecurityIncidentItem,
  type SmartAttendanceConfig,
  type SmartAttendanceStatus,
  type SmartEvaluateResponse,
  type StudentFaceItem,
  type TimeTableImportResponse,
  type TimeTableResponse,
} from "./types";

export class ApiError extends Error {
  status: number;
  errors?: string[];
  constructor(status: number, message: string, errors?: string[]) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

const delay = (ms?: number) =>
  new Promise<void>((r) => setTimeout(r, ms ?? 80 + Math.random() * 120));

function fail(status: number, message: string, errors?: string[]): never {
  throw new ApiError(status, message, errors);
}

const BASE = `${import.meta.env.VITE_API_URL ?? ""}/api`;

function authHeader(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(
  method: string,
  path: string,
  token: string | null,
  body?: unknown,
  query?: Record<string, string | number | undefined | null>,
): Promise<T> {
  const url = new URL(path, window.location.origin);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, String(v));
    }
  }
  let res: Response;
  try {
    res = await fetch(url.toString(), {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...authHeader(token),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    fail(0, "Unable to reach the server. Please try again.");
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const payload = (data ?? {}) as { status?: number; message?: string; errors?: string[] };
    fail(payload.status ?? res.status, payload.message ?? (res.statusText || "Request failed."), payload.errors);
  }
  return data as T;
}

const get = <T>(path: string, token: string | null, query?: Record<string, string | number | undefined | null>) =>
  request<T>("GET", path, token, undefined, query);
const post = <T>(path: string, token: string | null, body?: unknown) => request<T>("POST", path, token, body ?? {});
const put = <T>(path: string, token: string | null, body?: unknown) => request<T>("PUT", path, token, body ?? {});
const del = (path: string, token: string | null) => request<void>("DELETE", path, token);

export const api = {
  auth: {
    async login(email: string, password: string): Promise<LoginResult> {
      await delay(180);
      return post<LoginResult>(`${BASE}/auth/login`, null, { email, password });
    },
    async me(token: string | null): Promise<User> {
      return get<User>(`${BASE}/auth/me`, token);
    },
    async changePassword(token: string | null, current: string, next: string): Promise<User> {
      await delay();
      return post<User>(`${BASE}/auth/change-password`, token, { current, next });
    },
  },

  students: {
    async list(token: string | null): Promise<StudentRow[]> {
      await delay();
      return get<StudentRow[]>(`${BASE}/students`, token);
    },
    async get(token: string | null, id: string): Promise<Student> {
      return get<Student>(`${BASE}/students/${id}`, token);
    },
    async create(token: string | null, payload: Partial<Student> & { password: string }): Promise<Student> {
      await delay();
      return post<Student>(`${BASE}/students`, token, payload);
    },
    async update(token: string | null, id: string, payload: Partial<Student> & { password?: string }): Promise<Student> {
      await delay();
      return put<Student>(`${BASE}/students/${id}`, token, payload);
    },
    async remove(token: string | null, id: string): Promise<void> {
      await delay();
      await del(`${BASE}/students/${id}`, token);
    },
  },

  teachers: {
    async get(token: string | null, id: string): Promise<Teacher> {
      return get<Teacher>(`${BASE}/teachers/${id}`, token);
    },
    async list(token: string | null): Promise<TeacherRow[]> {
      await delay();
      return get<TeacherRow[]>(`${BASE}/teachers`, token);
    },
    async create(token: string | null, payload: Partial<Teacher> & { password: string }): Promise<Teacher> {
      await delay();
      return post<Teacher>(`${BASE}/teachers`, token, payload);
    },
    async update(token: string | null, id: string, payload: Partial<Teacher> & { password?: string }): Promise<Teacher> {
      await delay();
      return put<Teacher>(`${BASE}/teachers/${id}`, token, payload);
    },
    async remove(token: string | null, id: string): Promise<void> {
      await delay();
      await del(`${BASE}/teachers/${id}`, token);
    },
  },

  subjects: {
    async list(token: string | null): Promise<SubjectRow[]> {
      await delay();
      return get<SubjectRow[]>(`${BASE}/subjects`, token);
    },
    async create(token: string | null, payload: Partial<Subject>): Promise<Subject> {
      await delay();
      return post<Subject>(`${BASE}/subjects`, token, payload);
    },
    async update(token: string | null, id: string, payload: Partial<Subject>): Promise<Subject> {
      await delay();
      return put<Subject>(`${BASE}/subjects/${id}`, token, payload);
    },
    async remove(token: string | null, id: string): Promise<void> {
      await delay();
      await del(`${BASE}/subjects/${id}`, token);
    },
  },

  classes: {
    async list(token: string | null): Promise<ClassRow[]> {
      await delay();
      return get<ClassRow[]>(`${BASE}/classes`, token);
    },
    async create(token: string | null, payload: Partial<CollegeClass>): Promise<CollegeClass> {
      await delay();
      return post<CollegeClass>(`${BASE}/classes`, token, payload);
    },
    async update(token: string | null, id: string, payload: Partial<CollegeClass>): Promise<CollegeClass> {
      await delay();
      return put<CollegeClass>(`${BASE}/classes/${id}`, token, payload);
    },
    async remove(token: string | null, id: string): Promise<void> {
      await delay();
      await del(`${BASE}/classes/${id}`, token);
    },
  },

  attendance: {
    async getSession(token: string | null, classId: string, subjectId: string, date: string) {
      await delay();
      return get<{
        students: { id: string; enrollmentNo: string; name: string }[];
        existing: Record<string, { status: AttendanceStatus; recordId: string }>;
        editable: boolean;
      }>(`${BASE}/attendance/session`, token, { classId, subjectId, date });
    },

    async saveSession(token: string | null, payload: SaveSessionPayload): Promise<{ saved: number; updated: number }> {
      await delay(220);
      return post<{ saved: number; updated: number }>(`${BASE}/attendance`, token, payload);
    },

    async updateRecord(token: string | null, id: string, status: AttendanceStatus): Promise<AttendanceRow> {
      await delay();
      return put<AttendanceRow>(`${BASE}/attendance/${id}`, token, { status });
    },

    async query(token: string | null, filters: AttendanceFilters): Promise<Paged<AttendanceRow>> {
      await delay();
      return get<Paged<AttendanceRow>>(`${BASE}/attendance`, token, {
        classId: filters.classId,
        subjectId: filters.subjectId,
        studentId: filters.studentId,
        status: filters.status || undefined,
        from: filters.from,
        to: filters.to,
        query: filters.query,
        page: filters.page,
        size: filters.size,
      });
    },
  },

  reports: {
    async generate(token: string | null, type: ReportType, filters: ReportFilters): Promise<ReportResult> {
      await delay(200);
      const path = type === "low" ? `${BASE}/reports/low-attendance` : `${BASE}/reports/attendance`;
      return get<ReportResult>(path, token, {
        type,
        date: filters.date,
        month: filters.month,
        classId: filters.classId,
        subjectId: filters.subjectId,
        studentId: filters.studentId,
        from: filters.from,
        to: filters.to,
      });
    },
  },

  stats: {
    async admin(token: string | null): Promise<AdminStats> {
      await delay();
      return get<AdminStats>(`${BASE}/stats/admin`, token);
    },
    async teacher(token: string | null): Promise<TeacherStats> {
      await delay();
      return get<TeacherStats>(`${BASE}/stats/teacher`, token);
    },
    async student(token: string | null): Promise<StudentStats> {
      await delay();
      return get<StudentStats>(`${BASE}/stats/student`, token);
    },
  },

  system: {
    async resetDemo(token: string | null): Promise<void> {
      await delay(300);
      await post<void>(`${BASE}/system/reset-demo`, token);
    },
    async exportAll(token: string | null): Promise<{ date: string; count: number }> {
      return post<{ date: string; count: number }>(`${BASE}/system/export`, token);
    },
  },

  notices: {
    async list(token: string | null): Promise<Notice[]> {
      return get<Notice[]>(`${BASE}/notices`, token);
    },
    async create(token: string | null, payload: NoticePayload): Promise<Notice> {
      await delay();
      return post<Notice>(`${BASE}/notices`, token, payload);
    },
    async remove(token: string | null, id: string): Promise<void> {
      await delay();
      await del(`${BASE}/notices/${id}`, token);
    },
  },

  timetable: {
    async get(token: string | null, classId?: string): Promise<TimeTableResponse> {
      return get<TimeTableResponse>(`${BASE}/timetable`, token, classId ? { classId } : undefined);
    },
    async importCsv(
      token: string | null,
      file: File,
      classId?: string,
    ): Promise<TimeTableImportResponse> {
      const url = new URL(`${BASE}/timetable/import`, window.location.origin);
      if (classId) {
        url.searchParams.set("classId", classId);
      }
      const formData = new FormData();
      formData.append("file", file);
      let res: Response;
      try {
        res = await fetch(url.toString(), {
          method: "POST",
          headers: {
            Accept: "application/json",
            ...authHeader(token),
          },
          body: formData,
        });
      } catch {
        fail(0, "Unable to reach the server. Please try again.");
      }
      const text = await res.text();
      let data: unknown = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }
      if (!res.ok) {
        const err = (data as { message?: string; errors?: string[] } | null) ?? {};
        fail(res.status, err.message ?? `Request failed (${res.status})`, err.errors);
      }
      return data as TimeTableImportResponse;
    },
    async downloadCsv(token: string | null, classId?: string): Promise<void> {
      const url = new URL(`${BASE}/timetable/export`, window.location.origin);
      if (classId) {
        url.searchParams.set("classId", classId);
      }
      let res: Response;
      try {
        res = await fetch(url.toString(), {
          method: "GET",
          headers: {
            ...authHeader(token),
          },
        });
      } catch {
        fail(0, "Unable to reach the server. Please try again.");
      }
      if (!res.ok) {
        fail(res.status, `Failed to export timetable CSV (${res.status})`);
      }
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `timetable-${classId || "class"}.csv`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    },
  },

  smartAttendance: {
    async getConfig(token: string | null): Promise<SmartAttendanceConfig> {
      return get<SmartAttendanceConfig>(`${BASE}/smart-attendance/config`, token);
    },
    async updateConfig(
      token: string | null,
      payload: Partial<Omit<SmartAttendanceConfig, "id" | "twilioConfigured" | "updatedAt">>,
    ): Promise<SmartAttendanceConfig> {
      return put<SmartAttendanceConfig>(`${BASE}/smart-attendance/config`, token, payload);
    },
    async getStatus(
      token: string | null,
      classId?: string,
      date?: string,
    ): Promise<SmartAttendanceStatus> {
      return get<SmartAttendanceStatus>(`${BASE}/smart-attendance/status`, token, {
        classId,
        date,
      });
    },
    async getFaces(token: string | null, classId?: string): Promise<StudentFaceItem[]> {
      return get<StudentFaceItem[]>(`${BASE}/smart-attendance/faces`, token, { classId });
    },
    async enrollFace(
      token: string | null,
      studentId: string,
      descriptor: number[],
    ): Promise<StudentFaceItem> {
      return post<StudentFaceItem>(`${BASE}/smart-attendance/enroll/${studentId}`, token, {
        descriptor,
      });
    },
    async recordDetections(
      token: string | null,
      payload: {
        classId?: string;
        date?: string;
        slotIndex?: number;
        detections: { studentId: string; confidence: number }[];
      },
    ): Promise<CameraDetectionLogItem[]> {
      return post<CameraDetectionLogItem[]>(`${BASE}/smart-attendance/detect`, token, payload);
    },
    async evaluate(
      token: string | null,
      payload: {
        classId?: string;
        date?: string;
        slotIndex?: number;
        forceResend?: boolean;
      },
    ): Promise<SmartEvaluateResponse> {
      return post<SmartEvaluateResponse>(`${BASE}/smart-attendance/evaluate`, token, payload);
    },
    async getAlerts(
      token: string | null,
      classId?: string,
      date?: string,
    ): Promise<ParentAlertLogItem[]> {
      return get<ParentAlertLogItem[]>(`${BASE}/smart-attendance/alerts`, token, {
        classId,
        date,
      });
    },
  },

  privacy: {
    async getPolicy(): Promise<PrivacyPolicyMetadata> {
      return get<PrivacyPolicyMetadata>(`${BASE}/privacy/policy`, null);
    },
    async getMyData(token: string | null): Promise<MyPrivacyData> {
      return get<MyPrivacyData>(`${BASE}/privacy/my-data`, token);
    },
    async exportData(token: string | null, format: "JSON" | "CSV" = "JSON"): Promise<{ exportedAt: string; format: string; data: unknown }> {
      return post(`${BASE}/privacy/data-export?format=${encodeURIComponent(format)}`, token);
    },
    async grantConsent(token: string | null, purposeCode: string, noticeVersion?: string): Promise<ConsentRecordItem> {
      return post<ConsentRecordItem>(`${BASE}/privacy/consents`, token, { purposeCode, noticeVersion });
    },
    async withdrawConsent(token: string | null, purposeCode: string): Promise<ConsentRecordItem> {
      return post<ConsentRecordItem>(`${BASE}/privacy/consents/withdraw`, token, { purposeCode });
    },
    async createRequest(
      token: string | null,
      requestType: "ACCESS_EXPORT" | "CORRECTION" | "ERASURE",
      details?: Record<string, unknown>,
    ): Promise<PrivacyRequestItem> {
      return post<PrivacyRequestItem>(`${BASE}/privacy/requests`, token, { requestType, details });
    },
    async reviewRequest(
      token: string | null,
      id: string,
      status: PrivacyRequestItem["status"],
      resolutionNote?: string,
    ): Promise<PrivacyRequestItem> {
      return put<PrivacyRequestItem>(`${BASE}/admin/privacy/requests/${id}`, token, { status, resolutionNote });
    },
    async createComplaint(
      token: string | null,
      payload: { category: string; subject: string; description: string; attachmentRef?: string },
    ): Promise<PrivacyComplaintItem> {
      return post<PrivacyComplaintItem>(`${BASE}/privacy/complaints`, token, payload);
    },
    async respondComplaint(
      token: string | null,
      id: string,
      status: string,
      responseText: string,
    ): Promise<PrivacyComplaintItem> {
      return put<PrivacyComplaintItem>(`${BASE}/admin/privacy/complaints/${id}`, token, { status, responseText });
    },
    async getRetention(token: string | null): Promise<RetentionPolicyItem[]> {
      return get<RetentionPolicyItem[]>(`${BASE}/admin/privacy/retention`, token);
    },
    async updateRetention(
      token: string | null,
      payload: {
        dataCategory: string;
        retentionDays: number;
        legalBasis: string;
        autoDeleteEnabled: boolean;
        anonymizeOnExpiry: boolean;
      },
    ): Promise<RetentionPolicyItem> {
      return put<RetentionPolicyItem>(`${BASE}/admin/privacy/retention`, token, payload);
    },
    async runRetention(token: string | null): Promise<{ executedAt: string; cleanedRecords: number }> {
      return post(`${BASE}/admin/privacy/retention/run`, token);
    },
    async getIncidents(token: string | null): Promise<SecurityIncidentItem[]> {
      return get<SecurityIncidentItem[]>(`${BASE}/admin/security/incidents`, token);
    },
    async createIncident(
      token: string | null,
      payload: {
        title: string;
        severity: string;
        affectedCategories: string;
        affectedUserCount: number;
        containmentActions?: string;
      },
    ): Promise<SecurityIncidentItem> {
      return post<SecurityIncidentItem>(`${BASE}/admin/security/incidents`, token, payload);
    },
    async updateIncident(
      token: string | null,
      id: string,
      payload: {
        status?: string;
        containmentActions?: string;
        remediationDetails?: string;
        dpbNotified?: boolean;
        individualsNotified?: boolean;
      },
    ): Promise<SecurityIncidentItem> {
      return put<SecurityIncidentItem>(`${BASE}/admin/security/incidents/${id}`, token, payload);
    },
    async getAuditLogs(token: string | null): Promise<PrivacyAuditLogItem[]> {
      return get<PrivacyAuditLogItem[]>(`${BASE}/admin/privacy/audit-logs`, token);
    },
  },
};

export const lastNDays = (n: number): { from: string; to: string } => ({
  from: addDaysISO(todayISO(), -(n - 1)),
  to: todayISO(),
});

export { fromISO };
