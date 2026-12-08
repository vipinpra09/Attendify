import { Hono } from "hono";
import { cors } from "hono/cors";
import bcrypt from "bcryptjs";
import { ensureSeeded, pool, reseedDemoData } from "./db";
import { ApiError, currentUser, requireAdmin, requireAuth, signToken } from "./auth";
import { dash, isLow, pct, todayISO, uid } from "./math";
import {
  dayStat,
  isoDate,
  sessionInfos,
  studentSummaries,
  subjectSummaries,
  toAttendanceDto,
  trendPoints,
  type RawAttendanceRow,
  type RawSubject,
} from "./aggregation";
import {
  TIMETABLE_DIRECTORY,
  exportTimeTableToCsv,
  parseTimeTableCsv,
  saveTimeTableEntries,
} from "./smart";
import { registerSmartRoutes } from "./smartRoutes";
import { registerPrivacyRoutes } from "./privacyRoutes";

const app = new Hono();

const ALLOWED_ORIGINS = [
  "https://attendify-eight-kappa.vercel.app",
  "http://localhost:5173",
  "http://localhost:3000",
];

app.use(
  "/*",
  cors({
    origin: (origin) => {
      if (!origin) return ALLOWED_ORIGINS[0];
      if (ALLOWED_ORIGINS.includes(origin) || origin.endsWith(".vercel.app")) {
        return origin;
      }
      return ALLOWED_ORIGINS[0];
    },
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "Accept"],
    exposeHeaders: ["Authorization"],
    credentials: true,
    maxAge: 3600,
  })
);

app.use("/api/*", async (_c, next) => {
  await ensureSeeded();
  await next();
});

app.onError((err, c) => {
  if (err instanceof ApiError) {
    return c.json({ status: err.status, message: err.message, errors: err.errors }, err.status as 400);
  }
  console.error("Unhandled API error:", err);
  return c.json({ status: 500, message: "An unexpected server error occurred.", errors: null }, 500);
});

app.get("/", (c) => c.json({ status: "ok", service: "attendify-neon-api" }));
app.get("/api/health", (c) => c.json({ status: "ok" }));

// ==================== AUTH ====================
app.post("/api/auth/login", async (c) => {
  const body = await c.req.json<{ email?: string; password?: string }>().catch(() => ({}));
  if (!body.email || !body.password) {
    throw new ApiError(401, "Invalid email or password.");
  }
  const { rows } = await pool.query<{
    id: string;
    name: string;
    email: string;
    password_hash: string;
    role: "ADMIN" | "TEACHER" | "STUDENT";
    person_id: string | null;
    created_at: Date | string;
  }>("SELECT id, name, email, password_hash, role, person_id, created_at FROM users WHERE LOWER(email) = LOWER($1)", [
    body.email.trim(),
  ]);
  const row = rows[0];
  if (!row || !(await bcrypt.compare(body.password, row.password_hash))) {
    throw new ApiError(401, "Invalid email or password.");
  }
  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    personId: row.person_id,
    createdAt: new Date(row.created_at).toISOString(),
  };
  return c.json({ token: signToken(user), user });
});

app.get("/api/auth/me", requireAuth, (c) => c.json(currentUser(c)));

app.post("/api/auth/change-password", requireAuth, async (c) => {
  const user = currentUser(c);
  const body = await c.req.json<{ current?: string; next?: string }>().catch(() => ({}));
  const { rows } = await pool.query<{ password_hash: string }>(
    "SELECT password_hash FROM users WHERE id = $1",
    [user.id]
  );
  if (!rows[0] || !body.current || !(await bcrypt.compare(body.current, rows[0].password_hash))) {
    throw new ApiError(400, "Current password is incorrect.");
  }
  if (!body.next || body.next.length < 6) {
    throw new ApiError(400, "New password must be at least 6 characters.");
  }
  const hash = await bcrypt.hash(body.next, 10);
  await pool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [hash, user.id]);
  return c.json(user);
});

// ==================== HELPERS ====================
const ATTENDANCE_JOIN_SQL = `
  SELECT ar.id, ar.student_id, ar.subject_id, ar.teacher_id, ar.class_id,
         ar.date, ar.status, ar.created_at, ar.updated_at,
         st.enrollment_no, st.name AS student_name,
         sub.name AS subject_name, sub.code AS subject_code, sub.subject_type,
         cls.name AS class_name,
         t.name AS teacher_name, t.employee_code, t.department AS teacher_department
  FROM attendance_records ar
  LEFT JOIN students st ON st.id = ar.student_id
  LEFT JOIN subjects sub ON sub.id = ar.subject_id
  LEFT JOIN college_classes cls ON cls.id = ar.class_id
  LEFT JOIN teachers t ON t.id = ar.teacher_id
`;

const SUBJECT_JOIN_SQL = `
  SELECT s.id, s.name, s.code, s.subject_type, s.department, s.semester, s.teacher_id,
         t.name AS teacher_name, t.employee_code, t.department AS teacher_department
  FROM subjects s
  LEFT JOIN teachers t ON t.id = s.teacher_id
`;

// ==================== STUDENTS ====================
app.get("/api/students", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role === "STUDENT") {
    throw new ApiError(403, "You don't have permission to perform this action.");
  }
  const { rows } = await pool.query(`
    SELECT st.id, st.enrollment_no, st.name, st.email, st.phone,
           st.parent_name, st.parent_phone, st.parent_alert_channel, st.face_descriptor_json,
           st.branch, st.semester, st.section, st.class_id, st.active,
           COALESCE(cls.name, 'Unassigned') AS class_name,
           COUNT(ar.id)::int AS total_count,
           COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::int AS present_count
    FROM students st
    LEFT JOIN college_classes cls ON cls.id = st.class_id
    LEFT JOIN attendance_records ar ON ar.student_id = st.id
    GROUP BY st.id, cls.name
    ORDER BY st.enrollment_no ASC
  `);
  return c.json(
    rows.map((r) => ({
      id: r.id,
      enrollmentNo: r.enrollment_no,
      name: r.name,
      email: r.email,
      phone: r.phone,
      parentName: r.parent_name,
      parentPhone: r.parent_phone,
      parentAlertChannel: r.parent_alert_channel || "BOTH",
      faceEnrolled: Boolean(r.face_descriptor_json && String(r.face_descriptor_json).trim().length > 2),
      branch: r.branch,
      semester: r.semester,
      section: r.section,
      classId: r.class_id,
      active: r.active,
      className: r.class_name,
      percent: pct(r.present_count, r.total_count),
    }))
  );
});

