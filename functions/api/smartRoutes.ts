import type { Hono } from "hono";
import type { Pool } from "pg";
import { ApiError, currentUser } from "./auth";

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isTwilioConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
  );
}

function normalizePhone(phone: string): string {
  const cleaned = phone.replace(/[\s()-]/g, "");
  if (!cleaned.startsWith("+") && cleaned.length === 10) return `+91${cleaned}`;
  return cleaned;
}

async function sendTwilio(channel: "SMS" | "CALL", toPhone: string, message: string): Promise<string | null> {
  const sid = process.env.TWILIO_ACCOUNT_SID!.trim();
  const token = process.env.TWILIO_AUTH_TOKEN!.trim();
  const from = process.env.TWILIO_FROM_NUMBER!.trim();
  const auth = Buffer.from(`${sid}:${token}`).toString("base64");

  const params = new URLSearchParams();
  params.set("To", normalizePhone(toPhone));
  params.set("From", from);

  let endpoint = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`;
  if (channel === "SMS") {
    params.set("Body", message);
  } else {
    endpoint = `https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`;
    const escaped = message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    params.set("Twiml", `<Response><Say voice="alice">${escaped}</Say></Response>`);
  }

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });
  const bodyText = await resp.text();
  if (!resp.ok) {
    throw new Error(`Twilio HTTP ${resp.status}: ${bodyText}`);
  }
  try {
    const parsed = JSON.parse(bodyText);
    return parsed.sid ?? null;
  } catch {
    return null;
  }
}

function getZoneDateAndTime(timezone: string): { date: string; time: string; dayOfWeek: string } {
  const tz = timezone || "Asia/Kolkata";
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const time = `${get("hour")}:${get("minute")}`;
  const dayOfWeek = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "long" })
    .format(now)
    .toUpperCase();
  return { date, time, dayOfWeek };
}

function dayOfWeekFromIso(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m! - 1), d!));
  const days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  return days[dt.getUTCDay()] ?? "MONDAY";
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.trim().split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function parseSlotBounds(timeSlot: string | null): [number, number] | null {
  if (!timeSlot || !timeSlot.includes("-")) return null;
  const [a, b] = timeSlot.split("-");
  if (!a || !b) return null;
  return [toMinutes(a), toMinutes(b)];
}

async function getOrCreateConfig(pool: Pool) {
  const { rows } = await pool.query("SELECT * FROM smart_attendance_configs WHERE id = 'default'");
  if (rows[0]) return rows[0];
  const inserted = await pool.query(
    `INSERT INTO smart_attendance_configs (id, enabled, grace_minutes_after_start, default_alert_channel, auto_mark_absent, auto_create_notice, timezone, updated_at)
     VALUES ('default', true, 15, 'BOTH', true, true, 'Asia/Kolkata', NOW())
     ON CONFLICT (id) DO UPDATE SET id = 'default'
     RETURNING *`
  );
  return inserted.rows[0];
}

function toConfigDto(row: any) {
  return {
    id: row.id,
    enabled: Boolean(row.enabled),
    graceMinutesAfterStart: Number(row.grace_minutes_after_start),
    defaultAlertChannel: row.default_alert_channel,
    autoMarkAbsent: Boolean(row.auto_mark_absent),
    autoCreateNotice: Boolean(row.auto_create_notice),
    timezone: row.timezone || "Asia/Kolkata",
    twilioConfigured: isTwilioConfigured(),
    updatedAt: row.updated_at,
  };
}

function requireAdminOrTeacher(c: any) {
  const user = currentUser(c);
  if (user.role !== "ADMIN" && user.role !== "TEACHER") {
    throw new ApiError(403, "Only admins or teachers can perform this action.");
  }
  return user;
}

async function resolveClass(pool: Pool, requestedClassId?: string | null) {
  if (requestedClassId && requestedClassId.trim()) {
    const res = await pool.query("SELECT * FROM college_classes WHERE id = $1", [requestedClassId.trim()]);
    if (!res.rows[0]) throw new ApiError(404, `Class not found: ${requestedClassId}`);
    return res.rows[0];
  }
  const aiml = await pool.query("SELECT * FROM college_classes WHERE id = 'c_aiml_e'");
  if (aiml.rows[0]) return aiml.rows[0];
  const first = await pool.query("SELECT * FROM college_classes ORDER BY id ASC LIMIT 1");
  if (!first.rows[0]) throw new ApiError(404, "No classes found.");
  return first.rows[0];
}

export function registerSmartRoutes(app: Hono, pool: Pool, requireAuth: any) {
  app.get("/api/smart-attendance/config", requireAuth, async (c) => {
    requireAdminOrTeacher(c);
    const cfg = await getOrCreateConfig(pool);
    return c.json(toConfigDto(cfg));
  });

  app.put("/api/smart-attendance/config", requireAuth, async (c) => {
    requireAdminOrTeacher(c);
    const body = await c.req.json<Record<string, any>>();
    const cfg = await getOrCreateConfig(pool);
    const enabled = body.enabled !== undefined ? Boolean(body.enabled) : cfg.enabled;
    const grace = body.graceMinutesAfterStart !== undefined
      ? Math.max(1, Math.min(60, Number(body.graceMinutesAfterStart) || 15))
      : cfg.grace_minutes_after_start;
    const channel = body.defaultAlertChannel || cfg.default_alert_channel;
    const autoMarkAbsent = body.autoMarkAbsent !== undefined ? Boolean(body.autoMarkAbsent) : cfg.auto_mark_absent;
    const autoCreateNotice = body.autoCreateNotice !== undefined ? Boolean(body.autoCreateNotice) : cfg.auto_create_notice;
    const timezone = body.timezone ? String(body.timezone).trim() : cfg.timezone;

    const updated = await pool.query(
      `UPDATE smart_attendance_configs
       SET enabled = $1, grace_minutes_after_start = $2, default_alert_channel = $3,
           auto_mark_absent = $4, auto_create_notice = $5, timezone = $6, updated_at = NOW()
       WHERE id = 'default'
       RETURNING *`,
      [enabled, grace, channel, autoMarkAbsent, autoCreateNotice, timezone]
    );
    return c.json(toConfigDto(updated.rows[0]));
  });

  app.get("/api/smart-attendance/status", requireAuth, async (c) => {
    requireAdminOrTeacher(c);
    const cfg = await getOrCreateConfig(pool);
    const cls = await resolveClass(pool, c.req.query("classId"));
    const tzNow = getZoneDateAndTime(cfg.timezone || "Asia/Kolkata");
    const date = c.req.query("date") || tzNow.date;
    const dayOfWeek = dayOfWeekFromIso(date);
    const nowMins = toMinutes(tzNow.time);

    const studentsRes = await pool.query(
      "SELECT id, face_descriptor_json FROM students WHERE class_id = $1 AND active = true",
      [cls.id]
    );
    const enrolledFaces = studentsRes.rows.filter((s) => s.face_descriptor_json && String(s.face_descriptor_json).trim().length > 2).length;

    const slotsRes = await pool.query(
      "SELECT * FROM timetable_entries WHERE class_id = $1 AND UPPER(day_of_week) = $2 ORDER BY slot_index ASC",
      [cls.id, dayOfWeek]
    );
    const detRes = await pool.query(
      `SELECT d.*, s.enrollment_no, s.name AS student_name
       FROM camera_detection_logs d
       JOIN students s ON s.id = d.student_id
       WHERE d.class_id = $1 AND d.date = $2
       ORDER BY d.detected_at DESC`,
      [cls.id, date]
    );

    const countBySlot = new Map<number, number>();
    for (const d of detRes.rows) {
      countBySlot.set(Number(d.slot_index), (countBySlot.get(Number(d.slot_index)) ?? 0) + 1);
    }

    let activeSlot: number | null = null;
    const todaySlots = slotsRes.rows.map((e) => {
      const bounds = parseSlotBounds(e.time_slot);
      const activeNow = Boolean(bounds && nowMins >= bounds[0] && nowMins <= bounds[1]);
      if (activeNow && !e.is_break) activeSlot = Number(e.slot_index);
      const graceElapsed = Boolean(bounds && nowMins >= bounds[0] + Number(cfg.grace_minutes_after_start));
      return {
        slotIndex: Number(e.slot_index),
        timeSlot: e.time_slot,
        subjectCode: e.subject_code,
        subjectName: e.subject_name,
        teacherName: e.teacher_name,
        isBreak: Boolean(e.is_break),
        activeNow,
        graceElapsed,
        detectedCount: countBySlot.get(Number(e.slot_index)) ?? 0,
      };
    });

    if (activeSlot === null) {
      const firstLecture = todaySlots.find((s) => !s.isBreak);
      activeSlot = firstLecture ? firstLecture.slotIndex : 1;
    }

    return c.json({
      classId: cls.id,
      className: cls.name,
      date,
      dayOfWeek,
      currentTime: tzNow.time,
      activeSlotIndex: activeSlot,
      totalStudents: studentsRes.rowCount ?? 0,
      enrolledFaces,
      detectedInActiveSlot: countBySlot.get(activeSlot) ?? 0,
      config: toConfigDto(cfg),
      todaySlots,
      recentDetections: detRes.rows.slice(0, 25).map((d) => ({
        id: d.id,
        studentId: d.student_id,
        enrollmentNo: d.enrollment_no,
        studentName: d.student_name,
        classId: d.class_id,
        date: String(d.date).slice(0, 10),
        slotIndex: Number(d.slot_index),
        timeSlot: d.time_slot,
        subjectCode: d.subject_code,
        confidence: Number(d.confidence),
        detectedAt: d.detected_at,
      })),
    });
  });

  app.get("/api/smart-attendance/faces", requireAuth, async (c) => {
    requireAdminOrTeacher(c);
    const cls = await resolveClass(pool, c.req.query("classId"));
    const { rows } = await pool.query(
      `SELECT id, enrollment_no, name, parent_name, parent_phone, parent_alert_channel, face_descriptor_json, face_registered_at
       FROM students
       WHERE class_id = $1 AND active = true
       ORDER BY enrollment_no ASC`,
      [cls.id]
    );
    return c.json(
      rows.map((s) => {
        let descriptor: number[] | null = null;
        if (s.face_descriptor_json) {
          try {
            descriptor = JSON.parse(s.face_descriptor_json);
          } catch {
            descriptor = null;
          }
        }
        return {
          studentId: s.id,
          enrollmentNo: s.enrollment_no,
          name: s.name,
          parentName: s.parent_name,
          parentPhone: s.parent_phone,
          parentAlertChannel: s.parent_alert_channel || "BOTH",
          faceEnrolled: Boolean(descriptor && descriptor.length > 0),
          faceRegisteredAt: s.face_registered_at,
          descriptor,
        };
      })
    );
  });

  app.post("/api/smart-attendance/enroll/:studentId", requireAuth, async (c) => {
    requireAdminOrTeacher(c);
    const studentId = c.req.param("studentId");
    const body = await c.req.json<{ descriptor?: number[] }>();
    if (!body.descriptor || !Array.isArray(body.descriptor) || body.descriptor.length < 64) {
      throw new ApiError(400, "Valid face descriptor (128-d embedding) is required.");
    }
    const updated = await pool.query(
      `UPDATE students
       SET face_descriptor_json = $1, face_registered_at = NOW()
       WHERE id = $2
       RETURNING id, enrollment_no, name, parent_name, parent_phone, parent_alert_channel, face_registered_at`,
      [JSON.stringify(body.descriptor), studentId]
    );
    if (!updated.rows[0]) throw new ApiError(404, "Student not found.");
    const s = updated.rows[0];
    return c.json({
      studentId: s.id,
      enrollmentNo: s.enrollment_no,
      name: s.name,
      parentName: s.parent_name,
      parentPhone: s.parent_phone,
      parentAlertChannel: s.parent_alert_channel || "BOTH",
      faceEnrolled: true,
      faceRegisteredAt: s.face_registered_at,
      descriptor: body.descriptor,
    });
  });

  app.post("/api/smart-attendance/detect", requireAuth, async (c) => {
    requireAdminOrTeacher(c);
    const body = await c.req.json<{
      classId?: string;
      date?: string;
      slotIndex?: number;
      detections?: { studentId: string; confidence: number }[];
    }>();
    if (!body.detections || body.detections.length === 0) {
      throw new ApiError(400, "At least one detection is required.");
    }
    const cfg = await getOrCreateConfig(pool);
    const cls = await resolveClass(pool, body.classId);
    const tzNow = getZoneDateAndTime(cfg.timezone || "Asia/Kolkata");
    const date = body.date || tzNow.date;
    const slotIndex = body.slotIndex ?? 1;

    const slotRes = await pool.query(
      "SELECT * FROM timetable_entries WHERE class_id = $1 AND UPPER(day_of_week) = $2 AND slot_index = $3 LIMIT 1",
      [cls.id, dayOfWeekFromIso(date), slotIndex]
    );
    const slotEntry = slotRes.rows[0];
    const timeSlot = slotEntry?.time_slot ?? `Slot ${slotIndex}`;
    const subjectCode = slotEntry?.subject_code ?? null;

    // Resolve matching subject if available
    let subjectRow: any = null;
    if (subjectCode) {
      const firstCode = String(subjectCode).split("/")[0]!.replace(/\s+/g, "").toUpperCase();
      const allSubs = await pool.query("SELECT * FROM subjects");
      subjectRow = allSubs.rows.find((s) => String(s.code).replace(/\s+/g, "").toUpperCase() === firstCode) ?? null;
    }

    const saved: any[] = [];
    for (const det of body.detections) {
      const stuRes = await pool.query("SELECT id, enrollment_no, name FROM students WHERE id = $1", [det.studentId]);
      const stu = stuRes.rows[0];
      if (!stu) continue;

      const rowRes = await pool.query(
        `INSERT INTO camera_detection_logs (id, student_id, class_id, date, slot_index, time_slot, subject_code, confidence, detected_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT (student_id, date, slot_index)
         DO UPDATE SET confidence = GREATEST(camera_detection_logs.confidence, EXCLUDED.confidence), detected_at = NOW()
         RETURNING *`,
        [uid("cdl"), stu.id, cls.id, date, slotIndex, timeSlot, subjectCode, det.confidence]
      );
      const r = rowRes.rows[0];
      saved.push({
        id: r.id,
        studentId: stu.id,
        enrollmentNo: stu.enrollment_no,
        studentName: stu.name,
        classId: cls.id,
        date,
        slotIndex,
        timeSlot,
        subjectCode,
        confidence: Number(r.confidence),
        detectedAt: r.detected_at,
      });

      if (subjectRow) {
        const now = new Date().toISOString();
        await pool.query(
          `INSERT INTO attendance_records (id, student_id, subject_id, teacher_id, class_id, date, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'PRESENT', $7, $7)
           ON CONFLICT (student_id, subject_id, date)
           DO UPDATE SET status = 'PRESENT', updated_at = $7`,
          [uid("att"), stu.id, subjectRow.id, subjectRow.teacher_id, cls.id, date, now]
        );
      }
    }
    return c.json(saved);
  });

  app.post("/api/smart-attendance/evaluate", requireAuth, async (c) => {
    requireAdminOrTeacher(c);
    const body = await c.req.json<{
      classId?: string;
      date?: string;
      slotIndex?: number;
      forceResend?: boolean;
    }>().catch(() => ({} as any));

    const cfg = await getOrCreateConfig(pool);
    const cls = await resolveClass(pool, body.classId);
    const tzNow = getZoneDateAndTime(cfg.timezone || "Asia/Kolkata");
    const date = body.date || tzNow.date;
    const slotIndex = body.slotIndex ?? 1;
    const forceResend = Boolean(body.forceResend);

    const slotRes = await pool.query(
      "SELECT * FROM timetable_entries WHERE class_id = $1 AND UPPER(day_of_week) = $2 AND slot_index = $3 LIMIT 1",
      [cls.id, dayOfWeekFromIso(date), slotIndex]
    );
    const slotEntry = slotRes.rows[0];
    if (slotEntry?.is_break) {
      throw new ApiError(400, `Slot ${slotIndex} is a lunch/break period.`);
    }

    const timeSlot = slotEntry?.time_slot ?? `Slot ${slotIndex}`;
    const subjectCode = slotEntry?.subject_code ?? null;
    const subjectName = slotEntry?.subject_name ?? "Scheduled Lecture";

    let subjectRow: any = null;
    if (subjectCode) {
      const firstCode = String(subjectCode).split("/")[0]!.replace(/\s+/g, "").toUpperCase();
      const allSubs = await pool.query("SELECT * FROM subjects");
      subjectRow = allSubs.rows.find((s) => String(s.code).replace(/\s+/g, "").toUpperCase() === firstCode) ?? null;
    }

    const studentsRes = await pool.query(
      "SELECT * FROM students WHERE class_id = $1 AND active = true ORDER BY enrollment_no ASC",
      [cls.id]
    );
    const detectedRes = await pool.query(
      "SELECT student_id FROM camera_detection_logs WHERE class_id = $1 AND date = $2 AND slot_index = $3",
      [cls.id, date, slotIndex]
    );
    const detectedIds = new Set(detectedRes.rows.map((r) => r.student_id));

    let absentCount = 0;
    let noticesCreated = 0;
    const triggeredAlerts: any[] = [];
    const nowIso = new Date().toISOString();

    for (const stu of studentsRes.rows) {
      if (detectedIds.has(stu.id)) continue;
      absentCount++;

      if (cfg.auto_mark_absent && subjectRow) {
        await pool.query(
          `INSERT INTO attendance_records (id, student_id, subject_id, teacher_id, class_id, date, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, 'ABSENT', $7, $7)
           ON CONFLICT (student_id, subject_id, date) DO NOTHING`,
          [uid("att"), stu.id, subjectRow.id, subjectRow.teacher_id, cls.id, date, nowIso]
        );
      }

      const effectiveChannel: string = stu.parent_alert_channel || cfg.default_alert_channel || "BOTH";
      const recipientPhone = (stu.parent_phone || stu.phone || "").trim();
      const channels: ("SMS" | "CALL")[] = [];
      if (effectiveChannel === "SMS" || effectiveChannel === "BOTH") channels.push("SMS");
      if (effectiveChannel === "CALL" || effectiveChannel === "BOTH") channels.push("CALL");

      const parentGreeting = stu.parent_name ? `Dear ${stu.parent_name}, ` : "Dear Parent, ";
      const subjectLabel = subjectCode ? `${subjectName} (${subjectCode})` : subjectName;
      const msg = `${parentGreeting}Attendify AI Camera did not detect your ward ${stu.name} (${stu.enrollment_no}) in ${cls.name} for ${subjectLabel} at ${timeSlot} on ${date}. Please contact the class coordinator if this is unexpected.`;

      let sentForStudent = 0;
      for (const ch of channels) {
        if (!recipientPhone) continue;
        if (!forceResend) {
          const exists = await pool.query(
            "SELECT 1 FROM parent_alert_logs WHERE student_id = $1 AND date = $2 AND slot_index = $3 AND channel = $4",
            [stu.id, date, slotIndex, ch]
          );
          if (exists.rowCount && exists.rowCount > 0) continue;
        }

        let status = "SIMULATED";
        let providerSid: string | null = null;
        let errorMessage: string | null = null;
        if (isTwilioConfigured()) {
          try {
            providerSid = await sendTwilio(ch, recipientPhone, msg);
            status = "SENT";
          } catch (err: any) {
            status = "FAILED";
            errorMessage = err?.message ?? String(err);
          }
        }

        const alertRes = await pool.query(
          `INSERT INTO parent_alert_logs (id, student_id, class_id, date, slot_index, time_slot, subject_code, subject_name, channel, recipient_phone, message, status, provider_sid, error_message, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
           ON CONFLICT (student_id, date, slot_index, channel)
           DO UPDATE SET status = EXCLUDED.status, provider_sid = EXCLUDED.provider_sid, error_message = EXCLUDED.error_message, created_at = NOW()
           RETURNING *`,
          [uid("pal"), stu.id, cls.id, date, slotIndex, timeSlot, subjectCode, subjectName, ch, recipientPhone, msg, status, providerSid, errorMessage]
        );
        const a = alertRes.rows[0];
        sentForStudent++;
        triggeredAlerts.push({
          id: a.id,
          studentId: stu.id,
          enrollmentNo: stu.enrollment_no,
          studentName: stu.name,
          parentName: stu.parent_name,
          classId: cls.id,
          className: cls.name,
          date,
          slotIndex,
          timeSlot,
          subjectCode,
          subjectName,
          channel: a.channel,
          recipientPhone: a.recipient_phone,
          message: a.message,
          status: a.status,
          providerSid: a.provider_sid,
          errorMessage: a.error_message,
          createdAt: a.created_at,
        });
      }

      if (cfg.auto_create_notice && (sentForStudent > 0 || forceResend)) {
        const noticeTitle = `AI Camera Absence Alert · ${subjectName} (${date})`.slice(0, 200);
        const noticeBody = `Smart AI Camera did not detect ${stu.name} (${stu.enrollment_no}) during ${subjectName}${subjectCode ? ` [${subjectCode}]` : ""} at ${timeSlot} on ${date}. ${sentForStudent > 0 ? "Parent notification has been dispatched." : "Please regularize attendance if present."}`;
        await pool.query(
          `INSERT INTO notices (id, title, content, target_type, target_class_id, target_student_id, priority, posted_by_id, posted_by_name, posted_by_role, created_at)
           VALUES ($1, $2, $3, 'STUDENT', $4, $5, 'HIGH', 'system_ai', 'Attendify AI Camera', 'ADMIN', NOW())`,
          [uid("not"), noticeTitle, noticeBody, cls.id, stu.id]
        );
        noticesCreated++;
      }
    }

    return c.json({
      classId: cls.id,
      date,
      slotIndex,
      subjectName,
      totalStudents: studentsRes.rowCount ?? 0,
      detectedCount: detectedIds.size,
      absentCount,
      noticesCreated,
      alertsTriggered: triggeredAlerts.length,
      alerts: triggeredAlerts,
    });
  });

  app.get("/api/smart-attendance/alerts", requireAuth, async (c) => {
    const user = currentUser(c);
    const classId = c.req.query("classId");
    const date = c.req.query("date");

    let rows: any[];
    if (user.role === "STUDENT") {
      rows = user.personId
        ? (await pool.query(
            `SELECT a.*, s.enrollment_no, s.name AS student_name, s.parent_name, cls.name AS class_name
             FROM parent_alert_logs a
             JOIN students s ON s.id = a.student_id
             JOIN college_classes cls ON cls.id = a.class_id
             WHERE a.student_id = $1
             ORDER BY a.created_at DESC`,
            [user.personId]
          )).rows
        : [];
    } else if (classId && date) {
      rows = (await pool.query(
        `SELECT a.*, s.enrollment_no, s.name AS student_name, s.parent_name, cls.name AS class_name
         FROM parent_alert_logs a
         JOIN students s ON s.id = a.student_id
         JOIN college_classes cls ON cls.id = a.class_id
         WHERE a.class_id = $1 AND a.date = $2
         ORDER BY a.created_at DESC`,
        [classId, date]
      )).rows;
    } else if (classId) {
      rows = (await pool.query(
        `SELECT a.*, s.enrollment_no, s.name AS student_name, s.parent_name, cls.name AS class_name
         FROM parent_alert_logs a
         JOIN students s ON s.id = a.student_id
         JOIN college_classes cls ON cls.id = a.class_id
         WHERE a.class_id = $1
         ORDER BY a.created_at DESC`,
        [classId]
      )).rows;
    } else {
      rows = (await pool.query(
        `SELECT a.*, s.enrollment_no, s.name AS student_name, s.parent_name, cls.name AS class_name
         FROM parent_alert_logs a
         JOIN students s ON s.id = a.student_id
         JOIN college_classes cls ON cls.id = a.class_id
         ORDER BY a.created_at DESC
         LIMIT 100`
      )).rows;
    }

    return c.json(
      rows.map((a) => ({
        id: a.id,
        studentId: a.student_id,
        enrollmentNo: a.enrollment_no,
        studentName: a.student_name,
        parentName: a.parent_name,
        classId: a.class_id,
        className: a.class_name,
        date: String(a.date).slice(0, 10),
        slotIndex: Number(a.slot_index),
        timeSlot: a.time_slot,
        subjectCode: a.subject_code,
        subjectName: a.subject_name,
        channel: a.channel,
        recipientPhone: a.recipient_phone,
        message: a.message,
        status: a.status,
        providerSid: a.provider_sid,
        errorMessage: a.error_message,
        createdAt: a.created_at,
      }))
    );
  });
}
