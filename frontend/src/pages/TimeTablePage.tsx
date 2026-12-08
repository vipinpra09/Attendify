import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Calendar,
  CalendarDays,
  Clock,
  Coffee,
  Download,
  FileSpreadsheet,
  Filter,
  Printer,
  School,
  Upload,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Layout } from "../components/layout";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHead,
  SearchInput,
  Select,
  Spinner,
  useToast,
  cn,
} from "../components/ui";
import {
  type ClassRow,
  type TimeTableEntryDto,
  type TimeTableResponse,
} from "../lib/types";

const DAYS_ORDER = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];

const SLOTS_META = [
  { index: 1, time: "09:10 - 10:00", label: "Lect. 01" },
  { index: 2, time: "10:00 - 10:50", label: "Lect. 02" },
  { index: 3, time: "10:50 - 11:40", label: "Lect. 03" },
  { index: 4, time: "11:40 - 12:30", label: "Lect. 04" },
  { index: 5, time: "12:30 - 13:30", label: "Lect. 05", isLunch: true },
  { index: 6, time: "13:30 - 14:20", label: "Lect. 06" },
  { index: 7, time: "14:20 - 15:10", label: "Lect. 07" },
  { index: 8, time: "15:10 - 16:00", label: "Lect. 08" },
  { index: 9, time: "16:00 - 16:50", label: "Lect. 09" },
];