app.get("/api/students/:id", requireAuth, async (c) => {
  const user = currentUser(c);
  const id = c.req.param("id");
  if (user.role === "STUDENT" && id !== user.personId) {
    throw new ApiError(403, "You can only view your own profile.");
  }
  const { rows } = await pool.query(
    `SELECT id, enrollment_no, name, email, phone, parent_name, parent_phone, parent_alert_channel, face_descriptor_json,
            branch, semester, section, class_id, active
     FROM students WHERE id = $1`,
    [id]
  );
  if (!rows[0]) throw new ApiError(404, "Student not found.");
  const r = rows[0];
  return c.json({
    id: r.id,
    enrollmentNo: r.enrollment_no,
    name: r.name,
    email: r.email,
    phone: r.phone,
    parentName: r.parent_name,
    parentPhone: r.parent_phone,
    parentAlertChannel: r.parent_alert_channel || "BOTH",
    faceEnrolled: Boolean(r.face_descriptor_json && String(r.face_descriptor_json).trim().length > 2),
    branch: r.branch,
    semester: r.semester,
    section: r.section,
    classId: r.class_id,
    active: r.active,
  });
});

app.post("/api/students", requireAuth, async (c) => {
  requireAdmin(c);
  const p = await c.req.json<Record<string, any>>();
  const errors: string[] = [];
  if (!p.name || String(p.name).trim().length < 2) errors.push("Name: Minimum 2 characters");
  if (!p.enrollmentNo || !/^[A-Za-z0-9-]{4,}$/.test(String(p.enrollmentNo))) {
    errors.push("Enrollment number: Minimum 4 alphanumeric characters");
  }
  if (!p.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.email))) {
    errors.push("Email: Enter a valid email address");
  }
  if (!p.phone || String(p.phone).trim().length < 7) errors.push("Phone: Enter a valid phone number");
  if (!p.classId) errors.push("Class: Select a class");
  if (!p.password || String(p.password).length < 6) errors.push("Password: Minimum 6 characters");
  if (errors.length) throw new ApiError(400, "Please fix the highlighted fields.", errors);

  const dup = await pool.query(
    "SELECT 1 FROM students WHERE UPPER(enrollment_no) = UPPER($1) OR LOWER(email) = LOWER($2)",
    [p.enrollmentNo.trim(), p.email.trim()]
  );
  if (dup.rowCount && dup.rowCount > 0) {
    throw new ApiError(400, "Enrollment number or email already exists.");
  }

  const cls = await pool.query("SELECT id FROM college_classes WHERE id = $1", [p.classId]);
  if (!cls.rowCount) throw new ApiError(400, "Class not found.");

  const sid = uid("stu");
  const now = new Date().toISOString();
  const hash = await bcrypt.hash(String(p.password), 10);
  await pool.query(
    `INSERT INTO students (id, enrollment_no, name, email, phone, parent_name, parent_phone, parent_alert_channel, branch, semester, section, class_id, active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true)`,
    [
      sid,
      String(p.enrollmentNo).trim().toUpperCase(),
      String(p.name).trim(),
      String(p.email).trim().toLowerCase(),
      String(p.phone).trim(),
      p.parentName ? String(p.parentName).trim() : null,
      p.parentPhone ? String(p.parentPhone).trim() : null,
      p.parentAlertChannel || "BOTH",
      p.branch,
      Number(p.semester),
      String(p.section).toUpperCase(),
      p.classId,
    ]
  );
  await pool.query(
    `INSERT INTO users (id, name, email, password_hash, role, person_id, created_at)
     VALUES ($1, $2, $3, $4, 'STUDENT', $5, $6)`,
    [uid("u"), String(p.name).trim(), String(p.email).trim().toLowerCase(), hash, sid, now]
  );
  return c.json(
    {
      id: sid,
      enrollmentNo: String(p.enrollmentNo).trim().toUpperCase(),
      name: String(p.name).trim(),
      email: String(p.email).trim().toLowerCase(),
      phone: String(p.phone).trim(),
      parentName: p.parentName ? String(p.parentName).trim() : null,
      parentPhone: p.parentPhone ? String(p.parentPhone).trim() : null,
      parentAlertChannel: p.parentAlertChannel || "BOTH",
      faceEnrolled: false,
      branch: p.branch,
      semester: Number(p.semester),
      section: String(p.section).toUpperCase(),
      classId: p.classId,
      active: true,
    },
    201
  );
});

app.put("/api/students/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  const p = await c.req.json<Record<string, any>>();
  const existing = await pool.query("SELECT * FROM students WHERE id = $1", [id]);
  if (!existing.rows[0]) throw new ApiError(404, "Student not found.");
  const cur = existing.rows[0];

  const name = String(p.name ?? cur.name).trim();
  const enrollmentNo = String(p.enrollmentNo ?? cur.enrollment_no).trim().toUpperCase();
  const email = String(p.email ?? cur.email).trim().toLowerCase();
  const phone = String(p.phone ?? cur.phone).trim();
  const parentName = p.parentName !== undefined ? (p.parentName ? String(p.parentName).trim() : null) : cur.parent_name;
  const parentPhone = p.parentPhone !== undefined ? (p.parentPhone ? String(p.parentPhone).trim() : null) : cur.parent_phone;
  const parentAlertChannel = p.parentAlertChannel ?? cur.parent_alert_channel ?? "BOTH";
  const branch = p.branch ?? cur.branch;
  const semester = p.semester ?? cur.semester;
  const section = p.section ? String(p.section).toUpperCase() : cur.section;
  const classId = p.classId ?? cur.class_id;
  const active = p.active ?? cur.active;

  await pool.query(
    `UPDATE students SET name=$1, enrollment_no=$2, email=$3, phone=$4, parent_name=$5, parent_phone=$6, parent_alert_channel=$7, branch=$8, semester=$9, section=$10, class_id=$11, active=$12 WHERE id=$13`,
    [name, enrollmentNo, email, phone, parentName, parentPhone, parentAlertChannel, branch, Number(semester), section, classId, Boolean(active), id]
  );
  if (p.password && String(p.password).trim().length > 0) {
    if (String(p.password).length < 6) throw new ApiError(400, "New password must be at least 6 characters.");
    const hash = await bcrypt.hash(String(p.password), 10);
    await pool.query("UPDATE users SET name=$1, email=$2, password_hash=$3 WHERE person_id=$4 AND role='STUDENT'", [
      name,
      email,
      hash,
      id,
    ]);
  } else {
    await pool.query("UPDATE users SET name=$1, email=$2 WHERE person_id=$3 AND role='STUDENT'", [name, email, id]);
  }
  return c.json({
    id,
    enrollmentNo,
    name,
    email,
    phone,
    parentName,
    parentPhone,
    parentAlertChannel,
    faceEnrolled: Boolean(cur.face_descriptor_json && String(cur.face_descriptor_json).trim().length > 2),
    branch,
    semester: Number(semester),
    section,
    classId,
    active: Boolean(active),
  });
});

