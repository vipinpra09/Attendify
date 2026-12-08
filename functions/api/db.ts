import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";
import { parseEnv } from "@neon/env";
import bcrypt from "bcryptjs";
import config from "../../neon";
import { DEFAULT_AIML_E_CSV, parseTimeTableCsv, saveTimeTableEntries } from "./smart";

const { postgres } = parseEnv(config, ["DATABASE_URL"]);

export const pool = new Pool({
  connectionString: postgres.databaseUrl,
  max: 5,
});

attachDatabasePool(pool);

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      await ensureSmartSchema();
      await seedIfEmpty();
      await ensureDefaultTimeTable();
      await ensureDemoRosterAndFaces();
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function ensureSmartSchema(): Promise<void> {
  await pool.query(`
    ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_name VARCHAR(120);
    ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_phone VARCHAR(30);
    ALTER TABLE students ADD COLUMN IF NOT EXISTS parent_alert_channel VARCHAR(20) DEFAULT 'BOTH';
    ALTER TABLE students ADD COLUMN IF NOT EXISTS face_descriptor_json TEXT;
    ALTER TABLE students ADD COLUMN IF NOT EXISTS face_registered_at TIMESTAMPTZ;
    ALTER TABLE students ADD COLUMN IF NOT EXISTS institution_id VARCHAR(64) DEFAULT 'default_inst';
    ALTER TABLE students ADD COLUMN IF NOT EXISTS is_minor BOOLEAN DEFAULT FALSE;
    ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_name VARCHAR(120);
    ALTER TABLE students ADD COLUMN IF NOT EXISTS guardian_verified_at TIMESTAMPTZ;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS institution_id VARCHAR(64) DEFAULT 'default_inst';
    ALTER TABLE teachers ADD COLUMN IF NOT EXISTS institution_id VARCHAR(64) DEFAULT 'default_inst';
    ALTER TABLE college_classes ADD COLUMN IF NOT EXISTS institution_id VARCHAR(64) DEFAULT 'default_inst';
    ALTER TABLE notices ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(255);
    ALTER TABLE notices ADD COLUMN IF NOT EXISTS attachment_type VARCHAR(120);
    ALTER TABLE notices ADD COLUMN IF NOT EXISTS attachment_size BIGINT;
    ALTER TABLE notices ADD COLUMN IF NOT EXISTS attachment_data TEXT;

    CREATE TABLE IF NOT EXISTS consent_records (
      id VARCHAR(96) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      institution_id VARCHAR(64) NOT NULL DEFAULT 'default_inst',
      purpose_code VARCHAR(80) NOT NULL,
      purpose_title VARCHAR(200) NOT NULL,
      notice_version VARCHAR(40) NOT NULL,
      lawful_basis VARCHAR(60) NOT NULL,
      status VARCHAR(20) NOT NULL,
      granted_at TIMESTAMPTZ,
      withdrawn_at TIMESTAMPTZ,
      ip_address VARCHAR(64),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, purpose_code)
    );

    CREATE TABLE IF NOT EXISTS privacy_requests (
      id VARCHAR(96) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      institution_id VARCHAR(64) NOT NULL DEFAULT 'default_inst',
      request_type VARCHAR(30) NOT NULL,
      status VARCHAR(20) NOT NULL,
      details_json TEXT,
      retention_check_note TEXT,
      resolution_note TEXT,
      reviewed_by VARCHAR(64),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS privacy_complaints (
      id VARCHAR(96) PRIMARY KEY,
      user_id VARCHAR(64) NOT NULL,
      institution_id VARCHAR(64) NOT NULL DEFAULT 'default_inst',
      category VARCHAR(60) NOT NULL,
      subject VARCHAR(200) NOT NULL,
      description TEXT NOT NULL,
      attachment_ref VARCHAR(255),
      status VARCHAR(30) NOT NULL,
      response_text TEXT,
      responded_by VARCHAR(64),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS data_retention_policies (
      id VARCHAR(96) PRIMARY KEY,
      institution_id VARCHAR(64) NOT NULL DEFAULT 'default_inst',
      data_category VARCHAR(80) NOT NULL,
      retention_days INT NOT NULL DEFAULT 0,
      legal_basis VARCHAR(200) NOT NULL,
      auto_delete_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      anonymize_on_expiry BOOLEAN NOT NULL DEFAULT TRUE,
      updated_by VARCHAR(64),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (institution_id, data_category)
    );

    CREATE TABLE IF NOT EXISTS security_incidents (
      id VARCHAR(96) PRIMARY KEY,
      institution_id VARCHAR(64) NOT NULL DEFAULT 'default_inst',
      title VARCHAR(200) NOT NULL,
      severity VARCHAR(20) NOT NULL,
      affected_categories VARCHAR(255) NOT NULL,
      affected_user_count INT NOT NULL DEFAULT 0,
      status VARCHAR(30) NOT NULL,
      containment_actions TEXT,
      remediation_details TEXT,
      dpb_notified BOOLEAN NOT NULL DEFAULT FALSE,
      dpb_notified_at TIMESTAMPTZ,
      individuals_notified BOOLEAN NOT NULL DEFAULT FALSE,
      individuals_notified_at TIMESTAMPTZ,
      reported_by VARCHAR(64),
      detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS privacy_audit_logs (
      id VARCHAR(96) PRIMARY KEY,
      institution_id VARCHAR(64) NOT NULL DEFAULT 'default_inst',
      actor_user_id VARCHAR(64) NOT NULL,
      actor_role VARCHAR(30) NOT NULL,
      action VARCHAR(80) NOT NULL,
      target_type VARCHAR(60),
      target_id VARCHAR(96),
      details TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS smart_attendance_configs (
      id VARCHAR(64) PRIMARY KEY,
      enabled BOOLEAN NOT NULL DEFAULT TRUE,
      grace_minutes_after_start INT NOT NULL DEFAULT 15,
      default_alert_channel VARCHAR(20) NOT NULL DEFAULT 'BOTH',
      auto_mark_absent BOOLEAN NOT NULL DEFAULT TRUE,
      auto_create_notice BOOLEAN NOT NULL DEFAULT TRUE,
      timezone VARCHAR(40) DEFAULT 'Asia/Kolkata',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS camera_detection_logs (
      id VARCHAR(96) PRIMARY KEY,
      student_id VARCHAR(64) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      class_id VARCHAR(64) NOT NULL REFERENCES college_classes(id) ON DELETE CASCADE,
      date DATE NOT NULL,
      slot_index INT NOT NULL,
      time_slot VARCHAR(30),
      subject_code VARCHAR(64),
      confidence DOUBLE PRECISION NOT NULL,
      detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (student_id, date, slot_index)
    );

    CREATE TABLE IF NOT EXISTS parent_alert_logs (
      id VARCHAR(96) PRIMARY KEY,
      student_id VARCHAR(64) NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      class_id VARCHAR(64) NOT NULL REFERENCES college_classes(id) ON DELETE CASCADE,
      date DATE NOT NULL,
      slot_index INT NOT NULL,
      time_slot VARCHAR(30),
      subject_code VARCHAR(64),
      subject_name VARCHAR(120),
      channel VARCHAR(20) NOT NULL,
      recipient_phone VARCHAR(40) NOT NULL,
      message TEXT NOT NULL,
      status VARCHAR(20) NOT NULL,
      provider_sid VARCHAR(120),
      error_message TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (student_id, date, slot_index, channel)
    );
  `);
}

