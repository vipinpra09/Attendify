import type { Hono } from "hono";
import type { Pool } from "pg";
import { ApiError, currentUser } from "./auth";

const DEFAULT_INST = "default_inst";
const NOTICE_VERSION = "2025.1";

const PURPOSES = [
  {
    purposeCode: "CORE_ACADEMIC_ATTENDANCE",
    title: "Core Academic Attendance & Timetable",
    description: "Recording class attendance, computing 75% eligibility, and maintaining institutional academic registers.",
    lawfulBasis: "INSTITUTIONAL_OBLIGATION",
    optional: false,
    noticeVersion: NOTICE_VERSION,
  },
  {
    purposeCode: "AI_CAMERA_ATTENDANCE",
    title: "AI Camera Facial Recognition Attendance",
    description: "Optional client-side facial descriptor matching during scheduled lecture slots to mark attendance.",
    lawfulBasis: "CONSENT",
    optional: true,
    noticeVersion: NOTICE_VERSION,
  },
  {
    purposeCode: "PARENT_SMS_CALL_ALERTS",
    title: "Automated Parent SMS & Voice Call Alerts",
    description: "Dispatching absence notifications to registered parent/guardian phone numbers when undetected.",
    lawfulBasis: "CONSENT",
    optional: true,
    noticeVersion: NOTICE_VERSION,
  },
  {
    purposeCode: "ANALYTICS_IMPROVEMENT",
    title: "Attendance Analytics & Risk Insights",
    description: "Aggregated trend reporting to identify low-attendance risk early.",
    lawfulBasis: "CONSENT",
    optional: true,
    noticeVersion: NOTICE_VERSION,
  },
  {
    purposeCode: "GUARDIAN_VERIFIED_CONSENT",
    title: "Verifiable Parent/Guardian Consent (Under 18)",
    description: "Required for students under 18 years before optional biometric or parent-alert processing.",
    lawfulBasis: "CONSENT",
    optional: true,
    noticeVersion: NOTICE_VERSION,
  },
];

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isAdminRole(role: string): boolean {
  return role === "ADMIN" || role === "INSTITUTION_ADMIN" || role === "SUPER_ADMIN";
}

function requireAdminRole(c: any) {
  const user = currentUser(c);
  if (!isAdminRole(user.role)) {
    throw new ApiError(403, "Administrator access required.");
  }
  return user;
}