app.delete("/api/students/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  await pool.query("DELETE FROM attendance_records WHERE student_id = $1", [id]);
  await pool.query("DELETE FROM notices WHERE target_student_id = $1", [id]);
  await pool.query("DELETE FROM users WHERE person_id = $1 AND role = 'STUDENT'", [id]);
  const del = await pool.query("DELETE FROM students WHERE id = $1", [id]);
  if (!del.rowCount) throw new ApiError(404, "Student not found.");
  return c.body(null, 204);
});

// ==================== TEACHERS ====================
app.get("/api/teachers", requireAuth, async (c) => {
  requireAdmin(c);
  const { rows } = await pool.query(`
    SELECT t.id, t.name, t.email, t.department, t.phone, t.employee_code, t.active,
           COUNT(s.id)::int AS subject_count
    FROM teachers t
    LEFT JOIN subjects s ON s.teacher_id = t.id
    GROUP BY t.id
    ORDER BY t.name ASC
  `);
  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      department: r.department,
      phone: r.phone,
      employeeCode: r.employee_code,
      active: r.active,
      subjectCount: r.subject_count,
    }))
  );
});

app.get("/api/teachers/:id", requireAuth, async (c) => {
  const user = currentUser(c);
  const id = c.req.param("id");
  if (user.role === "STUDENT") throw new ApiError(403, "You don't have permission to perform this action.");
  if (user.role === "TEACHER" && id !== user.personId) throw new ApiError(403, "You can only view your own profile.");
  const { rows } = await pool.query(
    "SELECT id, name, email, department, phone, employee_code, active FROM teachers WHERE id = $1",
    [id]
  );
  if (!rows[0]) throw new ApiError(404, "Teacher not found.");
  const r = rows[0];
  return c.json({
    id: r.id,
    name: r.name,
    email: r.email,
    department: r.department,
    phone: r.phone,
    employeeCode: r.employee_code,
    active: r.active,
  });
});

app.post("/api/teachers", requireAuth, async (c) => {
  requireAdmin(c);
  const p = await c.req.json<Record<string, any>>();
  const errors: string[] = [];
  if (!p.name || String(p.name).trim().length < 2) errors.push("Name: Minimum 2 characters");
  if (!p.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.email))) errors.push("Email: Enter a valid email address");
  if (!p.department) errors.push("Department: Required");
  if (!p.phone || String(p.phone).trim().length < 7) errors.push("Phone: Enter a valid phone number");
  if (!p.password || String(p.password).length < 6) errors.push("Password: Minimum 6 characters");
  if (errors.length) throw new ApiError(400, "Please fix the highlighted fields.", errors);

  const tid = uid("t");
  const now = new Date().toISOString();
  const hash = await bcrypt.hash(String(p.password), 10);
  await pool.query(
    `INSERT INTO teachers (id, name, email, department, phone, employee_code, active)
     VALUES ($1, $2, $3, $4, $5, $6, true)`,
    [tid, String(p.name).trim(), String(p.email).trim().toLowerCase(), p.department, String(p.phone).trim(), p.employeeCode ?? null]
  );
  await pool.query(
    `INSERT INTO users (id, name, email, password_hash, role, person_id, created_at)
     VALUES ($1, $2, $3, $4, 'TEACHER', $5, $6)`,
    [uid("u"), String(p.name).trim(), String(p.email).trim().toLowerCase(), hash, tid, now]
  );
  return c.json(
    {
      id: tid,
      name: String(p.name).trim(),
      email: String(p.email).trim().toLowerCase(),
      department: p.department,
      phone: String(p.phone).trim(),
      employeeCode: p.employeeCode ?? null,
      active: true,
    },
    201
  );
});

app.put("/api/teachers/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  const p = await c.req.json<Record<string, any>>();
  const existing = await pool.query("SELECT * FROM teachers WHERE id = $1", [id]);
  if (!existing.rows[0]) throw new ApiError(404, "Teacher not found.");
  const cur = existing.rows[0];
  const name = String(p.name ?? cur.name).trim();
  const email = String(p.email ?? cur.email).trim().toLowerCase();
  const department = p.department ?? cur.department;
  const phone = String(p.phone ?? cur.phone).trim();
  const employeeCode = p.employeeCode ?? cur.employee_code;
  const active = p.active ?? cur.active;

  await pool.query(
    "UPDATE teachers SET name=$1, email=$2, department=$3, phone=$4, employee_code=$5, active=$6 WHERE id=$7",
    [name, email, department, phone, employeeCode, Boolean(active), id]
  );
  if (p.password && String(p.password).trim().length > 0) {
    const hash = await bcrypt.hash(String(p.password), 10);
    await pool.query("UPDATE users SET name=$1, email=$2, password_hash=$3 WHERE person_id=$4 AND role='TEACHER'", [
      name,
      email,
      hash,
      id,
    ]);
  } else {
    await pool.query("UPDATE users SET name=$1, email=$2 WHERE person_id=$3 AND role='TEACHER'", [name, email, id]);
  }
  return c.json({ id, name, email, department, phone, employeeCode, active: Boolean(active) });
});