export function TimeTablePage() {
  const { token, user } = useAuth();
  const toast = useToast();

  const isAdmin = user?.role === "ADMIN";
  const isTeacher = user?.role === "TEACHER";

  const todayName = useMemo(
    () => new Date().toLocaleDateString("en-US", { weekday: "long" }).toUpperCase(),
    [],
  );

  const [data, setData] = useState<TimeTableResponse | null>(null);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedDay, setSelectedDay] = useState<string>("ALL");
  const [directorySearch, setDirectorySearch] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isAdmin || isTeacher) {
      api.classes.list(token).then((res) => {
        setClasses(res);
        const aiml = res.find((c) => c.id === "c_aiml_e" || c.name.includes("AIML"));
        if (aiml) {
          setSelectedClassId(aiml.id);
        } else if (res.length > 0) {
          setSelectedClassId(res[0].id);
        }
      }).catch(console.error);
    }
  }, [isAdmin, isTeacher, token]);

  const fetchTimeTable = async (classId?: string) => {
    setLoading(true);
    try {
      const res = await api.timetable.get(token, classId);
      setData(res);
      if (!selectedClassId && res.classId) {
        setSelectedClassId(res.classId);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load time table.";
      toast.push("error", message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchTimeTable(selectedClassId || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassId]);

  const gridMap = useMemo(() => {
    const map = new Map<string, Map<number, TimeTableEntryDto>>();
    DAYS_ORDER.forEach((day) => map.set(day, new Map()));
    data?.entries?.forEach((entry) => {
      const dayMap = map.get(entry.dayOfWeek.toUpperCase());
      if (dayMap) {
        dayMap.set(entry.slotIndex, entry);
      }
    });
    return map;
  }, [data]);

  const filteredDirectory = useMemo(() => {
    if (!data?.directory) return [];
    if (!directorySearch.trim()) return data.directory;
    const q = directorySearch.toLowerCase();
    return data.directory.filter(
      (item) =>
        item.subjectName.toLowerCase().includes(q) ||
        item.subjectCode.toLowerCase().includes(q) ||
        item.employeeName.toLowerCase().includes(q) ||
        item.departmentName.toLowerCase().includes(q) ||
        item.employeeCode.includes(q),
    );
  }, [data, directorySearch]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadCsv = async () => {
    setExporting(true);
    try {
      await api.timetable.downloadCsv(token, selectedClassId || data?.classId);
      toast.push("success", "Timetable CSV downloaded.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to export timetable CSV.";
      toast.push("error", message);
    } finally {
      setExporting(false);
    }
  };

  const handleImportCsv = async () => {
    if (!csvFile) {
      toast.push("error", "Please choose a CSV file first.");
      return;
    }
    setImporting(true);
    try {
      const targetClassId = selectedClassId || data?.classId || undefined;
      const res = await api.timetable.importCsv(token, csvFile, targetClassId);
      setData(res.timetable);
      setSelectedClassId(res.classId);
      setImportOpen(false);
      setCsvFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.push("success", res.message);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to import timetable CSV.";
      toast.push("error", message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Layout title="Class Time Table" sub="Academic schedule & faculty directory">
      <div className="space-y-6 pb-10 print:p-0">
        <div className="print:hidden">
          <PageHead
            title="Class Time Table"
            sub="Official academic schedule, lecture timings, lab allocations, and faculty directory."
          >
            <div className="flex flex-wrap items-center gap-2.5">
              {(isAdmin || isTeacher) && classes.length > 0 && (
                <div className="w-56">
                  <Select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.branch} · Sec {c.section})
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              {(isAdmin || isTeacher) && (
                <Button
                  variant="primary"
                  icon={Upload}
                  onClick={() => setImportOpen(true)}
                >
                  Import CSV
                </Button>
              )}
              <Button
                variant="outline"
                icon={Download}
                loading={exporting}
                onClick={handleDownloadCsv}
              >
                Export CSV
              </Button>
              <Button variant="outline" icon={Printer} onClick={handlePrint}>
                Print / PDF
              </Button>
            </div>
          </PageHead>
        </div>

        {loading ? (
          <Card className="py-24 flex flex-col items-center justify-center gap-3">
            <Spinner className="w-8 h-8 text-brand-600" />
            <p className="text-[13px] text-slate-500 font-semibold">Loading timetable and academic schedule…</p>
          </Card>
        ) : !data ? (
          <Card>
            <EmptyState
              icon={CalendarDays}
              title="No Timetable Available"
              hint="Could not find any timetable records for the selected class."
            />
          </Card>
        ) : (
          <>
            {/* Class summary strip */}
            <Card className="p-4 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-night-900 to-night-800 text-white border-0 night-grid">
              <div className="flex items-center gap-3">
                <span className="grid place-items-center w-10 h-10 rounded-xl bg-brand-600 text-white shrink-0">
                  <School className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-display font-bold text-[15.5px] leading-tight">
                    {data.className} · {data.branch} (Sem {data.semester} · Sec {data.section})
                  </p>
                  <p className="text-[12px] font-medium text-slate-300 mt-0.5">
                    {data.directory.length} mapped subjects · 9 daily periods (09:10 – 16:50)
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-bold">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-slate-200">
                  <Clock className="w-3.5 h-3.5 text-brand-300" /> 50 min / lecture
                </span>
                {DAYS_ORDER.includes(todayName) && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-ok-500/20 border border-ok-400/30 px-2.5 py-1 text-ok-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-ok-400 live-dot" /> Today: {todayName.slice(0, 3)}
                  </span>
                )}
              </div>
            </Card>

            {/* Day Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <div className="flex items-center gap-1.5 p-1 bg-white rounded-xl border border-slate-200/90 overflow-x-auto">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 flex items-center gap-1">
                  <Filter className="h-3.5 w-3.5" /> Day
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDay("ALL")}
                  className={cn(
                    "px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold transition-all cursor-pointer whitespace-nowrap",
                    selectedDay === "ALL"
                      ? "bg-night-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-night-900",
                  )}
                >
                  Full Week
                </button>
                {DAYS_ORDER.map((day) => {
                  const active = selectedDay === day;
                  const isToday = day === todayName;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={cn(
                        "px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap",
                        active
                          ? "bg-brand-600 text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-100 hover:text-night-900",
                      )}
                    >
                      {day.slice(0, 3)}
                      {isToday && (
                        <span className={cn("w-1.5 h-1.5 rounded-full", active ? "bg-white" : "bg-ok-500")} />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-[11.5px] font-bold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-brand-100 border border-brand-400" /> Theory
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-ok-100 border border-ok-400" /> Practical / Lab
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-warn-100 border border-warn-400" /> Lunch
                </span>
              </div>
            </div>

            {/* Single-day card view when a specific day is chosen */}
            {selectedDay !== "ALL" && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 anim-fade-up print:hidden">
                {SLOTS_META.map((slot) => {
                  const entry = gridMap.get(selectedDay)?.get(slot.index);
                  if (slot.isLunch) {
                    return (
                      <Card key={slot.index} className="p-4 bg-warn-50/70 border-warn-200 flex items-center justify-between">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-warn-700">{slot.label} · {slot.time}</p>
                          <p className="font-display font-bold text-[15px] text-warn-800 mt-1">Lunch Break</p>
                        </div>
                        <span className="grid place-items-center w-10 h-10 rounded-xl bg-warn-100 text-warn-700">
                          <Coffee className="w-5 h-5" />
                        </span>
                      </Card>
                    );
                  }
                  if (!entry) {
                    return (
                      <Card key={slot.index} className="p-4 bg-slate-50/70 border-slate-200/70 flex items-center justify-between">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{slot.label} · {slot.time}</p>
                          <p className="font-semibold text-[14px] text-slate-400 italic mt-1">Free Period</p>
                        </div>
                      </Card>
                    );
                  }
                  const isPractical = entry.subjectType === "Practical";
                  return (
                    <Card
                      key={slot.index}
                      className={cn(
                        "p-4 border-l-4 transition-all",
                        isPractical ? "border-l-ok-500 bg-ok-50/25" : "border-l-brand-600 bg-brand-50/20",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 tnum">
                          {slot.label} · {slot.time}
                        </span>
                        <Badge tone={isPractical ? "ok" : "brand"}>{entry.subjectType || "Theory"}</Badge>
                      </div>
                      <p className="font-display font-bold text-[14.5px] text-night-900">
                        {entry.splitDisplay || entry.subjectName || entry.subjectCode}
                      </p>
                      <p className="font-mono text-[11.5px] font-semibold text-brand-700 mt-0.5">
                        {entry.subjectCode} {entry.groupType ? `(${entry.groupType})` : ""}
                      </p>
                      {entry.teacherName && (
                        <p className="text-[12px] font-semibold text-slate-500 mt-2 pt-2 border-t border-slate-100">
                          Faculty: <span className="text-slate-700">{entry.teacherName}</span>
                        </p>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}

            {/* Weekly Timetable Matrix */}
            <Card className={cn("overflow-hidden", selectedDay !== "ALL" && "hidden lg:block print:block")}>
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid place-items-center w-8 h-8 rounded-lg bg-brand-50 text-brand-600">
                    <Calendar className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">Weekly Schedule Matrix</h3>
                    <p className="text-[12px] font-medium text-slate-400">Monday to Friday · 9 periods daily</p>
                  </div>
                </div>
                <Badge tone="slate">{selectedDay === "ALL" ? "5 days" : selectedDay}</Badge>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1060px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="p-3 font-bold w-28 sticky left-0 z-20 bg-slate-50 border-r border-slate-200">
                        Day
                      </th>
                      {SLOTS_META.map((slot) => (
                        <th
                          key={slot.index}
                          className={cn(
                            "p-2.5 text-center font-bold border-r border-slate-200/80 last:border-r-0",
                            slot.isLunch ? "bg-warn-50/70 text-warn-800 w-24" : "min-w-[125px]",
                          )}
                        >
                          <div>{slot.label}</div>
                          <div className="text-[10px] font-semibold text-slate-400 tracking-tight whitespace-nowrap mt-0.5 tnum">
                            {slot.time}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 text-xs">
                    {DAYS_ORDER.filter((d) => selectedDay === "ALL" || selectedDay === d).map((day) => {
                      const dayEntries = gridMap.get(day);
                      const isToday = day === todayName;
                      return (
                        <tr key={day} className={cn("transition-colors", isToday ? "bg-brand-50/25" : "hover:bg-slate-50/60")}>
                          <td className={cn(
                            "p-3 font-bold text-night-900 sticky left-0 z-10 border-r border-slate-200 shadow-2xs",
                            isToday ? "bg-brand-50" : "bg-white",
                          )}>
                            <div className="flex flex-col items-start gap-1">
                              <span className="text-xs uppercase font-display">{day}</span>
                              {isToday ? (
                                <Badge tone="brand" className="text-[9.5px] py-0 px-1.5">TODAY</Badge>
                              ) : (
                                <span className="text-[10px] text-slate-400 font-semibold">
                                  Day {DAYS_ORDER.indexOf(day) + 1}
                                </span>
                              )}
                            </div>
                          </td>

                          {SLOTS_META.map((slot) => {
                            const entry = dayEntries?.get(slot.index);

                            if (slot.isLunch) {
                              return (
                                <td
                                  key={slot.index}
                                  className="p-2 text-center bg-warn-50/45 border-r border-slate-200/80"
                                >
                                  <div className="flex flex-col items-center justify-center py-2 text-warn-700">
                                    <Coffee className="h-4 w-4 mb-1 opacity-80" />
                                    <span className="text-[10px] font-bold tracking-widest uppercase">
                                      LUNCH
                                    </span>
                                  </div>
                                </td>
                              );
                            }

                            if (!entry) {
                              return (
                                <td
                                  key={slot.index}
                                  className="p-2 text-center text-slate-400 border-r border-slate-200/80"
                                >
                                  <span className="text-[11px] italic">Free</span>
                                </td>
                              );
                            }

                            const isPractical = entry.subjectType === "Practical";
                            const isSplit = entry.groupType === "G1/G2" || entry.splitDisplay;

                            return (
                              <td
                                key={slot.index}
                                className={cn(
                                  "p-2 align-top border-r border-slate-200/80 last:border-r-0 transition-colors",
                                  isPractical
                                    ? "bg-ok-50/30 hover:bg-ok-50/60"
                                    : "bg-brand-50/20 hover:bg-brand-50/45",
                                )}
                              >
                                {isSplit ? (
                                  <div className="flex flex-col h-full justify-between gap-1 p-1.5 bg-white rounded-lg border border-ok-200/90 shadow-2xs">
                                    <div className="text-[11px] font-bold text-ok-800 leading-snug">
                                      {entry.splitDisplay ? (
                                        entry.splitDisplay.includes(",") ? (
                                          <>
                                            <div>{entry.splitDisplay.split(",")[0].trim()},</div>
                                            <div>{entry.splitDisplay.split(",")[1].trim()}</div>
                                          </>
                                        ) : (
                                          <div>{entry.splitDisplay}</div>
                                        )
                                      ) : (
                                        <div>{entry.subjectCode}</div>
                                      )}
                                    </div>
                                    <div className="text-[9.5px] font-semibold text-ok-700 truncate mt-0.5">
                                      {entry.subjectName}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex flex-col h-full justify-between gap-1 p-1">
                                    <div>
                                      <div className="font-bold text-[11.5px] text-night-900 tracking-tight">
                                        {entry.subjectCode}
                                        <span className="text-slate-400 font-semibold ml-1">({entry.groupType || "ALL"})</span>
                                      </div>
                                      <div className="text-[10px] font-medium text-slate-500 line-clamp-1 mt-0.5">
                                        {entry.subjectName}
                                      </div>
                                    </div>

                                    {entry.teacherName && (
                                      <div className="text-[10.5px] font-bold uppercase text-brand-700 tracking-wide mt-1 pt-1 border-t border-slate-200/60">
                                        {entry.teacherName.split(" ")[0]}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* Faculty & Subject Directory Section */}
            <Card className="overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="grid place-items-center w-8 h-8 rounded-lg bg-brand-50 text-brand-600">
                    <BookOpen className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">
                      Faculty & Subject Directory
                    </h3>
                    <p className="text-[12px] text-slate-400 font-medium">
                      Theory courses, lab practicals, assigned faculty, and employee codes
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-72 print:hidden">
                  <SearchInput
                    value={directorySearch}
                    onChange={setDirectorySearch}
                    placeholder="Search faculty or subject…"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th className="w-14 text-center">S.No.</th>
                      <th>Type</th>
                      <th>Subject Name</th>
                      <th>Sub Code</th>
                      <th>Emp Code</th>
                      <th>Faculty / Employee Name</th>
                      <th>Dept</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDirectory.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-10 text-slate-400 font-medium">
                          No matching subjects or faculty found in directory.
                        </td>
                      </tr>
                    ) : (
                      filteredDirectory.map((item) => (
                        <tr key={item.sNo}>
                          <td className="text-center font-bold text-slate-400 tnum">{item.sNo}</td>
                          <td>
                            <Badge tone={item.subjectType === "Theory" ? "brand" : "ok"}>
                              {item.subjectType}
                            </Badge>
                          </td>
                          <td className="font-bold text-night-900">{item.subjectName}</td>
                          <td className="font-mono font-bold text-[12px] text-brand-700">{item.subjectCode}</td>
                          <td className="font-mono text-slate-600 font-semibold">{item.employeeCode}</td>
                          <td className="font-semibold text-slate-800">{item.employeeName}</td>
                          <td><Badge tone="slate">{item.departmentName}</Badge></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>

      <Modal
        open={importOpen}
        onClose={() => {
          if (!importing) setImportOpen(false);
        }}
        title="Import Timetable from CSV"
        subtitle="Upload a Grid CSV (Day/Time × Lectures) or Structured CSV to replace the selected class timetable."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              disabled={importing}
              onClick={() => setImportOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              icon={Upload}
              loading={importing}
              disabled={!csvFile}
              onClick={handleImportCsv}
            >
              Upload & Update Timetable
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {classes.length > 0 && (
            <div>
              <label className="block text-[12px] font-bold text-slate-600 mb-1.5">
                Target Class
              </label>
              <Select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.branch} · Sec {c.section})
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div>
            <label className="block text-[12px] font-bold text-slate-600 mb-1.5">
              Select CSV File (.csv)
            </label>
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="grid place-items-center w-10 h-10 rounded-lg bg-brand-50 text-brand-600 shrink-0">
                  <FileSpreadsheet className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-night-900 truncate">
                    {csvFile ? csvFile.name : "No CSV file selected"}
                  </p>
                  <p className="text-[11.5px] text-slate-500">
                    {csvFile
                      ? `${(csvFile.size / 1024).toFixed(1)} KB`
                      : "Supports Grid CSV (Day/Time header) or Structured CSV (dayOfWeek,slotIndex,...)"}
                  </p>
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                Browse CSV
              </Button>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-[12px] text-slate-600 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-night-900">Supported CSV Formats</span>
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="text-brand-600 hover:text-brand-700 font-bold underline cursor-pointer"
              >
                Download current CSV template
              </button>
            </div>
            <p className="font-mono text-[11px] bg-white border border-slate-200 rounded-lg p-2 overflow-x-auto whitespace-nowrap">
              Day/Time,Lect. No. : 01 09:10-10:00,Lect. No. : 02 10:00-10:50,...
            </p>
            <p className="text-[11.5px] text-slate-500">
              Split labs can be written as <code className="font-mono text-night-900">"BCC 351(G1) NEHA, BCS351(G2) ARPITA"</code>.
            </p>
          </div>
        </div>
      </Modal>
    </Layout>
  );
}
export default TimeTablePage;
