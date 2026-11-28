import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle, Bell, BookOpen, CalendarCheck2, CalendarDays, CalendarX2,
  ChevronRight, History, Layers, RefreshCw, ShieldCheck, TrendingUp,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Layout } from "../components/layout";
import { Badge, Button, Card, EmptyState, Progress, PctBadge, Ring, StatCard, StatusBadge, cn } from "../components/ui";
import { TrendArea } from "../components/charts";
import { classesNeeded, fmtDate, fmtDay, isLow, MIN_ATTENDANCE, type Notice, type StudentStats } from "../lib/types";

export default function StudentDashboard() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await api.stats.student(token));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
    api.notices.list(token).then(setNotices).catch(() => undefined);
  }, [load, token]);

  const lowSubjects = stats?.subjects.filter((s) => isLow(s.percent)) ?? [];
  const safeBuffer = stats && stats.overall.total > 0 && stats.overall.percent !== null && !isLow(stats.overall.percent)
    ? Math.max(0, Math.floor((stats.overall.attended - (MIN_ATTENDANCE / 100) * stats.overall.total) / (MIN_ATTENDANCE / 100)))
    : 0;

  return (
    <Layout title="My Dashboard" sub="Your personal attendance record — computed live">
      {loading && (
        <div className="space-y-4">
          <div className="skeleton h-[175px] rounded-2xl" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-[108px] rounded-2xl" />)}
          </div>
        </div>
      )}
      {error && !loading && (
        <Card><EmptyState icon={AlertTriangle} title="Could not load your attendance" hint={error} action={<Button onClick={() => void load()} icon={RefreshCw}>Retry</Button>} /></Card>
      )}

      {stats && !loading && (
        <div className="space-y-5">
          {/* overall ring hero card */}
          <Card className="anim-fade-up p-6 flex flex-col md:flex-row items-center gap-6 bg-gradient-to-br from-white via-white to-brand-50/40">
            <Ring value={stats.overall.percent} size={162}>
              <div className="text-center">
                <p className="font-display font-extrabold text-[1.95rem] leading-none text-night-900 tnum">{stats.overall.percent ?? "—"}%</p>
                <p className="text-[10.5px] font-bold uppercase tracking-widest text-slate-400 mt-1">overall</p>
              </div>
            </Ring>
            <div className="flex-1 text-center md:text-left">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-1">
                <span className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-brand-600">Student Record</span>
                {stats.overall.percent !== null && (
                  isLow(stats.overall.percent)
                    ? <Badge tone="bad">Action Needed</Badge>
                    : <Badge tone="ok"><ShieldCheck className="w-3 h-3" /> Safe Zone</Badge>
                )}
              </div>
              <h1 className="font-display font-bold text-[1.6rem] text-night-900 tracking-tight">{user?.name}</h1>
              <p className="text-[13.5px] font-semibold text-slate-600 mt-1">
                {stats.overall.percent === null
                  ? "No classes recorded yet."
                  : !isLow(stats.overall.percent)
                  ? safeBuffer > 0
                    ? `You're above the ${MIN_ATTENDANCE}% rule — you can safely miss up to ${safeBuffer} upcoming class${safeBuffer === 1 ? "" : "es"} and stay eligible.`
                    : `You're right on the ${MIN_ATTENDANCE}% requirement — attend your next class to build a buffer.`
                  : `You need ${classesNeeded(stats.overall.attended, stats.overall.total)} consecutive class${classesNeeded(stats.overall.attended, stats.overall.total) === 1 ? "" : "es"} to reach ${MIN_ATTENDANCE}%.`}
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2 justify-center md:justify-start">
                <Badge tone="ok" className="tnum">{stats.overall.attended} attended</Badge>
                <Badge tone="bad" className="tnum">{stats.overall.missed} missed</Badge>
                <Badge tone="slate" className="tnum">{stats.overall.total} total classes</Badge>
                <Badge tone={stats.lowCount > 0 ? "bad" : "ok"} className="tnum">{stats.lowCount} low subject{stats.lowCount === 1 ? "" : "s"}</Badge>
              </div>
            </div>
            <div className="flex md:flex-col gap-2 shrink-0">
              <Button size="sm" variant="outline" icon={CalendarDays} onClick={() => navigate("/student/timetable")}>
                Time Table
              </Button>
              <Button size="sm" variant="outline" icon={History} onClick={() => navigate("/student/history")}>
                My History
              </Button>
            </div>
          </Card>

          {/* low attendance alerts */}
          {lowSubjects.length > 0 && (
            <div className="anim-fade-up rounded-2xl border border-bad-200 bg-bad-50/75 p-5">
              <p className="flex items-center gap-2 font-display font-bold text-[15px] text-bad-700">
                <AlertTriangle className="w-4.5 h-4.5" /> Low Attendance — action needed
              </p>
              <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {lowSubjects.map((s) => (
                  <div key={s.subjectId} className="rounded-xl bg-white border border-bad-100 px-4 py-3 shadow-2xs">
                    <p className="font-bold text-[13.5px] text-slate-800 truncate">{s.name}</p>
                    <p className="text-[12px] font-semibold text-slate-500 tnum mt-0.5">
                      Attendance: <span className="text-bad-600 font-bold">{s.percent}%</span> · Required: {MIN_ATTENDANCE}%
                    </p>
                    <p className="text-[11.5px] font-bold text-bad-600 mt-1">Attend next {classesNeeded(s.attended, s.total)} classes to recover</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* recent notices section */}
          {notices.length > 0 && (
            <Card className="anim-fade-up p-5 border-brand-200/80 bg-gradient-to-r from-brand-50/45 via-white to-white">
              <div className="flex items-center justify-between gap-3 mb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid place-items-center w-9 h-9 rounded-xl bg-brand-100 text-brand-700">
                    <Bell className="w-4.5 h-4.5" />
                  </span>
                  <div>
                    <h3 className="font-display font-bold text-[15px] text-night-900">
                      Recent Notices & Announcements
                    </h3>
                    <p className="text-[12px] text-slate-500">
                      You have {notices.length} active notice{notices.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
                <Link
                  to="/student/notices"
                  className="inline-flex items-center gap-1 text-[12.5px] font-bold text-brand-600 hover:text-brand-700 hover:underline"
                >
                  View All <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {notices.slice(0, 2).map((n) => {
                  const isDirect = n.targetType === "STUDENT";
                  return (
                    <div
                      key={n.id}
                      className={cn(
                        "p-3.5 rounded-xl border border-l-4 text-left transition-all",
                        isDirect
                          ? "bg-ok-50/50 border-ok-200 border-l-ok-500"
                          : n.priority === "URGENT"
                          ? "bg-bad-50/40 border-bad-200 border-l-bad-500"
                          : "bg-white border-slate-200 border-l-brand-500",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {n.priority === "URGENT" && <Badge tone="bad" className="text-[10px] py-0">URGENT</Badge>}
                          {isDirect ? (
                            <Badge tone="ok" className="text-[10px] py-0">DIRECT TO YOU</Badge>
                          ) : n.targetType === "CLASS" ? (
                            <Badge tone="brand" className="text-[10px] py-0">CLASS</Badge>
                          ) : (
                            <Badge tone="slate" className="text-[10px] py-0">ALL</Badge>
                          )}
                          <span className="font-bold text-[13.5px] text-night-900">{n.title}</span>
                        </div>
                        <span className="text-[11px] text-slate-400 font-medium">
                          {fmtDate(n.createdAt ? n.createdAt.slice(0, 10) : "")}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-slate-600 line-clamp-2 leading-relaxed">{n.content}</p>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={CalendarCheck2} label="Classes Attended" value={stats.overall.attended} sub="All subjects" tone="ok" />
            <StatCard icon={CalendarX2} label="Classes Missed" value={stats.overall.missed} sub="All subjects" tone="bad" delay={60} />
            <StatCard icon={Layers} label="Total Classes" value={stats.overall.total} sub="Sessions held" tone="night" delay={120} />
            <StatCard icon={BookOpen} label="Low Subjects" value={stats.lowCount} sub={`Below ${MIN_ATTENDANCE}% threshold`} tone={stats.lowCount > 0 ? "warn" : "ok"} delay={180} />
          </div>

          <div className="grid lg:grid-cols-3 gap-4 items-start">
            {/* subject table */}
            <Card className="lg:col-span-2 overflow-hidden anim-fade-up">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-[15.5px] text-night-900">Subject-wise Attendance</h3>
                  <p className="text-[12px] font-medium text-slate-400">75% minimum required per subject</p>
                </div>
                <Badge tone="brand" className="tnum">{stats.subjects.length} subjects</Badge>
              </div>
              {stats.subjects.length === 0 ? (
                <EmptyState icon={BookOpen} title="No subjects yet" hint="Subjects for your branch and semester will appear once the admin creates them." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="tbl">
                    <thead><tr><th>Subject</th><th>Total</th><th>Attended</th><th>Absent</th><th className="w-[22%]">Percentage</th><th>Status</th></tr></thead>
                    <tbody>
                      {stats.subjects.map((s, i) => (
                        <tr key={s.subjectId} className="anim-fade-up" style={{ animationDelay: `${i * 35}ms` }}>
                          <td>
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-bold text-slate-800">{s.name}</p>
                              {s.subjectType && (
                                <Badge tone={s.subjectType === "Practical" ? "warn" : "brand"} className="text-[10px] py-0 px-1.5 font-semibold">
                                  {s.subjectType}
                                </Badge>
                              )}
                            </div>
                            <p className="font-mono text-[11px] text-slate-400 mt-0.5">{s.code} · {s.teacherName}{s.employeeCode ? ` (${s.employeeCode})` : ""}</p>
                          </td>
                          <td className="tnum font-semibold text-slate-600">{s.total}</td>
                          <td className="tnum font-semibold text-ok-600">{s.attended}</td>
                          <td className="tnum font-semibold text-bad-600">{s.total - s.attended}</td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <Progress value={s.percent} className="flex-1" />
                              <span className="tnum text-[12.5px] font-bold text-slate-700 w-11 text-right">{s.percent === null ? "—" : `${s.percent}%`}</span>
                            </div>
                          </td>
                          <td><PctBadge percent={s.percent} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            {/* trend + recent */}
            <div className="space-y-4">
              <Card className="p-5 anim-fade-up">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-display font-bold text-[15.5px] text-night-900">My Trend</h3>
                  <Badge tone="brand"><TrendingUp className="w-3.5 h-3.5" /> daily %</Badge>
                </div>
                <TrendArea points={stats.trend} height={175} />
              </Card>
              <Card className="overflow-hidden anim-fade-up">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h3 className="font-display font-bold text-[15.5px] text-night-900">Recent Records</h3>
                  <Link to="/student/history" className="text-[12px] font-bold text-brand-600 hover:underline">All →</Link>
                </div>
                {stats.recent.length === 0 ? (
                  <EmptyState icon={CalendarCheck2} title="Nothing yet" hint="Your attendance will appear here as teachers mark classes." />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {stats.recent.map((r) => (
                      <li key={r.id} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-slate-50/80 transition-colors">
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-slate-700 truncate">{r.subjectName}</p>
                          <p className="text-[11px] font-semibold text-slate-400">{fmtDay(r.date)}</p>
                        </div>
                        <StatusBadge status={r.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