app.delete("/api/teachers/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  await pool.query("UPDATE subjects SET teacher_id = NULL WHERE teacher_id = $1", [id]);
  await pool.query("DELETE FROM users WHERE person_id = $1 AND role = 'TEACHER'", [id]);
  const del = await pool.query("DELETE FROM teachers WHERE id = $1", [id]);
  if (!del.rowCount) throw new ApiError(404, "Teacher not found.");
  return c.body(null, 204);
});

// ==================== SUBJECTS ====================
app.get("/api/subjects", requireAuth, async (c) => {
  const { rows } = await pool.query(`${SUBJECT_JOIN_SQL} ORDER BY s.code ASC`);
  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      code: r.code,
      subjectType: r.subject_type,
      department: r.department,
      semester: r.semester,
      teacherId: r.teacher_id,
      teacherName: r.teacher_name ?? "Unassigned",
      employeeCode: r.employee_code,
      teacherDepartment: r.teacher_department,
    }))
  );
});

app.post("/api/subjects", requireAuth, async (c) => {
  requireAdmin(c);
  const p = await c.req.json<Record<string, any>>();
  if (!p.name || !p.code || !p.teacherId) throw new ApiError(400, "Please fill all required subject fields.");
  const id = uid("sub");
  await pool.query(
    `INSERT INTO subjects (id, name, code, subject_type, department, semester, teacher_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, String(p.name).trim(), String(p.code).trim().toUpperCase(), p.subjectType || "Theory", p.department, Number(p.semester), p.teacherId]
  );
  return c.json({ id, name: p.name, code: String(p.code).trim().toUpperCase(), subjectType: p.subjectType || "Theory", department: p.department, semester: Number(p.semester), teacherId: p.teacherId }, 201);
});

app.put("/api/subjects/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  const p = await c.req.json<Record<string, any>>();
  const cur = await pool.query("SELECT * FROM subjects WHERE id = $1", [id]);
  if (!cur.rows[0]) throw new ApiError(404, "Subject not found.");
  const s = cur.rows[0];
  await pool.query(
    "UPDATE subjects SET name=$1, code=$2, subject_type=$3, department=$4, semester=$5, teacher_id=$6 WHERE id=$7",
    [
      String(p.name ?? s.name).trim(),
      String(p.code ?? s.code).trim().toUpperCase(),
      p.subjectType ?? s.subject_type,
      p.department ?? s.department,
      Number(p.semester ?? s.semester),
      p.teacherId ?? s.teacher_id,
      id,
    ]
  );
  return c.json({ id, name: p.name ?? s.name, code: String(p.code ?? s.code).trim().toUpperCase(), subjectType: p.subjectType ?? s.subject_type, department: p.department ?? s.department, semester: Number(p.semester ?? s.semester), teacherId: p.teacherId ?? s.teacher_id });
});

app.delete("/api/subjects/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  await pool.query("DELETE FROM attendance_records WHERE subject_id = $1", [id]);
  const del = await pool.query("DELETE FROM subjects WHERE id = $1", [id]);
  if (!del.rowCount) throw new ApiError(404, "Subject not found.");
  return c.body(null, 204);
});

// ==================== CLASSES ====================
app.get("/api/classes", requireAuth, async (c) => {
  const { rows } = await pool.query(`
    SELECT c.id, c.name, c.branch, c.semester, c.section, c.academic_year,
           (SELECT COUNT(*)::int FROM students st WHERE st.class_id = c.id) AS student_count,
           (SELECT COUNT(*)::int FROM subjects sub WHERE sub.department = c.branch AND sub.semester = c.semester) AS subject_count
    FROM college_classes c
    ORDER BY c.name ASC
  `);
  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      branch: r.branch,
      semester: r.semester,
      section: r.section,
      academicYear: r.academic_year,
      studentCount: r.student_count,
      subjectCount: r.subject_count,
    }))
  );
});

app.post("/api/classes", requireAuth, async (c) => {
  requireAdmin(c);
  const p = await c.req.json<Record<string, any>>();
  if (!p.name || !p.academicYear) throw new ApiError(400, "Class name and academic year are required.");
  const id = uid("c");
  await pool.query(
    "INSERT INTO college_classes (id, name, branch, semester, section, academic_year) VALUES ($1, $2, $3, $4, $5, $6)",
    [id, String(p.name).trim().toUpperCase(), p.branch, Number(p.semester), String(p.section).toUpperCase(), p.academicYear]
  );
  return c.json({ id, name: String(p.name).trim().toUpperCase(), branch: p.branch, semester: Number(p.semester), section: String(p.section).toUpperCase(), academicYear: p.academicYear }, 201);
});

app.put("/api/classes/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  const p = await c.req.json<Record<string, any>>();
  const cur = await pool.query("SELECT * FROM college_classes WHERE id = $1", [id]);
  if (!cur.rows[0]) throw new ApiError(404, "Class not found.");
  const cls = cur.rows[0];
  await pool.query(
    "UPDATE college_classes SET name=$1, branch=$2, semester=$3, section=$4, academic_year=$5 WHERE id=$6",
    [
      String(p.name ?? cls.name).trim().toUpperCase(),
      p.branch ?? cls.branch,
      Number(p.semester ?? cls.semester),
      String(p.section ?? cls.section).toUpperCase(),
      p.academicYear ?? cls.academic_year,
      id,
    ]
  );
  return c.json({ id, name: String(p.name ?? cls.name).trim().toUpperCase(), branch: p.branch ?? cls.branch, semester: Number(p.semester ?? cls.semester), section: String(p.section ?? cls.section).toUpperCase(), academicYear: p.academicYear ?? cls.academic_year });
});

app.delete("/api/classes/:id", requireAuth, async (c) => {
  requireAdmin(c);
  const id = c.req.param("id");
  await pool.query("UPDATE students SET class_id = NULL WHERE class_id = $1", [id]);
  const del = await pool.query("DELETE FROM college_classes WHERE id = $1", [id]);
  if (!del.rowCount) throw new ApiError(404, "Class not found.");
  return c.body(null, 204);
});

// ==================== ATTENDANCE ====================
app.get("/api/attendance/session", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role === "STUDENT") throw new ApiError(403, "You don't have permission to perform this action.");
  const classId = c.req.query("classId") ?? "";
  const subjectId = c.req.query("subjectId") ?? "";
  const date = c.req.query("date") ?? todayISO();

  const subRes = await pool.query("SELECT id, teacher_id FROM subjects WHERE id = $1", [subjectId]);
  if (!subRes.rows[0]) throw new ApiError(404, "Subject not found.");
  if (user.role === "TEACHER" && subRes.rows[0].teacher_id !== user.personId) {
    throw new ApiError(403, "You can only mark attendance for your own subjects.");
  }

  const stuRes = await pool.query(
    "SELECT id, enrollment_no, name FROM students WHERE class_id = $1 AND active = true ORDER BY enrollment_no ASC",
    [classId]
  );
  const existingRes = await pool.query(
    "SELECT id, student_id, status FROM attendance_records WHERE subject_id = $1 AND class_id = $2 AND date = $3",
    [subjectId, classId, date]
  );
  const existing: Record<string, { status: string; recordId: string }> = {};
  for (const r of existingRes.rows) {
    existing[r.student_id] = { status: r.status, recordId: r.id };
  }
  return c.json({
    students: stuRes.rows.map((s) => ({ id: s.id, enrollmentNo: s.enrollment_no, name: s.name })),
    existing,
    editable: true,
  });
});

app.post("/api/attendance", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role === "STUDENT") throw new ApiError(403, "You don't have permission to perform this action.");
  const p = await c.req.json<{
    classId: string;
    subjectId: string;
    date: string;
    records: { studentId: string; status: "PRESENT" | "ABSENT" }[];
  }>();

  const subRes = await pool.query("SELECT id, teacher_id FROM subjects WHERE id = $1", [p.subjectId]);
  if (!subRes.rows[0]) throw new ApiError(404, "Subject not found.");
  const teacherId = subRes.rows[0].teacher_id;
  if (user.role === "TEACHER" && teacherId !== user.personId) {
    throw new ApiError(403, "You can only save attendance for your own subjects.");
  }
  if (!p.date || p.date > todayISO()) {
    throw new ApiError(400, "Attendance cannot be marked for a future date.");
  }
  if (!p.records || p.records.length === 0) {
    throw new ApiError(400, "No attendance records provided.");
  }

  const now = new Date().toISOString();
  let saved = 0;
  let updated = 0;
  for (const rec of p.records) {
    const existing = await pool.query(
      "SELECT id FROM attendance_records WHERE student_id = $1 AND subject_id = $2 AND date = $3",
      [rec.studentId, p.subjectId, p.date]
    );
    if (existing.rows[0]) {
      await pool.query(
        "UPDATE attendance_records SET status = $1, teacher_id = $2, class_id = $3, updated_at = $4 WHERE id = $5",
        [rec.status, teacherId, p.classId, now, existing.rows[0].id]
      );
      updated++;
    } else {
      await pool.query(
        `INSERT INTO attendance_records (id, student_id, subject_id, teacher_id, class_id, date, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
        [uid("ar"), rec.studentId, p.subjectId, teacherId, p.classId, p.date, rec.status, now]
      );
      saved++;
    }
  }
  return c.json({ saved, updated });
});

