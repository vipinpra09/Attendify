import type { Pool } from "pg";

export const DEFAULT_AIML_E_CSV = `Day/Time,Lect. No. : 01 09:10-10:00,Lect. No. : 02 10:00-10:50,Lect. No. : 03 10:50-11:40,Lect. No. : 04 11:40-12:30,Lect. No. : 05 12:30-13:30,Lect. No. : 06 13:30-14:20,Lect. No. : 07 14:20-15:10,Lect. No. : 08 15:10-16:00,Lect. No. : 09 16:00-16:50
Monday,BCS 301(ALL) ARPITA,BCS 303(ALL) NEERAJ,"BCC 351(G1) NEHA, BCS351(G2) ARPITA","BCC 351(G1) NEHA, BCS351(G2) ARPITA",,BAS 303(ALL) PRIYANKA,BCS 302(ALL) SHIVAM,BCC 301(ALL) NEHA,"MM301(G1) NEHA, MM301(G2) SHIVAM"
Tuesday,BCS 301(ALL) ARPITA,BVE 301(ALL) PRAVEEN,BCS 303(ALL) NEERAJ,BCS 302(ALL) SHIVAM,,BAS 303(ALL) PRIYANKA,BAS 303(ALL) PRIYANKA,BCS 302(ALL) SHIVAM,
Wednesday,BCS 303(ALL) NEERAJ,BAS 303(ALL) PRIYANKA,NASSCOM301(ALL) VINISH,NASSCOM301(ALL) VINISH,,"BCS351(G1) ARPITA, BCC 351(G2) NEHA","BCS351(G1) ARPITA, BCC 351(G2) NEHA",BCC 301(ALL) NEHA,
Thursday,BAS 303(ALL) PRIYANKA,BCS 301(ALL) ARPITA,BCS 302(ALL) SHIVAM,BCS 303(ALL) NEERAJ,,BCS 301(ALL) ARPITA,BVE 301(ALL) PRAVEEN,"BCS 353(G1) NITIN, BCS 352(G2) SHIVAM","BCS 353(G1) NITIN, BCS 352(G2) SHIVAM"
Friday,"BCS 353(G2) NITIN, BCS 352(G1) SHIVAM","BCS 353(G2) NITIN, BCS 352(G1) SHIVAM",BCC 301(ALL) NEHA,BCS 301(ALL) ARPITA,,BCS 301(ALL) ARPITA,BCS 302(ALL) SHIVAM,BAS 303(ALL) PRIYANKA,BCS 303(ALL) NEERAJ`;

export const TIMETABLE_DIRECTORY = [
  { sNo: 1, subjectType: "Theory", subjectName: "MATH IV", subjectCode: "BAS 303", employeeCode: "200432", employeeName: "PRIYANKA KUMARI", departmentName: "ASH" },
  { sNo: 2, subjectType: "Theory", subjectName: "CYBER SECURITY", subjectCode: "BCC 301", employeeCode: "200914", employeeName: "NEHA TOMAR", departmentName: "CSE-AIML" },
  { sNo: 3, subjectType: "Theory", subjectName: "DATA STRUCTURE", subjectCode: "BCS 301", employeeCode: "200876", employeeName: "ARPITA SINGH", departmentName: "CSE-AIML" },
  { sNo: 4, subjectType: "Theory", subjectName: "COA", subjectCode: "BCS 302", employeeCode: "201147", employeeName: "SHIVAM CHAUDHARY", departmentName: "ECE" },
  { sNo: 5, subjectType: "Theory", subjectName: "DSTL", subjectCode: "BCS 303", employeeCode: "200087", employeeName: "NEERAJ KUMAR", departmentName: "CSE-AIML" },
  { sNo: 6, subjectType: "Theory", subjectName: "UHV", subjectCode: "BVE 301", employeeCode: "200045", employeeName: "PRAVEEN GAUTAM", departmentName: "ME" },
  { sNo: 7, subjectType: "Theory", subjectName: "MM", subjectCode: "MM301", employeeCode: "200914", employeeName: "NEHA TOMAR", departmentName: "CSE-AIML" },
  { sNo: 8, subjectType: "Theory", subjectName: "MM", subjectCode: "MM301", employeeCode: "201147", employeeName: "SHIVAM CHAUDHARY", departmentName: "ECE" },
  { sNo: 9, subjectType: "Theory", subjectName: "WD", subjectCode: "WD301", employeeCode: "200885", employeeName: "NITIN KUMAR SHARMA", departmentName: "CSE-AIML" },
  { sNo: 10, subjectType: "Practical", subjectName: "MINI PROJECT", subjectCode: "BCC 351", employeeCode: "200914", employeeName: "NEHA TOMAR", departmentName: "CSE-AIML" },
  { sNo: 11, subjectType: "Practical", subjectName: "COA LAB", subjectCode: "BCS 352", employeeCode: "201147", employeeName: "SHIVAM CHAUDHARY", departmentName: "ECE" },
  { sNo: 12, subjectType: "Practical", subjectName: "WD WORKSHOP", subjectCode: "BCS 353", employeeCode: "200885", employeeName: "NITIN KUMAR SHARMA", departmentName: "CSE-AIML" },
  { sNo: 13, subjectType: "Practical", subjectName: "DS LAB", subjectCode: "BCS351", employeeCode: "200876", employeeName: "ARPITA SINGH", departmentName: "CSE-AIML" },
  { sNo: 14, subjectType: "Practical", subjectName: "NASSCOM", subjectCode: "NASSCOM301", employeeCode: "200092", employeeName: "VINISH KUMAR", departmentName: "CSE-AIML" },
];

