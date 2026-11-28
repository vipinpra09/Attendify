import { classesNeeded, pct, todayISO } from "./math";

export interface RawAttendanceRow {
  id: string;
  student_id: string;
  subject_id: string;
  teacher_id: string;
  class_id: string;
  date: string | Date;
  status: "PRESENT" | "ABSENT";
  created_at: string | Date;
  updated_at: string | Date;
  enrollment_no: string | null;
  student_name: string | null;
  subject_name: string | null;
  subject_code: string | null;
  subject_type: string | null;
  class_name: string | null;
  teacher_name: string | null;
  employee_code: string | null;
  teacher_department: string | null;
}

export interface RawSubject {
  id: string;
  name: string;
  code: string;
  subject_type: string | null;
  department: string;
  semester: number;
  teacher_id: string | null;
  teacher_name: string | null;
  employee_code: string | null;
  teacher_department: string | null;
}

export function isoDate(d: string | Date): string {
  if (d instanceof Date) return d.toISOString().slice(0, 10);
  return String(d).slice(0, 10);
}

export function toAttendanceDto(r: RawAttendanceRow) {
  return {
    id: r.id,
    studentId: r.student_id,
    subjectId: r.subject_id,
    teacherId: r.teacher_id,
    classId: r.class_id,
    date: isoDate(r.date),
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at).toISOString(),
    enrollmentNo: r.enrollment_no ?? "",
    studentName: r.student_name ?? "Unknown",
    subjectName: r.subject_name ?? "Unknown",
    subjectCode: r.subject_code ?? "",
    className: r.class_name ?? "—",
    teacherName: r.teacher_name ?? "Unknown",
  };
}

export function subjectSummaries(records: RawAttendanceRow[], allSubjects?: RawSubject[] | null) {
  const subjects: RawSubject[] = allSubjects
    ? allSubjects
    : Array.from(
        records
          .reduce((map, r) => {
            if (!map.has(r.subject_id)) {
              map.set(r.subject_id, {
                id: r.subject_id,
                name: r.subject_name ?? "Unknown",
                code: r.subject_code ?? "",
                subject_type: r.subject_type,
                department: r.teacher_department ?? "",
                semester: 0,
                teacher_id: r.teacher_id,
                teacher_name: r.teacher_name,
                employee_code: r.employee_code,
                teacher_department: r.teacher_department,
              });
            }
            return map;
          }, new Map<string, RawSubject>())
          .values()
      );

  return subjects.map((sub) => {
    const recs = records.filter((r) => r.subject_id === sub.id);
    const attended = recs.filter((r) => r.status === "PRESENT").length;
    return {
      subjectId: sub.id,
      name: sub.name,
      code: sub.code,
      teacherName: sub.teacher_name ?? "Unassigned",
      subjectType: sub.subject_type ?? undefined,
      employeeCode: sub.employee_code ?? undefined,
      teacherDepartment: sub.teacher_department ?? undefined,
      total: recs.length,
      attended,
      percent: pct(attended, recs.length),
    };
  });
}

export function studentSummaries(records: RawAttendanceRow[]) {
  const byStudent = new Map<string, RawAttendanceRow[]>();
  for (const r of records) {
    const list = byStudent.get(r.student_id) ?? [];
    list.push(r);
    byStudent.set(r.student_id, list);
  }

  return Array.from(byStudent.entries())
    .map(([studentId, recs]) => {
      const first = recs[0];
      const attended = recs.filter((r) => r.status === "PRESENT").length;
      return {
        studentId,
        enrollmentNo: first.enrollment_no ?? "",
        name: first.student_name ?? "Unknown",
        className: first.class_name ?? "—",
        total: recs.length,
        attended,
        percent: pct(attended, recs.length),
        needed: classesNeeded(attended, recs.length),
      };
    })
    .sort((a, b) => (a.percent ?? 101) - (b.percent ?? 101));
}

export function dayStat(records: RawAttendanceRow[]) {
  const today = todayISO();
  const todayRecs = records.filter((r) => isoDate(r.date) === today);
  if (todayRecs.length > 0) {
    const present = todayRecs.filter((r) => r.status === "PRESENT").length;
    return {
      date: today,
      present,
      total: todayRecs.length,
      percent: pct(present, todayRecs.length),
      isToday: true,
    };
  }

  const dates = Array.from(new Set(records.map((r) => isoDate(r.date)))).sort().reverse();
  const latest = dates[0] ?? today;
  const latestRecs = records.filter((r) => isoDate(r.date) === latest);
  const present = latestRecs.filter((r) => r.status === "PRESENT").length;
  return {
    date: latest,
    present,
    total: latestRecs.length,
    percent: pct(present, latestRecs.length),
    isToday: false,
  };
}

export function trendPoints(records: RawAttendanceRow[], limit: number) {
  const byDate = new Map<string, RawAttendanceRow[]>();
  for (const r of records) {
    const d = isoDate(r.date);
    const list = byDate.get(d) ?? [];
    list.push(r);
    byDate.set(d, list);
  }
  const dates = Array.from(byDate.keys()).sort();
  const sliced = dates.slice(Math.max(0, dates.length - limit));
  return sliced.map((d) => {
    const recs = byDate.get(d) ?? [];
    const present = recs.filter((r) => r.status === "PRESENT").length;
    return { date: d, percent: pct(present, recs.length) ?? 0 };
  });
}

export function sessionInfos(records: RawAttendanceRow[], limit: number) {
  const grouped = new Map<string, RawAttendanceRow[]>();
  for (const r of records) {
    const key = `${isoDate(r.date)}|${r.class_id}|${r.subject_id}`;
    const list = grouped.get(key) ?? [];
    list.push(r);
    grouped.set(key, list);
  }

  return Array.from(grouped.values())
    .map((recs) => {
      const first = recs[0];
      const present = recs.filter((r) => r.status === "PRESENT").length;
      return {
        date: isoDate(first.date),
        classId: first.class_id,
        className: first.class_name ?? "—",
        subjectId: first.subject_id,
        subjectName: first.subject_name ?? "Unknown",
        subjectCode: first.subject_code ?? "",
        teacherName: first.teacher_name ?? "Unknown",
        present,
        total: recs.length,
        percent: pct(present, recs.length),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}