app.put("/api/attendance/:id", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role === "STUDENT") throw new ApiError(403, "You don't have permission to perform this action.");
  const id = c.req.param("id");
  const { status } = await c.req.json<{ status: "PRESENT" | "ABSENT" }>();
  const existing = await pool.query("SELECT teacher_id FROM attendance_records WHERE id = $1", [id]);
  if (!existing.rows[0]) throw new ApiError(404, "Attendance record not found.");
  if (user.role === "TEACHER" && existing.rows[0].teacher_id !== user.personId) {
    throw new ApiError(403, "You can only edit attendance you marked.");
  }
  await pool.query("UPDATE attendance_records SET status = $1, updated_at = $2 WHERE id = $3", [
    status,
    new Date().toISOString(),
    id,
  ]);
  const { rows } = await pool.query<RawAttendanceRow>(`${ATTENDANCE_JOIN_SQL} WHERE ar.id = $1`, [id]);
  return c.json(toAttendanceDto(rows[0]));
});

app.get("/api/attendance", requireAuth, async (c) => {
  const user = currentUser(c);
  const classId = c.req.query("classId");
  const subjectId = c.req.query("subjectId");
  const studentId = user.role === "STUDENT" ? user.personId : c.req.query("studentId");
  const status = c.req.query("status");
  const from = c.req.query("from");
  const to = c.req.query("to");
  const query = c.req.query("query")?.trim().toLowerCase();
  const page = Math.max(1, Number(c.req.query("page") ?? 1));
  const size = Math.min(200, Math.max(1, Number(c.req.query("size") ?? 25)));

  const clauses: string[] = [];
  const params: any[] = [];
  const add = (cond: string, val: any) => {
    params.push(val);
    clauses.push(cond.replace("$?", `$${params.length}`));
  };

  if (user.role === "TEACHER") add("ar.teacher_id = $?", user.personId);
  if (classId) add("ar.class_id = $?", classId);
  if (subjectId) add("ar.subject_id = $?", subjectId);
  if (studentId) add("ar.student_id = $?", studentId);
  if (status) add("ar.status = $?", status);
  if (from) add("ar.date >= $?", from);
  if (to) add("ar.date <= $?", to);
  if (query) {
    params.push(`%${query}%`);
    const idx = `$${params.length}`;
    clauses.push(`(LOWER(st.name) LIKE ${idx} OR LOWER(st.enrollment_no) LIKE ${idx} OR LOWER(sub.name) LIKE ${idx} OR LOWER(sub.code) LIKE ${idx})`);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await pool.query<RawAttendanceRow>(
    `${ATTENDANCE_JOIN_SQL} ${where} ORDER BY ar.date DESC, ar.updated_at DESC`,
    params
  );

  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const start = (page - 1) * size;
  return c.json({
    rows: rows.slice(start, start + size).map(toAttendanceDto),
    total,
    page,
    size,
    pages,
  });
});

// ==================== STATS ====================
app.get("/api/stats/admin", requireAuth, async (c) => {
  requireAdmin(c);
  const [recRes, subRes, countsRes] = await Promise.all([
    pool.query<RawAttendanceRow>(ATTENDANCE_JOIN_SQL),
    pool.query<RawSubject>(SUBJECT_JOIN_SQL),
    pool.query(
      `SELECT (SELECT COUNT(*)::int FROM students) AS students,
              (SELECT COUNT(*)::int FROM teachers) AS teachers,
              (SELECT COUNT(*)::int FROM college_classes) AS classes`
    ),
  ]);
  const recs = recRes.rows;
  const present = recs.filter((r) => r.status === "PRESENT").length;
  const lows = studentSummaries(recs)
    .filter((s) => s.total > 0 && isLow(s.percent))
    .slice(0, 8);
  const cnt = countsRes.rows[0];
  return c.json({
    students: cnt.students,
    teachers: cnt.teachers,
    subjects: subRes.rows.length,
    classes: cnt.classes,
    today: dayStat(recs),
    averagePercent: pct(present, recs.length),
    presentTotal: present,
    absentTotal: recs.length - present,
    lowStudents: lows,
    subjectwise: subjectSummaries(recs, subRes.rows),
    trend: trendPoints(recs, 14),
    sessions: sessionInfos(recs, 10),
  });
});

app.get("/api/stats/teacher", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role !== "TEACHER") throw new ApiError(403, "You don't have permission to perform this action.");
  const subRes = await pool.query<RawSubject>(`${SUBJECT_JOIN_SQL} WHERE s.teacher_id = $1`, [user.personId]);
  const mySubjects = subRes.rows;
  const subIds = mySubjects.map((s) => s.id);
  const recRes = subIds.length
    ? await pool.query<RawAttendanceRow>(`${ATTENDANCE_JOIN_SQL} WHERE ar.subject_id = ANY($1::text[])`, [subIds])
    : { rows: [] as RawAttendanceRow[] };
  const clsRes = await pool.query("SELECT id, branch, semester FROM college_classes");
  const matching = clsRes.rows.filter((cls) =>
    mySubjects.some((s) => s.department === cls.branch && s.semester === cls.semester)
  );
  const classIds = matching.map((m) => m.id);
  const stuCountRes = classIds.length
    ? await pool.query<{ cnt: number }>("SELECT COUNT(*)::int AS cnt FROM students WHERE class_id = ANY($1::text[])", [
        classIds,
      ])
    : { rows: [{ cnt: 0 }] };
  const recs = recRes.rows;
  const present = recs.filter((r) => r.status === "PRESENT").length;
  return c.json({
    subjects: subjectSummaries(recs, mySubjects),
    classIds,
    totalStudents: stuCountRes.rows[0].cnt,
    today: dayStat(recs),
    averagePercent: pct(present, recs.length),
    recentSessions: sessionInfos(recs, 8),
  });
});