export interface ParsedTimeTableEntry {
  id: string;
  classId: string;
  dayOfWeek: string;
  slotIndex: number;
  timeSlot: string;
  subjectCode: string | null;
  subjectName: string | null;
  subjectType: string | null;
  teacherName: string | null;
  employeeCode: string | null;
  department: string | null;
  groupType: string;
  splitDisplay: string | null;
  isBreak: boolean;
}

function normalizeCode(code: string | null | undefined): string {
  return (code ?? "").replace(/\s+/g, "").toUpperCase();
}

function normalizeDay(raw: string | null | undefined): string | null {
  const d = (raw ?? "").trim().toUpperCase();
  switch (d) {
    case "MON":
    case "MONDAY":
      return "MONDAY";
    case "TUE":
    case "TUES":
    case "TUESDAY":
      return "TUESDAY";
    case "WED":
    case "WEDNESDAY":
      return "WEDNESDAY";
    case "THU":
    case "THUR":
    case "THURS":
    case "THURSDAY":
      return "THURSDAY";
    case "FRI":
    case "FRIDAY":
      return "FRIDAY";
    case "SAT":
    case "SATURDAY":
      return "SATURDAY";
    default:
      return null;
  }
}

export function parseCsvRows(content: string): string[][] {
  const clean = content.startsWith("\uFEFF") ? content.slice(1) : content;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function findDirectoryItem(code: string, teacherToken: string) {
  const norm = normalizeCode(code);
  const teacher = teacherToken.trim().toUpperCase();
  const matches = TIMETABLE_DIRECTORY.filter((d) => normalizeCode(d.subjectCode) === norm);
  if (matches.length === 0) return null;
  if (teacher) {
    const exact = matches.find(
      (m) => m.employeeName.toUpperCase().startsWith(teacher) || m.employeeName.toUpperCase().includes(teacher)
    );
    if (exact) return exact;
  }
  return matches[0]!;
}

export function parseTimeTableCsv(classId: string, csvContent: string): ParsedTimeTableEntry[] {
  const rows = parseCsvRows(csvContent);
  if (rows.length < 2) {
    throw new Error("CSV must include a header row and at least one data row.");
  }
  const header = rows[0]!;
  const isStructured = header.some((h) => {
    const k = h.trim().toLowerCase();
    return k === "dayofweek" || k === "day_of_week";
  });

  if (isStructured) {
    const colMap = new Map<string, number>();
    header.forEach((h, idx) => colMap.set(h.trim().toLowerCase().replace(/_/g, ""), idx));
    const get = (r: string[], k: string) => {
      const idx = colMap.get(k);
      return idx !== undefined && idx < r.length ? r[idx]!.trim() : "";
    };
    const entries: ParsedTimeTableEntry[] = [];
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i]!;
      if (r.every((c) => !c.trim())) continue;
      const day = normalizeDay(get(r, "dayofweek"));
      const slotIndex = Number(get(r, "slotindex"));
      if (!day || !Number.isFinite(slotIndex)) continue;
      const isBreak = get(r, "isbreak").toLowerCase() === "true";
      entries.push({
        id: `tt_${classId}_${day.toLowerCase()}_${slotIndex}`,
        classId,
        dayOfWeek: day,
        slotIndex,
        timeSlot: get(r, "timeslot") || `Slot ${slotIndex}`,
        subjectCode: get(r, "subjectcode") || null,
        subjectName: get(r, "subjectname") || (isBreak ? "LUNCH BREAK" : null),
        subjectType: get(r, "subjecttype") || (isBreak ? "Break" : null),
        teacherName: get(r, "teachername") || null,
        employeeCode: get(r, "employeecode") || null,
        department: get(r, "department") || null,
        groupType: get(r, "grouptype") || "ALL",
        splitDisplay: get(r, "splitdisplay") || null,
        isBreak,
      });
    }
    return entries;
  }

  // Grid CSV
  const colMeta: { slotIndex: number; timeSlot: string }[] = [];
  for (let c = 1; c < header.length; c++) {
    const colHeader = header[c]!.trim();
    let slotIndex = c;
    let timeSlot = colHeader;
    const timeMatch = colHeader.match(/(\d{2}:\d{2}\s*-\s*\d{2}:\d{2})/);
    if (timeMatch) {
      timeSlot = timeMatch[1]!.replace(/\s+/g, "");
      const prefix = colHeader.slice(0, timeMatch.index).trim();
      const slotMatch = prefix.match(/(?:Lect\.?\s*No\.?\s*:?\s*)?(\d{1,2})/i);
      if (slotMatch) slotIndex = Number(slotMatch[1]);
    } else {
      const slotMatch = colHeader.match(/(?:Lect\.?\s*No\.?\s*:?\s*)?(\d{1,2})/i);
      if (slotMatch) slotIndex = Number(slotMatch[1]);
    }
    colMeta.push({ slotIndex, timeSlot });
  }

  const entries: ParsedTimeTableEntry[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]!;
    const day = normalizeDay(row[0]);
    if (!day) continue;

    for (let c = 1; c < header.length; c++) {
      const { slotIndex, timeSlot } = colMeta[c - 1]!;
      const cell = (row[c] ?? "").trim();
      if (!cell) {
        if (slotIndex === 5 || timeSlot === "12:30-13:30") {
          entries.push({
            id: `tt_${classId}_${day.toLowerCase()}_${slotIndex}`,
            classId,
            dayOfWeek: day,
            slotIndex,
            timeSlot,
            subjectCode: null,
            subjectName: "LUNCH BREAK",
            subjectType: "Break",
            teacherName: null,
            employeeCode: null,
            department: null,
            groupType: "ALL",
            splitDisplay: null,
            isBreak: true,
          });
        }
        continue;
      }

      const upper = cell.toUpperCase();
      if (upper === "LUNCH" || upper === "BREAK" || upper === "LUNCH BREAK") {
        entries.push({
          id: `tt_${classId}_${day.toLowerCase()}_${slotIndex}`,
          classId,
          dayOfWeek: day,
          slotIndex,
          timeSlot,
          subjectCode: null,
          subjectName: "LUNCH BREAK",
          subjectType: "Break",
          teacherName: null,
          employeeCode: null,
          department: null,
          groupType: "ALL",
          splitDisplay: null,
          isBreak: true,
        });
        continue;
      }

      const parts = cell.split(/\s*,\s*/);
      const codes: string[] = [];
      const names: string[] = [];
      const types: string[] = [];
      const teachers: string[] = [];
      const empCodes: string[] = [];
      const depts: string[] = [];
      const groups: string[] = [];

      for (const rawPart of parts) {
        const part = rawPart.trim();
        const m = part.match(/^([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+)?)\s*\(([^)]+)\)\s*(.*)$/);
        if (m) {
          const code = m[1]!.trim();
          const group = m[2]!.trim();
          const teacherToken = m[3]!.trim();
          const dir = findDirectoryItem(code, teacherToken);
          codes.push(dir ? dir.subjectCode : code);
          if (dir) {
            names.push(parts.length > 1 && group.toUpperCase() !== "ALL" ? `${dir.subjectName} (${group})` : dir.subjectName);
            types.push(dir.subjectType);
            teachers.push(dir.employeeName);
            empCodes.push(dir.employeeCode);
            depts.push(dir.departmentName);
          } else {
            names.push(parts.length > 1 ? `${code} (${group})` : code);
            types.push(code.toUpperCase().includes("35") || code.toUpperCase().startsWith("NASSCOM") ? "Practical" : "Theory");
            if (teacherToken) teachers.push(teacherToken);
          }
          groups.push(group);
        } else {
          names.push(part);
          types.push("Theory");
        }
      }

      const isSplit = parts.length > 1;
      const distinctNames = [...new Set(names)];
      const subjectName =
        distinctNames.length === 1
          ? distinctNames[0]!.replace(/\s*\([^)]+\)$/, "")
          : names.join(" / ");
      const subjectCode = [...new Set(codes)].join(" / ") || null;
      const subjectType = types.includes("Practical") ? "Practical" : types[0] ?? "Theory";
      const department = [...new Set(depts)].join(" / ") || null;

      entries.push({
        id: `tt_${classId}_${day.toLowerCase()}_${slotIndex}`,
        classId,
        dayOfWeek: day,
        slotIndex,
        timeSlot,
        subjectCode,
        subjectName: subjectName || cell,
        subjectType,
        teacherName: teachers.join(" / ") || null,
        employeeCode: empCodes.join(" / ") || null,
        department,
        groupType: isSplit ? "G1/G2" : groups[0] ?? "ALL",
        splitDisplay: isSplit ? cell : null,
        isBreak: false,
      });
    }
  }
  return entries;
}