async function ensureDefaultTimeTable(): Promise<void> {
  const { rows } = await pool.query<{ cnt: string }>(
    "SELECT COUNT(*)::text AS cnt FROM timetable_entries WHERE class_id = 'c_aiml_e'"
  );
  if (Number(rows[0]?.cnt ?? 0) === 0) {
    const cls = await pool.query("SELECT id FROM college_classes WHERE id = 'c_aiml_e'");
    if (cls.rowCount && cls.rowCount > 0) {
      const parsed = parseTimeTableCsv("c_aiml_e", DEFAULT_AIML_E_CSV);
      await saveTimeTableEntries(pool, "c_aiml_e", parsed);
    }
  }
}

function demoFaceDescriptor(seedIdx: number): string {
  const vec: number[] = [];
  let normSq = 0;
  for (let i = 0; i < 128; i++) {
    const val = Math.sin((seedIdx + 1) * 13.37 + i * 0.73) * 0.15;
    vec.push(val);
    normSq += val * val;
  }
  const norm = Math.sqrt(normSq) || 1;
  return JSON.stringify(vec.map((v) => Number((v / norm).toFixed(5))));
}

async function ensureDemoRosterAndFaces(): Promise<void> {
  const now = new Date().toISOString();
  const [teacherHash, studentHash] = await Promise.all([
    bcrypt.hash("teacher123", 10),
    bcrypt.hash("student123", 10),
  ]);

  const teachers = [
    { id: "t_priyanka", name: "Priyanka Kumari", email: "priyanka@attendify.com", dept: "ASH", phone: "9825014706", code: "200432" },
    { id: "t1", name: "Neha Tomar", email: "teacher@attendify.com", dept: "CSE-AIML", phone: "9825014701", code: "200914" },
    { id: "t2", name: "Arpita Singh", email: "arpita@attendify.com", dept: "CSE-AIML", phone: "9825014702", code: "200876" },
    { id: "t3", name: "Shivam Chaudhary", email: "shivam@attendify.com", dept: "ECE", phone: "9825014703", code: "201147" },
    { id: "t_neeraj", name: "Neeraj Kumar", email: "neeraj@attendify.com", dept: "CSE-AIML", phone: "9825014707", code: "200087" },
    { id: "t_praveen", name: "Praveen Gautam", email: "praveen@attendify.com", dept: "ME", phone: "9825014708", code: "200045" },
    { id: "t_nitin", name: "Nitin Kumar Sharma", email: "nitin@attendify.com", dept: "CSE-AIML", phone: "9825014709", code: "200885" },
    { id: "t_vinish", name: "Vinish Kumar", email: "vinish@attendify.com", dept: "CSE-AIML", phone: "9825014710", code: "200092" },
  ];

  for (const t of teachers) {
    await pool.query(
      `INSERT INTO teachers (id, name, email, department, phone, employee_code, active)
       VALUES ($1, $2, $3, $4, $5, $6, true) ON CONFLICT (id) DO NOTHING`,
      [t.id, t.name, t.email, t.dept, t.phone, t.code]
    );
    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role, person_id, created_at)
       VALUES ($1, $2, $3, $4, 'TEACHER', $5, $6) ON CONFLICT (id) DO NOTHING`,
      [`u_${t.id}`, t.name, t.email, teacherHash, t.id, now]
    );
  }

  const demoStudents = [
    { id: "stu0", roll: "2500331530322", name: "VISHAL KUMAR YADAV", email: "student@attendify.com", phone: "9825030322", parentName: "Ramesh Yadav", parentPhone: "+919825090322" },
    { id: "stu_2500331530301", roll: "2500331530301", name: "AARAV SHARMA", email: "aarav.0301@attendify.com", phone: "9825030301", parentName: "Rajesh Sharma", parentPhone: "+919825090301" },
    { id: "stu_2500331530302", roll: "2500331530302", name: "ANANYA VERMA", email: "ananya.0302@attendify.com", phone: "9825030302", parentName: "Sunita Verma", parentPhone: "+919825090302" },
    { id: "stu_2500331530303", roll: "2500331530303", name: "ROHAN GUPTA", email: "rohan.0303@attendify.com", phone: "9825030303", parentName: "Sanjay Gupta", parentPhone: "+919825090303" },
    { id: "stu_2500331530304", roll: "2500331530304", name: "PRIYA SINGH", email: "priya.0304@attendify.com", phone: "9825030304", parentName: "Mahendra Singh", parentPhone: "+919825090304" },
    { id: "stu_2500331530305", roll: "2500331530305", name: "VIPIN PRAJAPATI", email: "vipin.0305@attendify.com", phone: "9825030305", parentName: "Dinesh Prajapati", parentPhone: "+919825090305" },
    { id: "stu_2500331530306", roll: "2500331530306", name: "ISHITA MISHRA", email: "ishita.0306@attendify.com", phone: "9825030306", parentName: "Alok Mishra", parentPhone: "+919825090306" },
    { id: "stu_2500331530307", roll: "2500331530307", name: "KABIR MEHTA", email: "kabir.0307@attendify.com", phone: "9825030307", parentName: "Vikram Mehta", parentPhone: "+919825090307" },
    { id: "stu_2500331530308", roll: "2500331530308", name: "SNEHA PATEL", email: "sneha.0308@attendify.com", phone: "9825030308", parentName: "Kiran Patel", parentPhone: "+919825090308" },
    { id: "stu_2500331530309", roll: "2500331530309", name: "ARJUN TIWARI", email: "arjun.0309@attendify.com", phone: "9825030309", parentName: "Manoj Tiwari", parentPhone: "+919825090309" },
  ];

  const cls = await pool.query("SELECT id FROM college_classes WHERE id = 'c_aiml_e'");
  if (!cls.rowCount) return;

  for (let i = 0; i < demoStudents.length; i++) {
    const st = demoStudents[i]!;
    const descriptor = demoFaceDescriptor(i);
    await pool.query(
      `INSERT INTO students (id, enrollment_no, name, email, phone, parent_name, parent_phone, parent_alert_channel, face_descriptor_json, face_registered_at, branch, semester, section, class_id, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'BOTH', $8, NOW(), 'CSE-AIML', 3, 'E', 'c_aiml_e', true)
       ON CONFLICT (id) DO UPDATE SET
         parent_name = COALESCE(students.parent_name, EXCLUDED.parent_name),
         parent_phone = COALESCE(students.parent_phone, EXCLUDED.parent_phone),
         parent_alert_channel = COALESCE(students.parent_alert_channel, 'BOTH'),
         face_descriptor_json = COALESCE(students.face_descriptor_json, EXCLUDED.face_descriptor_json),
         face_registered_at = COALESCE(students.face_registered_at, NOW())`,
      [st.id, st.roll, st.name, st.email, st.phone, st.parentName, st.parentPhone, descriptor]
    );
    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role, person_id, created_at)
       VALUES ($1, $2, $3, $4, 'STUDENT', $5, $6) ON CONFLICT (id) DO NOTHING`,
      [`u_${st.id}`, st.name, st.email, studentHash, st.id, now]
    );
  }
}