async function logAudit(
  pool: Pool,
  instId: string,
  user: { userId: string; role: string },
  action: string,
  targetType: string,
  targetId: string,
  details: string
) {
  await pool.query(
    `INSERT INTO privacy_audit_logs (id, institution_id, actor_user_id, actor_role, action, target_type, target_id, details, created_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
    [uid("aud"), instId || DEFAULT_INST, user.userId, user.role, action, targetType, targetId, details]
  );
}

export function registerPrivacyRoutes(app: Hono, pool: Pool, requireAuth: any) {
  app.get("/api/privacy/policy", (c) => {
    return c.json({
      dataFiduciaryName: process.env.PRIVACY_FIDUCIARY_NAME || "[Institution / Data Fiduciary Name]",
      dataFiduciaryAddress: process.env.PRIVACY_FIDUCIARY_ADDRESS || "[Institution Registered Address]",
      grievanceOfficerName: process.env.PRIVACY_GRIEVANCE_OFFICER_NAME || "[Grievance Officer Name]",
      grievanceOfficerEmail: process.env.PRIVACY_GRIEVANCE_OFFICER_EMAIL || "[grievance@institution.edu]",
      noticeVersion: NOTICE_VERSION,
      legalFrameworkNote:
        "Aligned with India's Digital Personal Data Protection Act, 2023 (Act No. 22 of 2023) and the Digital Personal Data Protection Rules, 2025 (notified 14 Nov 2025, phased commencement). Institution-specific fields must be configured before production sign-off.",
      purposes: PURPOSES,
      processors: [
        { name: "Vercel", role: "Frontend Hosting & CDN", data: "Web assets, request metadata" },
        { name: "Neon / Render PostgreSQL", role: "Database & Serverless Hosting", data: "Encrypted/stored academic & privacy records" },
        { name: "Twilio (Optional)", role: "SMS & Voice Call Gateway", data: "Parent phone number and absence alert text when enabled" },
        { name: "Client-Side Face-API", role: "On-Device Facial Descriptor Extraction", data: "Runs in browser; raw video frames are not uploaded to external AI APIs" },
      ],
    });
  });

  app.get("/api/privacy/my-data", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const uRes = await pool.query("SELECT id, name, email, role, person_id, institution_id FROM users WHERE id = $1", [
      authUser.userId,
    ]);
    const u = uRes.rows[0];
    if (!u) throw new ApiError(404, "User not found.");
    const instId = u.institution_id || DEFAULT_INST;

    const profile: Record<string, any> = {};
    const attendanceSummary: Record<string, any> = {};
    let cameraDetectionCount = 0;

    if (u.role === "STUDENT" && u.person_id) {
      const sRes = await pool.query(
        `SELECT enrollment_no, phone, branch, semester, section, parent_name, parent_phone,
                parent_alert_channel, face_descriptor_json, is_minor, guardian_name
         FROM students WHERE id = $1`,
        [u.person_id]
      );
      if (sRes.rows[0]) {
        const s = sRes.rows[0];
        profile.enrollmentNo = s.enrollment_no;
        profile.phone = s.phone;
        profile.branch = s.branch;
        profile.semester = s.semester;
        profile.section = s.section;
        profile.parentName = s.parent_name;
        profile.parentPhone = s.parent_phone;
        profile.parentAlertChannel = s.parent_alert_channel || "BOTH";
        profile.faceEnrolled = Boolean(s.face_descriptor_json && String(s.face_descriptor_json).trim().length > 2);
        profile.isMinor = Boolean(s.is_minor);
        profile.guardianName = s.guardian_name;
      }
      const attRes = await pool.query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'PRESENT')::int AS present
         FROM attendance_records WHERE student_id = $1`,
        [u.person_id]
      );
      const total = Number(attRes.rows[0]?.total ?? 0);
      const present = Number(attRes.rows[0]?.present ?? 0);
      attendanceSummary.totalClasses = total;
      attendanceSummary.present = present;
      attendanceSummary.absent = Math.max(0, total - present);
      attendanceSummary.percent = total === 0 ? null : Math.round((present * 1000) / total) / 10;

      const camRes = await pool.query("SELECT COUNT(*)::int AS cnt FROM camera_detection_logs WHERE student_id = $1", [
        u.person_id,
      ]);
      cameraDetectionCount = Number(camRes.rows[0]?.cnt ?? 0);
    } else if (u.role === "TEACHER" && u.person_id) {
      const tRes = await pool.query("SELECT department, phone, employee_code FROM teachers WHERE id = $1", [u.person_id]);
      if (tRes.rows[0]) {
        profile.department = tRes.rows[0].department;
        profile.phone = tRes.rows[0].phone;
        profile.employeeCode = tRes.rows[0].employee_code;
      }
    }

    const [consents, requests, complaints] = await Promise.all([
      pool.query("SELECT * FROM consent_records WHERE user_id = $1 ORDER BY updated_at DESC", [u.id]),
      isAdminRole(u.role)
        ? pool.query("SELECT * FROM privacy_requests WHERE institution_id = $1 ORDER BY created_at DESC", [instId])
        : pool.query("SELECT * FROM privacy_requests WHERE user_id = $1 ORDER BY created_at DESC", [u.id]),
      isAdminRole(u.role)
        ? pool.query("SELECT * FROM privacy_complaints WHERE institution_id = $1 ORDER BY created_at DESC", [instId])
        : pool.query("SELECT * FROM privacy_complaints WHERE user_id = $1 ORDER BY created_at DESC", [u.id]),
    ]);

    return c.json({
      userId: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      institutionId: instId,
      personId: u.person_id,
      profile,
      attendanceSummary,
      cameraDetectionCount,
      consents: consents.rows.map(mapConsent),
      requests: requests.rows.map(mapRequest),
      complaints: complaints.rows.map(mapComplaint),
    });
  });

  app.post("/api/privacy/data-export", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const format = (c.req.query("format") || "JSON").toUpperCase();
    const uRes = await pool.query("SELECT id, name, email, role, person_id, institution_id FROM users WHERE id = $1", [
      authUser.userId,
    ]);
    const u = uRes.rows[0];
    if (!u) throw new ApiError(404, "User not found.");
    const instId = u.institution_id || DEFAULT_INST;
    await logAudit(pool, instId, authUser, "DATA_EXPORT", "USER", u.id, `Exported personal data in ${format}`);

    const [consents, requests] = await Promise.all([
      pool.query("SELECT * FROM consent_records WHERE user_id = $1 ORDER BY updated_at DESC", [u.id]),
      pool.query("SELECT * FROM privacy_requests WHERE user_id = $1 ORDER BY created_at DESC", [u.id]),
    ]);

    return c.json({
      exportedAt: new Date().toISOString(),
      format,
      data: {
        userId: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        institutionId: instId,
        consents: consents.rows.map(mapConsent),
        requests: requests.rows.map(mapRequest),
      },
    });
  });

  app.get("/api/privacy/consents", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const { rows } = await pool.query("SELECT * FROM consent_records WHERE user_id = $1 ORDER BY updated_at DESC", [
      authUser.userId,
    ]);
    return c.json(rows.map(mapConsent));
  });

  app.post("/api/privacy/consents", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const body = await c.req.json<{ purposeCode?: string; noticeVersion?: string }>();
    const purpose = PURPOSES.find((p) => p.purposeCode === body.purposeCode);
    if (!purpose) throw new ApiError(400, `Unknown purpose code: ${body.purposeCode}`);
    if (!purpose.optional) {
      throw new ApiError(400, "Core academic attendance operates under institutional obligation, not optional consent.");
    }

    const uRes = await pool.query("SELECT institution_id FROM users WHERE id = $1", [authUser.userId]);
    const instId = uRes.rows[0]?.institution_id || DEFAULT_INST;
    const id = uid("con");

    const { rows } = await pool.query(
      `INSERT INTO consent_records (id, user_id, institution_id, purpose_code, purpose_title, notice_version, lawful_basis, status, granted_at, withdrawn_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'GRANTED',NOW(),NULL,NOW())
       ON CONFLICT (user_id, purpose_code)
       DO UPDATE SET purpose_title = EXCLUDED.purpose_title, notice_version = EXCLUDED.notice_version,
                     status = 'GRANTED', granted_at = NOW(), withdrawn_at = NULL, updated_at = NOW()
       RETURNING *`,
      [id, authUser.userId, instId, purpose.purposeCode, purpose.title, body.noticeVersion || NOTICE_VERSION, purpose.lawfulBasis]
    );
    await logAudit(pool, instId, authUser, "CONSENT_GRANTED", "CONSENT", rows[0].id, purpose.purposeCode);
    return c.json(mapConsent(rows[0]));
  });

  app.post("/api/privacy/consents/withdraw", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const body = await c.req.json<{ purposeCode?: string }>();
    const purpose = PURPOSES.find((p) => p.purposeCode === body.purposeCode);
    if (!purpose) throw new ApiError(400, `Unknown purpose code: ${body.purposeCode}`);

    const uRes = await pool.query("SELECT institution_id, person_id FROM users WHERE id = $1", [authUser.userId]);
    const instId = uRes.rows[0]?.institution_id || DEFAULT_INST;
    const personId = uRes.rows[0]?.person_id;

    const { rows } = await pool.query(
      `INSERT INTO consent_records (id, user_id, institution_id, purpose_code, purpose_title, notice_version, lawful_basis, status, withdrawn_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'WITHDRAWN',NOW(),NOW())
       ON CONFLICT (user_id, purpose_code)
       DO UPDATE SET status = 'WITHDRAWN', withdrawn_at = NOW(), updated_at = NOW()
       RETURNING *`,
      [uid("con"), authUser.userId, instId, purpose.purposeCode, purpose.title, NOTICE_VERSION, purpose.lawfulBasis]
    );

    if (purpose.purposeCode === "AI_CAMERA_ATTENDANCE" && personId) {
      await pool.query("UPDATE students SET face_descriptor_json = NULL, face_registered_at = NULL WHERE id = $1", [personId]);
    }
    await logAudit(pool, instId, authUser, "CONSENT_WITHDRAWN", "CONSENT", rows[0].id, purpose.purposeCode);
    return c.json(mapConsent(rows[0]));
  });

  app.post("/api/privacy/requests", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const body = await c.req.json<{ requestType?: string; details?: Record<string, any> }>();
    if (!body.requestType) throw new ApiError(400, "Request type is required.");
    const uRes = await pool.query("SELECT institution_id, person_id FROM users WHERE id = $1", [authUser.userId]);
    const instId = uRes.rows[0]?.institution_id || DEFAULT_INST;
    const personId = uRes.rows[0]?.person_id;

    let retentionNote: string | null = null;
    if (body.requestType === "ERASURE" && personId) {
      const attRes = await pool.query("SELECT COUNT(*)::int AS cnt FROM attendance_records WHERE student_id = $1", [personId]);
      const cnt = Number(attRes.rows[0]?.cnt ?? 0);
      retentionNote = cnt > 0
        ? `Institutional retention check: ${cnt} attendance record(s) exist. Mandatory academic registers cannot be auto-deleted; optional biometric descriptors and alert logs can be erased/anonymized upon approval.`
        : "No mandatory attendance records blocking erasure.";
    }

    const { rows } = await pool.query(
      `INSERT INTO privacy_requests (id, user_id, institution_id, request_type, status, details_json, retention_check_note, created_at, updated_at)
       VALUES ($1,$2,$3,$4,'SUBMITTED',$5,$6,NOW(),NOW())
       RETURNING *`,
      [uid("prq"), authUser.userId, instId, body.requestType, JSON.stringify(body.details || {}), retentionNote]
    );
    await logAudit(pool, instId, authUser, "PRIVACY_REQUEST_CREATED", "PRIVACY_REQUEST", rows[0].id, body.requestType);
    return c.json(mapRequest(rows[0]));
  });

  app.get("/api/privacy/requests", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const { rows } = isAdminRole(authUser.role)
      ? await pool.query("SELECT * FROM privacy_requests WHERE institution_id = $1 ORDER BY created_at DESC", [DEFAULT_INST])
      : await pool.query("SELECT * FROM privacy_requests WHERE user_id = $1 ORDER BY created_at DESC", [authUser.userId]);
    return c.json(rows.map(mapRequest));
  });

  app.get("/api/privacy/requests/:id", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const id = c.req.param("id");
    const { rows } = await pool.query("SELECT * FROM privacy_requests WHERE id = $1", [id]);
    if (!rows[0]) throw new ApiError(404, "Privacy request not found.");
    if (rows[0].user_id !== authUser.userId && !isAdminRole(authUser.role)) {
      throw new ApiError(403, "You cannot access another user's privacy request.");
    }
    return c.json(mapRequest(rows[0]));
  });

  app.put("/api/admin/privacy/requests/:id", requireAuth, async (c) => {
    const admin = requireAdminRole(c);
    const id = c.req.param("id");
    const body = await c.req.json<{ status?: string; resolutionNote?: string }>();
    const existing = await pool.query("SELECT * FROM privacy_requests WHERE id = $1", [id]);
    if (!existing.rows[0]) throw new ApiError(404, "Privacy request not found.");
    const r = existing.rows[0];
    let nextStatus = body.status || r.status;

    if (nextStatus === "APPROVED" || nextStatus === "COMPLETED") {
      if (r.request_type === "CORRECTION" && r.details_json) {
        try {
          const d = JSON.parse(r.details_json);
          if (d.name) await pool.query("UPDATE users SET name = $1 WHERE id = $2", [String(d.name).trim(), r.user_id]);
          const uRes = await pool.query("SELECT person_id, role FROM users WHERE id = $1", [r.user_id]);
          const pid = uRes.rows[0]?.person_id;
          if (pid && uRes.rows[0]?.role === "STUDENT") {
            if (d.name) await pool.query("UPDATE students SET name = $1 WHERE id = $2", [String(d.name).trim(), pid]);
            if (d.phone) await pool.query("UPDATE students SET phone = $1 WHERE id = $2", [String(d.phone).trim(), pid]);
            if (d.parentPhone) await pool.query("UPDATE students SET parent_phone = $1 WHERE id = $2", [String(d.parentPhone).trim(), pid]);
          }
          nextStatus = "COMPLETED";
        } catch {
          // ignore malformed JSON
        }
      } else if (r.request_type === "ERASURE") {
        const uRes = await pool.query("SELECT person_id, role FROM users WHERE id = $1", [r.user_id]);
        const pid = uRes.rows[0]?.person_id;
        if (pid && uRes.rows[0]?.role === "STUDENT") {
          await pool.query("UPDATE students SET face_descriptor_json = NULL, face_registered_at = NULL WHERE id = $1", [pid]);
        }
      }
    }

    const updated = await pool.query(
      `UPDATE privacy_requests SET status = $1, resolution_note = $2, reviewed_by = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [nextStatus, body.resolutionNote ?? r.resolution_note, admin.userId, id]
    );
    await logAudit(pool, r.institution_id, admin, "PRIVACY_REQUEST_REVIEWED", "PRIVACY_REQUEST", id, nextStatus);
    return c.json(mapRequest(updated.rows[0]));
  });

  app.post("/api/privacy/complaints", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const body = await c.req.json<{ category?: string; subject?: string; description?: string; attachmentRef?: string }>();
    if (!body.subject?.trim() || !body.description?.trim()) {
      throw new ApiError(400, "Subject and description are required.");
    }
    const { rows } = await pool.query(
      `INSERT INTO privacy_complaints (id, user_id, institution_id, category, subject, description, attachment_ref, status, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'OPEN',NOW(),NOW())
       RETURNING *`,
      [uid("cmp"), authUser.userId, DEFAULT_INST, body.category || "GENERAL", body.subject.trim(), body.description.trim(), body.attachmentRef || null]
    );
    await logAudit(pool, DEFAULT_INST, authUser, "GRIEVANCE_SUBMITTED", "PRIVACY_COMPLAINT", rows[0].id, body.category || "GENERAL");
    return c.json(mapComplaint(rows[0]));
  });

  app.get("/api/privacy/complaints", requireAuth, async (c) => {
    const authUser = currentUser(c);
    const { rows } = isAdminRole(authUser.role)
      ? await pool.query("SELECT * FROM privacy_complaints WHERE institution_id = $1 ORDER BY created_at DESC", [DEFAULT_INST])
      : await pool.query("SELECT * FROM privacy_complaints WHERE user_id = $1 ORDER BY created_at DESC", [authUser.userId]);
    return c.json(rows.map(mapComplaint));
  });

  app.put("/api/admin/privacy/complaints/:id", requireAuth, async (c) => {
    const admin = requireAdminRole(c);
    const id = c.req.param("id");
    const body = await c.req.json<{ status?: string; responseText?: string }>();
    const { rows } = await pool.query(
      `UPDATE privacy_complaints SET status = COALESCE($1, status), response_text = COALESCE($2, response_text), responded_by = $3, updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [body.status ?? null, body.responseText ?? null, admin.userId, id]
    );
    if (!rows[0]) throw new ApiError(404, "Complaint not found.");
    await logAudit(pool, rows[0].institution_id, admin, "GRIEVANCE_RESPONDED", "PRIVACY_COMPLAINT", id, rows[0].status);
    return c.json(mapComplaint(rows[0]));
  });

  app.get("/api/admin/privacy/retention", requireAuth, async (c) => {
    const admin = requireAdminRole(c);
    let { rows } = await pool.query("SELECT * FROM data_retention_policies WHERE institution_id = $1 ORDER BY data_category ASC", [
      DEFAULT_INST,
    ]);
    if (rows.length === 0) {
      const defaults = [
        ["CAMERA_DETECTIONS", 90, "Operational AI camera verification window", false, true],
        ["PARENT_ALERT_LOGS", 180, "Parent communication auditability", false, true],
        ["ATTENDANCE_RECORDS", 0, "Institutional academic record retention (requires admin review)", false, false],
        ["CONSENT_RECORDS", 0, "DPDP Act compliance proof of consent/withdrawal", false, false],
      ];
      for (const [cat, days, basis, autoDel, anon] of defaults) {
        await pool.query(
          `INSERT INTO data_retention_policies (id, institution_id, data_category, retention_days, legal_basis, auto_delete_enabled, anonymize_on_expiry, updated_by, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW()) ON CONFLICT DO NOTHING`,
          [uid("ret"), DEFAULT_INST, cat, days, basis, autoDel, anon, admin.userId]
        );
      }
      rows = (await pool.query("SELECT * FROM data_retention_policies WHERE institution_id = $1 ORDER BY data_category ASC", [DEFAULT_INST])).rows;
    }
    return c.json(rows.map(mapRetention));
  });

  app.put("/api/admin/privacy/retention", requireAuth, async (c) => {
    const admin = requireAdminRole(c);
    const body = await c.req.json<{
      dataCategory?: string;
      retentionDays?: number;
      legalBasis?: string;
      autoDeleteEnabled?: boolean;
      anonymizeOnExpiry?: boolean;
    }>();
    if (!body.dataCategory) throw new ApiError(400, "Data category is required.");
    const { rows } = await pool.query(
      `INSERT INTO data_retention_policies (id, institution_id, data_category, retention_days, legal_basis, auto_delete_enabled, anonymize_on_expiry, updated_by, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (institution_id, data_category)
       DO UPDATE SET retention_days = EXCLUDED.retention_days, legal_basis = EXCLUDED.legal_basis,
                     auto_delete_enabled = EXCLUDED.auto_delete_enabled, anonymize_on_expiry = EXCLUDED.anonymize_on_expiry,
                     updated_by = EXCLUDED.updated_by, updated_at = NOW()
       RETURNING *`,
      [
        uid("ret"),
        DEFAULT_INST,
        body.dataCategory,
        Math.max(0, Number(body.retentionDays ?? 0)),
        body.legalBasis || "Institution-configured retention",
        Boolean(body.autoDeleteEnabled),
        Boolean(body.anonymizeOnExpiry),
        admin.userId,
      ]
    );
    await logAudit(pool, DEFAULT_INST, admin, "RETENTION_POLICY_UPDATED", "RETENTION_POLICY", rows[0].id, body.dataCategory);
    return c.json(mapRetention(rows[0]));
  });

  app.post("/api/admin/privacy/retention/run", requireAuth, async (c) => {
    requireAdminRole(c);
    const policies = await pool.query("SELECT * FROM data_retention_policies WHERE institution_id = $1", [DEFAULT_INST]);
    let cleanedRecords = 0;
    for (const p of policies.rows) {
      if (p.auto_delete_enabled && Number(p.retention_days) > 0 && p.data_category === "CAMERA_DETECTIONS") {
        const del = await pool.query(
          "DELETE FROM camera_detection_logs WHERE detected_at < NOW() - ($1::int || ' days')::interval",
          [Number(p.retention_days)]
        );
        cleanedRecords += del.rowCount ?? 0;
      }
    }
    return c.json({ executedAt: new Date().toISOString(), cleanedRecords });
  });

  app.get("/api/admin/security/incidents", requireAuth, async (c) => {
    requireAdminRole(c);
    const { rows } = await pool.query("SELECT * FROM security_incidents WHERE institution_id = $1 ORDER BY detected_at DESC", [
      DEFAULT_INST,
    ]);
    return c.json(rows.map(mapIncident));
  });

  app.post("/api/admin/security/incidents", requireAuth, async (c) => {
    const admin = requireAdminRole(c);
    const body = await c.req.json<{
      title?: string;
      severity?: string;
      affectedCategories?: string;
      affectedUserCount?: number;
      containmentActions?: string;
    }>();
    if (!body.title?.trim()) throw new ApiError(400, "Incident title is required.");
    const { rows } = await pool.query(
      `INSERT INTO security_incidents (id, institution_id, title, severity, affected_categories, affected_user_count, status, containment_actions, reported_by, detected_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,'REPORTED',$7,$8,NOW(),NOW())
       RETURNING *`,
      [
        uid("inc"),
        DEFAULT_INST,
        body.title.trim(),
        body.severity || "MEDIUM",
        body.affectedCategories || "UNKNOWN",
        Math.max(0, Number(body.affectedUserCount ?? 0)),
        body.containmentActions || null,
        admin.userId,
      ]
    );
    await logAudit(pool, DEFAULT_INST, admin, "SECURITY_INCIDENT_CREATED", "SECURITY_INCIDENT", rows[0].id, body.severity || "MEDIUM");
    return c.json(mapIncident(rows[0]));
  });

  app.put("/api/admin/security/incidents/:id", requireAuth, async (c) => {
    const admin = requireAdminRole(c);
    const id = c.req.param("id");
    const body = await c.req.json<{
      status?: string;
      containmentActions?: string;
      remediationDetails?: string;
      dpbNotified?: boolean;
      individualsNotified?: boolean;
    }>();
    const { rows } = await pool.query(
      `UPDATE security_incidents
       SET status = COALESCE($1, status),
           containment_actions = COALESCE($2, containment_actions),
           remediation_details = COALESCE($3, remediation_details),
           dpb_notified = CASE WHEN $4 = TRUE THEN TRUE ELSE dpb_notified END,
           dpb_notified_at = CASE WHEN $4 = TRUE AND dpb_notified = FALSE THEN NOW() ELSE dpb_notified_at END,
           individuals_notified = CASE WHEN $5 = TRUE THEN TRUE ELSE individuals_notified END,
           individuals_notified_at = CASE WHEN $5 = TRUE AND individuals_notified = FALSE THEN NOW() ELSE individuals_notified_at END,
           updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [
        body.status ?? null,
        body.containmentActions ?? null,
        body.remediationDetails ?? null,
        Boolean(body.dpbNotified),
        Boolean(body.individualsNotified),
        id,
      ]
    );
    if (!rows[0]) throw new ApiError(404, "Security incident not found.");
    await logAudit(pool, DEFAULT_INST, admin, "SECURITY_INCIDENT_UPDATED", "SECURITY_INCIDENT", id, rows[0].status);
    return c.json(mapIncident(rows[0]));
  });

  app.get("/api/admin/privacy/audit-logs", requireAuth, async (c) => {
    requireAdminRole(c);
    const { rows } = await pool.query(
      "SELECT * FROM privacy_audit_logs WHERE institution_id = $1 ORDER BY created_at DESC LIMIT 100",
      [DEFAULT_INST]
    );
    return c.json(
      rows.map((a) => ({
        id: a.id,
        actorUserId: a.actor_user_id,
        actorRole: a.actor_role,
        action: a.action,
        targetType: a.target_type,
        targetId: a.target_id,
        details: a.details,
        createdAt: a.created_at,
      }))
    );
  });
}

function mapConsent(c: any) {
  return {
    id: c.id,
    purposeCode: c.purpose_code,
    purposeTitle: c.purpose_title,
    noticeVersion: c.notice_version,
    lawfulBasis: c.lawful_basis,
    status: c.status,
    grantedAt: c.granted_at,
    withdrawnAt: c.withdrawn_at,
    updatedAt: c.updated_at,
  };
}

function mapRequest(r: any) {
  return {
    id: r.id,
    userId: r.user_id,
    institutionId: r.institution_id,
    requestType: r.request_type,
    status: r.status,
    detailsJson: r.details_json,
    retentionCheckNote: r.retention_check_note,
    resolutionNote: r.resolution_note,
    reviewedBy: r.reviewed_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapComplaint(c: any) {
  return {
    id: c.id,
    userId: c.user_id,
    institutionId: c.institution_id,
    category: c.category,
    subject: c.subject,
    description: c.description,
    attachmentRef: c.attachment_ref,
    status: c.status,
    responseText: c.response_text,
    respondedBy: c.responded_by,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  };
}

function mapRetention(p: any) {
  return {
    id: p.id,
    institutionId: p.institution_id,
    dataCategory: p.data_category,
    retentionDays: Number(p.retention_days),
    legalBasis: p.legal_basis,
    autoDeleteEnabled: Boolean(p.auto_delete_enabled),
    anonymizeOnExpiry: Boolean(p.anonymize_on_expiry),
    updatedAt: p.updated_at,
  };
}

function mapIncident(i: any) {
  return {
    id: i.id,
    institutionId: i.institution_id,
    title: i.title,
    severity: i.severity,
    affectedCategories: i.affected_categories,
    affectedUserCount: Number(i.affected_user_count),
    status: i.status,
    containmentActions: i.containment_actions,
    remediationDetails: i.remediation_details,
    dpbNotified: Boolean(i.dpb_notified),
    dpbNotifiedAt: i.dpb_notified_at,
    individualsNotified: Boolean(i.individuals_notified),
    individualsNotifiedAt: i.individuals_notified_at,
    reportedBy: i.reported_by,
    detectedAt: i.detected_at,
    updatedAt: i.updated_at,
  };
}