app.get("/api/stats/student", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role !== "STUDENT") throw new ApiError(403, "You don't have permission to perform this action.");
  const [recRes, stuRes] = await Promise.all([
    pool.query<RawAttendanceRow>(`${ATTENDANCE_JOIN_SQL} WHERE ar.student_id = $1 ORDER BY ar.date DESC`, [
      user.personId,
    ]),
    pool.query("SELECT branch, semester FROM students WHERE id = $1", [user.personId]),
  ]);
  const recs = recRes.rows;
  const attended = recs.filter((r) => r.status === "PRESENT").length;
  const stu = stuRes.rows[0];
  const subRes = stu
    ? await pool.query<RawSubject>(`${SUBJECT_JOIN_SQL} WHERE s.department = $1 AND s.semester = $2`, [
        stu.branch,
        stu.semester,
      ])
    : { rows: [] as RawSubject[] };
  const subjects = subjectSummaries(recs, subRes.rows.length ? subRes.rows : null);
  return c.json({
    overall: {
      total: recs.length,
      attended,
      missed: recs.length - attended,
      percent: pct(attended, recs.length),
    },
    subjects,
    lowCount: subjects.filter((s) => isLow(s.percent)).length,
    trend: trendPoints(recs, 14),
    recent: recs.slice(0, 10).map(toAttendanceDto),
  });
});

// ==================== REPORTS ====================
async function handleReport(c: any, defaultType: string) {
  const user = currentUser(c);
  if (user.role === "STUDENT") throw new ApiError(403, "You don't have permission to perform this action.");
  const type = c.req.query("type") || defaultType;
  const date = c.req.query("date") || todayISO();
  const month = c.req.query("month") || todayISO().slice(0, 7);
  const classId = c.req.query("classId");
  const subjectId = c.req.query("subjectId");

  const recRes =
    user.role === "TEACHER"
      ? await pool.query<RawAttendanceRow>(`${ATTENDANCE_JOIN_SQL} WHERE ar.teacher_id = $1`, [user.personId])
      : await pool.query<RawAttendanceRow>(ATTENDANCE_JOIN_SQL);
  let recs = recRes.rows;
  if (classId) recs = recs.filter((r) => r.class_id === classId);
  if (subjectId) recs = recs.filter((r) => r.subject_id === subjectId);

  if (type === "daily") {
    const dayRecs = recs.filter((r) => isoDate(r.date) === date);
    const present = dayRecs.filter((r) => r.status === "PRESENT").length;
    const sessions = new Set(dayRecs.map((r) => `${r.class_id}|${r.subject_id}`)).size;
    return c.json({
      type: "daily",
      title: `Daily Attendance — ${date}`,
      summary: [
        { label: "Sessions", value: String(sessions) },
        { label: "Present", value: String(present) },
        { label: "Absent", value: String(dayRecs.length - present) },
        { label: "Attendance", value: `${dash(pct(present, dayRecs.length))}%` },
      ],
      columns: ["Enrollment", "Student", "Class", "Subject", "Status", "Marked By"],
      rows: dayRecs.map((r) => [
        r.enrollment_no ?? "",
        r.student_name ?? "",
        r.class_name ?? "—",
        `${r.subject_code ?? ""} · ${r.subject_name ?? ""}`,
        r.status,
        r.teacher_name ?? "",
      ]),
    });
  }

  if (type === "monthly") {
    const mRecs = recs.filter((r) => isoDate(r.date).startsWith(month));
    const present = mRecs.filter((r) => r.status === "PRESENT").length;
    const summaries = subjectSummaries(mRecs, null);
    return c.json({
      type: "monthly",
      title: `Monthly Attendance — ${month}`,
      summary: [
        { label: "Total Records", value: String(mRecs.length) },
        { label: "Present", value: String(present) },
        { label: "Absent", value: String(mRecs.length - present) },
        { label: "Attendance", value: `${dash(pct(present, mRecs.length))}%` },
      ],
      columns: ["Code", "Subject", "Sessions", "Present", "Absent", "Attendance %"],
      rows: summaries.map((s) => {
        const sc = new Set(mRecs.filter((r) => r.subject_id === s.subjectId).map((r) => isoDate(r.date))).size;
        return [s.code, s.name, sc, s.attended, s.total - s.attended, s.percent ?? "—"];
      }),
    });
  }

  const lows = studentSummaries(recs).filter((s) => s.total > 0 && isLow(s.percent));
  return c.json({
    type: "low",
    title: "Low Attendance Students (< 75%)",
    summary: [
      { label: "Flagged Students", value: String(lows.length) },
      { label: "Threshold", value: "75%" },
    ],
    columns: ["Enrollment", "Student", "Class", "Attended", "Total", "Attendance %", "Classes Needed"],
    rows: lows.map((s) => [s.enrollmentNo, s.name, s.className, s.attended, s.total, s.percent ?? "—", s.needed]),
  });
}