export async function seedIfEmpty(): Promise<void> {
  const { rows } = await pool.query<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM users");
  if (Number(rows[0]?.cnt ?? 0) > 0) return;
  await seedDemoData();
}

export async function reseedDemoData(): Promise<void> {
  await pool.query(
    "TRUNCATE TABLE camera_detection_logs, parent_alert_logs, timetable_entries, attendance_records, notices, users, students, teachers, subjects, college_classes CASCADE"
  );
  await seedDemoData();
  await ensureDefaultTimeTable();
}

async function seedDemoData(): Promise<void> {
  const now = new Date().toISOString();
  const [adminHash, teacherHash, studentHash] = await Promise.all([
    bcrypt.hash("admin123", 10),
    bcrypt.hash("teacher123", 10),
    bcrypt.hash("student123", 10),
  ]);

  const teachers = [
    { id: "t_priyanka", name: "Priyanka Kumari", email: "priyanka@attendify.com", dept: "ASH", phone: "9825014706", code: "200432" },
    { id: "t1", name: "Neha Tomar", email: "teacher@attendify.com", dept: "CSE-AIML", phone: "9825014701", code: "200914" },
    { id: "t2", name: "Arpita Singh", email: "arpita@attendify.com", dept: "CSE-AIML", phone: "9825014702", code: "200876" },
    { id: "t3", name: "Shivam Chaudhary", email: "shivam@attendify.com", dept: "ECE", phone: "9825014703", code: "201147" },
    { id: "t_neeraj", name: "Neeraj Kumar", email: "neeraj@attendify.com", dept: "CSE-AIML", phone: "9825014707", code: "200087" },
    { id: "t_praveen", name: "Praveen Gautam", email: "praveen@attendify.com", dept: "ME", phone: "9825014708", code: "200045" },
    { id: "t_nitin", name: "Nitin Kumar Sharma", email: "nitin@attendify.com", dept: "CSE-AIML", phone: "9825014709", code: "200885" },
    { id: "t_vinish", name: "Vinish Kumar", email: "vinish@attendify.com", dept: "CSE-AIML", phone: "9825014710", code: "200092" },
  ];

  for (const t of teachers) {
    await pool.query(
      `INSERT INTO teachers (id, name, email, department, phone, employee_code, active)
       VALUES ($1, $2, $3, $4, $5, $6, true) ON CONFLICT (id) DO NOTHING`,
      [t.id, t.name, t.email, t.dept, t.phone, t.code]
    );
  }

  const classes = [
    { id: "c_aiml_e", name: "AIML-E", branch: "CSE-AIML", sem: 3, sec: "E", year: "2025-26" },
    { id: "c2", name: "CSE-3-B", branch: "CSE", sem: 3, sec: "B", year: "2025-26" },
    { id: "c3", name: "ECE-3-A", branch: "ECE", sem: 3, sec: "A", year: "2025-26" },
  ];
  for (const c of classes) {
    await pool.query(
      `INSERT INTO college_classes (id, name, branch, semester, section, academic_year)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
      [c.id, c.name, c.branch, c.sem, c.sec, c.year]
    );
  }

  const subjects = [
    { id: "sub_bas303", name: "MATH IV", code: "BAS 303", type: "Theory", dept: "ASH", sem: 3, tid: "t_priyanka" },
    { id: "sub_bcc301", name: "CYBER SECURITY", code: "BCC 301", type: "Theory", dept: "CSE-AIML", sem: 3, tid: "t1" },
    { id: "sub_bcs301", name: "DATA STRUCTURE", code: "BCS 301", type: "Theory", dept: "CSE-AIML", sem: 3, tid: "t2" },
    { id: "sub_bcs302", name: "COA", code: "BCS 302", type: "Theory", dept: "ECE", sem: 3, tid: "t3" },
    { id: "sub_bcs303", name: "DSTL", code: "BCS 303", type: "Theory", dept: "CSE-AIML", sem: 3, tid: "t_neeraj" },
    { id: "sub_bve301", name: "UHV", code: "BVE 301", type: "Theory", dept: "ME", sem: 3, tid: "t_praveen" },
    { id: "sub_bcc351", name: "MINI PROJECT", code: "BCC 351", type: "Practical", dept: "CSE-AIML", sem: 3, tid: "t1" },
    { id: "sub_bcs351", name: "DS LAB", code: "BCS351", type: "Practical", dept: "CSE-AIML", sem: 3, tid: "t2" },
  ];
  for (const s of subjects) {
    await pool.query(
      `INSERT INTO subjects (id, name, code, subject_type, department, semester, teacher_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING`,
      [s.id, s.name, s.code, s.type, s.dept, s.sem, s.tid]
    );
  }

  await pool.query(
    `INSERT INTO users (id, name, email, password_hash, role, person_id, created_at)
     VALUES ($1, $2, $3, $4, 'ADMIN', NULL, $5) ON CONFLICT (id) DO NOTHING`,
    ["u_admin", "Vipin Prajapati", "admin@attendify.com", adminHash, now]
  );

  for (const t of teachers) {
    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role, person_id, created_at)
       VALUES ($1, $2, $3, $4, 'TEACHER', $5, $6) ON CONFLICT (id) DO NOTHING`,
      [`u_${t.id}`, t.name, t.email, teacherHash, t.id, now]
    );
  }

  const demoStudents = [
    { id: "stu0", roll: "2500331530322", name: "VISHAL KUMAR YADAV", email: "student@attendify.com", phone: "9825030322" },
    { id: "stu_2500331530301", roll: "2500331530301", name: "AARAV SHARMA", email: "aarav.0301@attendify.com", phone: "9825030301" },
    { id: "stu_2500331530302", roll: "2500331530302", name: "ANANYA VERMA", email: "ananya.0302@attendify.com", phone: "9825030302" },
    { id: "stu_2500331530303", roll: "2500331530303", name: "ROHAN GUPTA", email: "rohan.0303@attendify.com", phone: "9825030303" },
    { id: "stu_2500331530304", roll: "2500331530304", name: "PRIYA SINGH", email: "priya.0304@attendify.com", phone: "9825030304" },
  ];

  for (const st of demoStudents) {
    await pool.query(
      `INSERT INTO students (id, enrollment_no, name, email, phone, branch, semester, section, class_id, active)
       VALUES ($1, $2, $3, $4, $5, 'CSE-AIML', 3, 'E', 'c_aiml_e', true) ON CONFLICT (id) DO NOTHING`,
      [st.id, st.roll, st.name, st.email, st.phone]
    );
    await pool.query(
      `INSERT INTO users (id, name, email, password_hash, role, person_id, created_at)
       VALUES ($1, $2, $3, $4, 'STUDENT', $5, $6) ON CONFLICT (id) DO NOTHING`,
      [`u_${st.id}`, st.name, st.email, studentHash, st.id, now]
    );
  }

  // Seed recent attendance records over the last 7 days
  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const d = new Date(Date.now() - dayOffset * 86400_000).toISOString().slice(0, 10);
    for (const sub of subjects.slice(0, 5)) {
      for (let i = 0; i < demoStudents.length; i++) {
        const st = demoStudents[i];
        const status = (i + dayOffset) % 5 === 0 ? "ABSENT" : "PRESENT";
        await pool.query(
          `INSERT INTO attendance_records (id, student_id, subject_id, teacher_id, class_id, date, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, 'c_aiml_e', $5, $6, $7, $7) ON CONFLICT DO NOTHING`,
          [`ar_${st.id}_${sub.id}_${d}`, st.id, sub.id, sub.tid, d, status, now]
        );
      }
    }
  }

  await pool.query(
    `INSERT INTO notices (id, title, content, target_type, target_class_id, target_student_id, priority, posted_by_id, posted_by_name, posted_by_role, created_at)
     VALUES
       ('notice_1', 'Welcome to Attendify on Neon', 'Attendance tracking is now powered by Neon Serverless Postgres & Functions.', 'ALL', NULL, NULL, 'NORMAL', 'u_admin', 'Vipin Prajapati', 'ADMIN', $1),
       ('notice_2', '75% Minimum Attendance Reminder', 'Students below 75% attendance are advised to attend upcoming classes regularly.', 'CLASS', 'c_aiml_e', NULL, 'URGENT', 'u_t1', 'Neha Tomar', 'TEACHER', $1)
     ON CONFLICT (id) DO NOTHING`,
    [now]
  );
}