export async function saveTimeTableEntries(pool: Pool, classId: string, entries: ParsedTimeTableEntry[]): Promise<number> {
  await pool.query("DELETE FROM timetable_entries WHERE class_id = $1", [classId]);
  for (const e of entries) {
    await pool.query(
      `INSERT INTO timetable_entries (
        id, class_id, day_of_week, slot_index, time_slot, subject_code, subject_name,
        subject_type, teacher_name, employee_code, department, group_type, split_display, is_break
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        e.id, e.classId, e.dayOfWeek, e.slotIndex, e.timeSlot, e.subjectCode, e.subjectName,
        e.subjectType, e.teacherName, e.employeeCode, e.department, e.groupType, e.splitDisplay, e.isBreak,
      ]
    );
  }
  return entries.length;
}

export function exportTimeTableToCsv(entries: any[]): string {
  const daysOrder = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
  const defaultSlots = [
    "09:10-10:00", "10:00-10:50", "10:50-11:40", "11:40-12:30",
    "12:30-13:30", "13:30-14:20", "14:20-15:10", "15:10-16:00", "16:00-16:50",
  ];
  const slotTimes = new Map<number, string>();
  defaultSlots.forEach((t, i) => slotTimes.set(i + 1, t));
  const grid = new Map<string, Map<number, any>>();
  daysOrder.forEach((d) => grid.set(d, new Map()));

  for (const e of entries) {
    if (e.time_slot) slotTimes.set(Number(e.slot_index), e.time_slot);
    const dayKey = String(e.day_of_week ?? "").toUpperCase();
    if (!grid.has(dayKey)) grid.set(dayKey, new Map());
    grid.get(dayKey)!.set(Number(e.slot_index), e);
  }

  const slotIndices = [...slotTimes.keys()].sort((a, b) => a - b);
  const esc = (v: string) => (/[,"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines: string[] = [];
  lines.push(["Day/Time", ...slotIndices.map((idx) => esc(`Lect. No. : ${String(idx).padStart(2, "0")} ${slotTimes.get(idx)}`))].join(","));

  for (const [day, map] of grid.entries()) {
    const dayLabel = day.charAt(0) + day.slice(1).toLowerCase();
    const row = [esc(dayLabel)];
    for (const idx of slotIndices) {
      const cell = map.get(idx);
      if (!cell || cell.is_break) {
        row.push("");
      } else if (cell.split_display) {
        row.push(esc(cell.split_display));
      } else {
        const code = cell.subject_code || cell.subject_name || "";
        const group = cell.group_type || "ALL";
        const firstTeacher = cell.teacher_name ? ` ${String(cell.teacher_name).trim().split(/\s+/)[0]}` : "";
        row.push(esc(`${code}(${group})${firstTeacher}`));
      }
    }
    lines.push(row.join(","));
  }
  return lines.join("\n") + "\n";
}