app.get("/api/reports/attendance", requireAuth, (c) => handleReport(c, "daily"));
app.get("/api/reports/low-attendance", requireAuth, (c) => handleReport(c, "low"));

// ==================== NOTICES ====================
app.get("/api/notices", requireAuth, async (c) => {
  const user = currentUser(c);
  let rows;
  if (user.role === "STUDENT") {
    const stu = await pool.query("SELECT class_id FROM students WHERE id = $1", [user.personId]);
    const classId = stu.rows[0]?.class_id ?? null;
    rows = (
      await pool.query(
        `SELECT n.*, c.name AS target_class_name, s.name AS target_student_name
         FROM notices n
         LEFT JOIN college_classes c ON c.id = n.target_class_id
         LEFT JOIN students s ON s.id = n.target_student_id
         WHERE n.target_type = 'ALL'
            OR (n.target_type = 'CLASS' AND n.target_class_id = $1)
            OR (n.target_type = 'STUDENT' AND n.target_student_id = $2)
         ORDER BY n.created_at DESC`,
        [classId, user.personId]
      )
    ).rows;
  } else {
    rows = (
      await pool.query(
        `SELECT n.*, c.name AS target_class_name, s.name AS target_student_name
         FROM notices n
         LEFT JOIN college_classes c ON c.id = n.target_class_id
         LEFT JOIN students s ON s.id = n.target_student_id
         ORDER BY n.created_at DESC`
      )
    ).rows;
  }
  return c.json(
    rows.map((r) => ({
      id: r.id,
      title: r.title,
      content: r.content,
      targetType: r.target_type,
      targetClassId: r.target_class_id,
      targetClassName: r.target_class_name,
      targetStudentId: r.target_student_id,
      targetStudentName: r.target_student_name,
      priority: r.priority,
      postedById: r.posted_by_id,
      postedByName: r.posted_by_name,
      postedByRole: r.posted_by_role,
      createdAt: new Date(r.created_at).toISOString(),
      attachmentName: r.attachment_name ?? null,
      attachmentType: r.attachment_type ?? null,
      attachmentSize: r.attachment_size ? Number(r.attachment_size) : null,
      attachmentData: r.attachment_data ?? null,
    }))
  );
});

