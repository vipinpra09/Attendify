import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowUpRight, BarChart3, Bell, BookOpen, CalendarCheck2,
  GraduationCap, Inbox, Percent, RefreshCw, School, TrendingUp, Users,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Layout } from "../components/layout";
import { Badge, Button, Card, Confirm, EmptyState, PctBadge, Progress, StatCard, TableSkeleton, useToast, cn } from "../components/ui";
import { Donut, SubjectBars, TrendArea } from "../components/charts";
import { fmtDay, initials, type AdminStats } from "../lib/types";

export default function AdminDashboard() {
  const { token, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await api.stats.admin(token));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load statistics.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const doReset = async () => {
    setResetting(true);
    try {
      await api.system.resetDemo(token);
      toast.push("success", "Demo data has been regenerated.");
      setResetOpen(false);
      await load();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Reset failed.");
    } finally {
      setResetting(false);
    }
  };

  return (
    <Layout title="Admin Dashboard" sub="System-wide attendance overview">
      {/* command banner */}
      <div className="anim-fade-up mb-5 rounded-2xl night-banner px-6 py-5 flex flex-wrap items-center justify-between gap-4 shadow-[0_14px_36px_-16px_rgba(15,20,46,0.45)]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-300">
            Institution Overview
          </p>
          <h1 className="font-display font-bold text-white text-[1.45rem] sm:text-[1.6rem] tracking-tight mt-0.5">
            Welcome back, {user?.name?.split(" ")[0] ?? "Admin"}
          </h1>
          <p className="text-[13px] font-medium text-slate-300 mt-0.5">
            {stats
              ? `${stats.students} students · ${stats.teachers} faculty · ${stats.lowStudents.length} below 75% threshold`
              : "Loading real-time campus attendance metrics…"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="dark" className="bg-white/10 hover:bg-white/18 border border-white/12 shadow-none" icon={Users} onClick={() => navigate("/admin/students")}>
            Students
          </Button>
          <Button size="sm" variant="dark" className="bg-white/10 hover:bg-white/18 border border-white/12 shadow-none" icon={Bell} onClick={() => navigate("/admin/notices")}>
            Notices
          </Button>
          <Button size="sm" variant="dark" className="bg-white/10 hover:bg-white/18 border border-white/12 shadow-none" icon={BarChart3} onClick={() => navigate("/admin/reports")}>
            Reports
          </Button>
          <Button size="sm" variant="outline" className="border-white/15 bg-white text-night-900 hover:bg-brand-50" icon={RefreshCw} onClick={() => setResetOpen(true)}>
            Reset Demo
          </Button>
        </div>
      </div>

      {loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-[108px] rounded-2xl" />)}
          </div>
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="skeleton h-[290px] rounded-2xl" />
            <div className="skeleton h-[290px] rounded-2xl lg:col-span-2" />
          </div>
        </div>
      )}

      {error && !loading && (
        <Card><EmptyState icon={AlertTriangle} title="Could not load dashboard" hint={error}
          action={<Button onClick={() => void load()} icon={RefreshCw}>Retry</Button>} /></Card>
      )}

      {stats && !loading && (
        <div className="space-y-5">
          {/* headline stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard icon={Users} label="Total Students" value={stats.students} sub="Across all classes" delay={0} />
            <StatCard icon={GraduationCap} label="Total Teachers" value={stats.teachers} sub="Active faculty" tone="ok" delay={60} />
            <StatCard icon={BookOpen} label="Total Subjects" value={stats.subjects} sub={`${stats.subjectwise.filter((s) => s.total > 0).length} with attendance`} tone="warn" delay={120} />
            <StatCard icon={School} label="Total Classes" value={stats.classes} sub="Active sections" tone="night" delay={180} />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <Card className="p-5 anim-fade-up">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-[0.08em] text-slate-500">
                  <CalendarCheck2 className="w-4 h-4 text-brand-600" /> {stats.today.isToday ? "Today's Attendance" : "Last Session"}
                </span>
                {stats.today.isToday && <Badge tone="ok">LIVE</Badge>}
              </div>
              <p className="mt-2.5 font-display text-[1.85rem] font-bold text-night-900 tnum leading-none">
                {stats.today.percent === null ? "—" : `${stats.today.percent}%`}
              </p>
              <Progress value={stats.today.percent} className="mt-3" />
              <p className="mt-2 text-[12px] font-semibold text-slate-500 tnum">
                {stats.today.present}/{stats.today.total} present · {fmtDay(stats.today.date)}
              </p>
            </Card>

            <Card className="p-5 anim-fade-up" >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-[0.08em] text-slate-500">
                  <Percent className="w-4 h-4 text-ok-600" /> Average Attendance
                </span>
                <PctBadge percent={stats.averagePercent} />
              </div>
              <p className="mt-2.5 font-display text-[1.85rem] font-bold text-night-900 tnum leading-none">{stats.averagePercent ?? "—"}%</p>
              <Progress value={stats.averagePercent} className="mt-3" />
              <p className="mt-2 text-[12px] font-semibold text-slate-500 tnum">{stats.presentTotal + stats.absentTotal} records · all time</p>
            </Card>

            <button onClick={() => navigate("/admin/reports?tab=low")} className="text-left group cursor-pointer">
              <Card className={cn(
                "p-5 anim-fade-up transition-all duration-200 h-full flex flex-col justify-between",
                stats.lowStudents.length > 0
                  ? "border-bad-200/90 bg-gradient-to-br from-bad-50/50 via-white to-white hover:border-bad-300 hover:shadow-[0_12px_28px_-12px_rgba(226,61,78,0.35)]"
                  : "hover:border-ok-300",
              )}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[11.5px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    <AlertTriangle className={cn("w-4 h-4", stats.lowStudents.length ? "text-bad-500" : "text-ok-500")} /> Low Attendance
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-bad-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </div>
                <div>
                  <p className={cn("mt-2.5 font-display text-[1.85rem] font-bold tnum leading-none", stats.lowStudents.length ? "text-bad-600" : "text-ok-600")}>
                    {stats.lowStudents.length}
                  </p>
                  <p className="mt-2 text-[12px] font-semibold text-slate-500">
                    {stats.lowStudents.length === 0 ? "All students above 75%" : "students below 75% · view report"}
                  </p>
                </div>
              </Card>
            </button>
          </div>

          {/* charts row */}
          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="p-5 anim-fade-up flex flex-col justify-between">
              <div>
                <h3 className="font-display font-bold text-[15.5px] text-night-900 mb-0.5">Present vs Absent</h3>
                <p className="text-[12px] font-semibold text-slate-400 mb-4 tnum">{stats.presentTotal} present · {stats.absentTotal} absent</p>
              </div>
              <div className="flex justify-center py-2">
                <Donut present={stats.presentTotal} absent={stats.absentTotal} />
              </div>
              <div className="grid grid-cols-2 gap-2.5 mt-4 pt-3 border-t border-slate-100">
                <div className="rounded-xl bg-ok-50/70 border border-ok-100 px-3 py-2 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ok-700">Present</p>
                  <p className="font-display font-bold text-[15px] text-ok-700 tnum mt-0.5">{stats.presentTotal}</p>
                </div>
                <div className="rounded-xl bg-bad-50/70 border border-bad-100 px-3 py-2 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-bad-700">Absent</p>
                  <p className="font-display font-bold text-[15px] text-bad-700 tnum mt-0.5">{stats.absentTotal}</p>
                </div>
              </div>
            </Card>
            <Card className="p-5 lg:col-span-2 anim-fade-up">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="font-display font-bold text-[15.5px] text-night-900">Attendance Trend</h3>
                <Badge tone="brand"><TrendingUp className="w-3.5 h-3.5" /> last {stats.trend.length} sessions</Badge>
              </div>
              <p className="text-[12px] font-semibold text-slate-400 mb-3">Institute-wide daily attendance percentage · hover points to inspect</p>
              <TrendArea points={stats.trend} />
            </Card>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Card className="p-5 lg:col-span-2 anim-fade-up">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="font-display font-bold text-[15.5px] text-night-900">Subject-wise Attendance</h3>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">75% target line</span>
              </div>
              <p className="text-[12px] font-semibold text-slate-400 mb-4">Vertical marker shows the 75% minimum attendance threshold</p>
              <SubjectBars items={stats.subjectwise} />
            </Card>

            <Card className="anim-fade-up overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-display font-bold text-[15.5px] text-night-900">At-Risk Students</h3>
                <Badge tone={stats.lowStudents.length ? "bad" : "ok"}>{stats.lowStudents.length}</Badge>
              </div>
              {stats.lowStudents.length === 0 ? (
                <EmptyState icon={Inbox} title="No low attendance" hint="Every student is above the 75% threshold." />
              ) : (
                <>
                  <ul className="flex-1 divide-y divide-slate-100">
                    {stats.lowStudents.slice(0, 6).map((s) => (
                      <li key={s.studentId} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/80 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="grid place-items-center w-8 h-8 rounded-lg bg-bad-50 text-bad-700 border border-bad-100 text-[11px] font-bold shrink-0">
                            {initials(s.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13.5px] font-bold text-slate-700 truncate">{s.name}</p>
                            <p className="text-[11px] font-semibold text-slate-400 truncate">{s.enrollmentNo} · {s.className}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[14px] font-bold text-bad-600 tnum">{s.percent}%</p>
                          <p className="text-[10.5px] font-semibold text-slate-400 tnum">needs {s.needed}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {stats.lowStudents.length > 6 && (
                    <button
                      onClick={() => navigate("/admin/reports?tab=low")}
                      className="px-5 py-2.5 text-[12px] font-bold text-brand-700 bg-brand-50/60 hover:bg-brand-50 border-t border-slate-100 transition-colors cursor-pointer"
                    >
                      View all {stats.lowStudents.length} students →
                    </button>
                  )}
                </>
              )}
            </Card>
          </div>

          {/* recent sessions */}
          <Card className="anim-fade-up overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-[15.5px] text-night-900">Latest Sessions</h3>
                <p className="text-[12px] font-medium text-slate-400">Most recently recorded attendance logs</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => navigate("/admin/reports")}>Open reports →</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr><th>Date</th><th>Class</th><th>Subject</th><th>Teacher</th><th>Present</th><th>%</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {stats.sessions.map((s, i) => (
                    <tr key={`${s.date}-${s.classId}-${s.subjectId}`} className="anim-fade-up" style={{ animationDelay: `${i * 35}ms` }}>
                      <td className="font-semibold text-slate-600 whitespace-nowrap">{fmtDay(s.date)}</td>
                      <td><Badge tone="brand">{s.className}</Badge></td>
                      <td className="font-bold text-slate-700"><span className="font-mono text-[11px] text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded mr-1.5">{s.subjectCode}</span>{s.subjectName}</td>
                      <td className="text-slate-500 font-semibold">{s.teacherName}</td>
                      <td className="tnum font-semibold text-slate-600">{s.present}/{s.total}</td>
                      <td className="tnum font-bold" style={{ color: (s.percent ?? 100) >= 75 ? "var(--color-ok-600)" : "var(--color-bad-600)" }}>{s.percent}%</td>
                      <td><PctBadge percent={s.percent} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {stats.sessions.length === 0 && <TableSkeleton rows={0} />}
            </div>
          </Card>
        </div>
      )}

      <Confirm
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => void doReset()}
        title="Reset demo data?"
        confirmLabel="Reset Data"
        loading={resetting}
        message="All students, teachers, subjects, classes and attendance records will be regenerated from the original seed. Any changes you made will be lost."
      />
    </Layout>
  );
}