app.post("/api/notices", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role !== "ADMIN" && user.role !== "TEACHER") {
    throw new ApiError(403, "Only admins and teachers can send notices.");
  }
  const p = await c.req.json<Record<string, any>>();
  if (!p.title?.trim() || !p.content?.trim() || !p.targetType) {
    throw new ApiError(400, "Title, content, and target type are required.");
  }
  const id = uid("notice");
  const now = new Date().toISOString();
  const priority = String(p.priority ?? "NORMAL").toUpperCase() === "URGENT" ? "URGENT" : "NORMAL";

  let attachmentName: string | null = null;
  let attachmentType: string | null = null;
  let attachmentSize: number | null = null;
  let attachmentData: string | null = null;

  if (p.attachmentData && String(p.attachmentData).trim()) {
    if (String(p.attachmentData).length > 7_500_000) {
      throw new ApiError(400, "Attachment exceeds 5 MB limit.");
    }
    attachmentName = p.attachmentName ? String(p.attachmentName).trim() : "attachment";
    attachmentType = p.attachmentType ? String(p.attachmentType).trim() : "application/octet-stream";
    const lowerName = attachmentName.toLowerCase();
    if (lowerName.endsWith(".exe") || lowerName.endsWith(".js") || lowerName.endsWith(".html") || lowerName.endsWith(".htm") || lowerName.endsWith(".svg")) {
      throw new ApiError(400, "Unsupported attachment file type.");
    }
    attachmentSize = p.attachmentSize ? Number(p.attachmentSize) : null;
    attachmentData = String(p.attachmentData);
  }

  await pool.query(
    `INSERT INTO notices (id, title, content, target_type, target_class_id, target_student_id, priority, posted_by_id, posted_by_name, posted_by_role, created_at, attachment_name, attachment_type, attachment_size, attachment_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
    [
      id,
      p.title.trim(),
      p.content.trim(),
      p.targetType,
      p.targetClassId ?? null,
      p.targetStudentId ?? null,
      priority,
      user.id,
      user.name,
      user.role,
      now,
      attachmentName,
      attachmentType,
      attachmentSize,
      attachmentData,
    ]
  );
  return c.json(
    {
      id,
      title: p.title.trim(),
      content: p.content.trim(),
      targetType: p.targetType,
      targetClassId: p.targetClassId ?? null,
      targetStudentId: p.targetStudentId ?? null,
      priority,
      postedById: user.id,
      postedByName: user.name,
      postedByRole: user.role,
      createdAt: now,
      attachmentName,
      attachmentType,
      attachmentSize,
      attachmentData,
    },
    201
  );
});

app.delete("/api/notices/:id", requireAuth, async (c) => {
  const user = currentUser(c);
  const id = c.req.param("id");
  const existing = await pool.query("SELECT posted_by_id FROM notices WHERE id = $1", [id]);
  if (!existing.rows[0]) throw new ApiError(404, "Notice not found.");
  if (user.role !== "ADMIN" && existing.rows[0].posted_by_id !== user.id) {
    throw new ApiError(403, "You don't have permission to delete this notice.");
  }
  await pool.query("DELETE FROM notices WHERE id = $1", [id]);
  return c.body(null, 204);
});

// ==================== TIMETABLE ====================
async function buildTimeTablePayload(c: any, requestedClassId?: string) {
  const user = currentUser(c);
  let classId = requestedClassId || c.req.query("classId");
  let studentName = "VISHAL KUMAR YADAV (250153137)";
  let rollNo = "2500331530322";

  if (user.role === "STUDENT" && user.personId) {
    const stu = await pool.query("SELECT id, name, enrollment_no, class_id FROM students WHERE id = $1", [user.personId]);
    if (stu.rows[0]) {
      studentName = `${stu.rows[0].name} (${stu.rows[0].id})`;
      rollNo = stu.rows[0].enrollment_no;
      if (stu.rows[0].class_id) classId = stu.rows[0].class_id;
    }
  }

  const clsRes = classId
    ? await pool.query("SELECT * FROM college_classes WHERE id = $1", [classId])
    : await pool.query("SELECT * FROM college_classes WHERE id = 'c_aiml_e'").then((r) =>
        r.rowCount ? r : pool.query("SELECT * FROM college_classes ORDER BY id ASC LIMIT 1")
      );
  const cls = clsRes.rows[0];
  const entriesRes = cls
    ? await pool.query(
        "SELECT * FROM timetable_entries WHERE class_id = $1 ORDER BY day_of_week ASC, slot_index ASC",
        [cls.id]
      )
    : await pool.query("SELECT * FROM timetable_entries ORDER BY day_of_week ASC, slot_index ASC");

  return {
    classId: cls?.id ?? "c_aiml_e",
    className: cls?.name ?? "AIML-E 3(G2)",
    branch: cls?.branch ?? "CSE-AIML",
    semester: cls?.semester ?? 3,
    section: cls?.section ?? "E",
    studentName,
    rollNo,
    registrationDate: "22-Jul-2026",
    entries: entriesRes.rows.map((e) => ({
      id: e.id,
      dayOfWeek: e.day_of_week,
      slotIndex: e.slot_index,
      timeSlot: e.time_slot,
      subjectCode: e.subject_code,
      subjectName: e.subject_name,
      subjectType: e.subject_type,
      teacherName: e.teacher_name,
      employeeCode: e.employee_code,
      department: e.department,
      groupType: e.group_type,
      splitDisplay: e.split_display,
      isBreak: e.is_break,
    })),
    directory: TIMETABLE_DIRECTORY,
  };
}

app.get("/api/timetable", requireAuth, async (c) => c.json(await buildTimeTablePayload(c)));

app.get("/api/timetable/export", requireAuth, async (c) => {
  const classId = c.req.query("classId") || "c_aiml_e";
  const entriesRes = await pool.query(
    "SELECT * FROM timetable_entries WHERE class_id = $1 ORDER BY day_of_week ASC, slot_index ASC",
    [classId]
  );
  const csv = exportTimeTableToCsv(entriesRes.rows);
  return c.body(csv, 200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="timetable.csv"',
  });
});

app.post("/api/timetable/import", requireAuth, async (c) => {
  const user = currentUser(c);
  if (user.role !== "ADMIN" && user.role !== "TEACHER") {
    throw new ApiError(403, "Only admins or teachers can import timetables.");
  }
  const body = await c.req.parseBody();
  const file = body["file"];
  if (!file || typeof file === "string") {
    throw new ApiError(400, "Please select a non-empty CSV file.");
  }
  const csvContent = await file.text();
  if (!csvContent.trim()) {
    throw new ApiError(400, "Uploaded CSV file is empty.");
  }

  let classId = c.req.query("classId");
  if (!classId) {
    const first = await pool.query("SELECT id FROM college_classes WHERE id = 'c_aiml_e'");
    classId = first.rows[0]?.id ?? (await pool.query("SELECT id FROM college_classes ORDER BY id ASC LIMIT 1")).rows[0]?.id;
  }
  if (!classId) throw new ApiError(404, "No target class found.");

  const clsRes = await pool.query("SELECT * FROM college_classes WHERE id = $1", [classId]);
  if (!clsRes.rows[0]) throw new ApiError(404, `Class not found: ${classId}`);

  const parsed = parseTimeTableCsv(classId, csvContent);
  if (parsed.length === 0) {
    throw new ApiError(400, "No valid timetable entries were found in the CSV file.");
  }
  const importedCount = await saveTimeTableEntries(pool, classId, parsed);
  const timetable = await buildTimeTablePayload(c, classId);

  return c.json({
    classId,
    className: clsRes.rows[0].name,
    importedCount,
    message: `Imported ${importedCount} timetable entries for ${clsRes.rows[0].name}.`,
    timetable,
  });
});

app.get("/api/timetable/:classId", requireAuth, async (c) =>
  c.json(await buildTimeTablePayload(c, c.req.param("classId")))
);

// ==================== SMART AI ATTENDANCE & PARENT ALERTS ====================
registerSmartRoutes(app, pool, requireAuth);

// ==================== DPDP PRIVACY & GOVERNANCE ====================
registerPrivacyRoutes(app, pool, requireAuth);

// ==================== SYSTEM ====================
app.post("/api/system/reset-demo", requireAuth, async (c) => {
  requireAdmin(c);
  await reseedDemoData();
  return c.body(null, 204);
});

app.post("/api/system/export", requireAuth, async (c) => {
  currentUser(c);
  const { rows } = await pool.query<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM attendance_records");
  return c.json({ date: todayISO(), count: Number(rows[0]?.cnt ?? 0) });
});

export default app;
