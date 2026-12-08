import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BarChart3, CalendarCheck2, Clock,
  GraduationCap, Inbox, RefreshCw, TrendingUp, Users,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Layout } from "../components/layout";
import { Badge, Button, Card, Confirm, EmptyState, TableSkeleton, useToast, cn } from "../components/ui";
import { Donut, SubjectBars, TrendArea } from "../components/charts";
import { fmtDay, initials, type AdminStats } from "../lib/types";

function Sparkline({ color, points }: { color: string; points: string }) {
  return (
    <svg viewBox="0 0 64 28" className="w-14 h-7 shrink-0" fill="none">
      <polyline
        points={points}
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function AdminDashboard() {
  const { token, user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const firstName = user?.name?.split(" ")[0] ?? "Admin";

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

  useEffect(() => {
    void load();
  }, [load]);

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
    <Layout title="Admin Dashboard" sub="Here's what's happening in your institution today.">
      {/* Hero greeting header matching reference UI */}
      <div className="anim-fade-up mb-5 rounded-2xl bg-gradient-to-r from-[#eef4ff] via-[#f4f8ff] to-[#e4eeff] border border-blue-100/80 px-6 py-5 flex flex-wrap items-center justify-between gap-4 relative overflow-hidden">
        <div
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-72 opacity-20 bg-[radial-gradient(circle_at_right,_#3b82f6,_transparent_70%)]"
          aria-hidden
        />
        <div className="relative">
          <h1 className="font-display font-extrabold text-[1.65rem] sm:text-[1.95rem] tracking-tight text-[#0f172a] leading-tight">
            Welcome back, <span className="text-[#2563eb]">{firstName}</span> 👋
          </h1>
          <p className="text-[13.5px] font-medium text-slate-500 mt-1">
            Here&apos;s what&apos;s happening in your institution today.
          </p>
        </div>
        <div className="relative flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={RefreshCw}
            onClick={() => setResetOpen(true)}
            className="bg-white/90 border-slate-200/90 text-night-900 hover:bg-white"
          >
            Reset Demo
          </Button>
          <Button
            size="sm"
            onClick={() => navigate("/admin/reports")}
            className="bg-[#2563eb] hover:bg-[#1d4ed8] text-white"
          >
            View Report <ArrowRight className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {loading && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-[108px] rounded-2xl" />
            ))}
          </div>
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="skeleton h-[290px] rounded-2xl" />
            <div className="skeleton h-[290px] rounded-2xl" />
            <div className="skeleton h-[290px] rounded-2xl" />
          </div>
        </div>
      )}

      {error && !loading && (
        <Card>
          <EmptyState
            icon={AlertTriangle}
            title="Could not load dashboard"
            hint={error}
            action={
              <Button onClick={() => void load()} icon={RefreshCw}>
                Retry
              </Button>
            }
          />
        </Card>
      )}

      {stats && !loading && (
        <div className="space-y-5">
          {/* 4 KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4.5 anim-fade-up flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="grid place-items-center w-11 h-11 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                  <Users className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-slate-500">Total Students</p>
                  <p className="font-display font-extrabold text-[1.65rem] text-night-900 leading-tight tnum">
                    {stats.students.toLocaleString()}
                  </p>
                  <p className="text-[11px] font-bold text-ok-600 mt-0.5">↑ Active roster</p>
                </div>
              </div>
              <Sparkline color="#3b82f6" points="4,22 18,16 30,19 44,10 60,14" />
            </Card>

            <Card className="p-4.5 anim-fade-up flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="grid place-items-center w-11 h-11 rounded-xl bg-purple-50 text-purple-600 shrink-0">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-slate-500">Faculty</p>
                  <p className="font-display font-extrabold text-[1.65rem] text-night-900 leading-tight tnum">
                    {stats.teachers}
                  </p>
                  <p className="text-[11px] font-semibold text-ok-600 mt-0.5">↑ Active teachers</p>
                </div>
              </div>
              <Sparkline color="#8b5cf6" points="4,20 18,18 32,12 46,16 60,9" />
            </Card>

            <Card className="p-4.5 anim-fade-up flex items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="grid place-items-center w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
                  <CalendarCheck2 className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-slate-500">Today&apos;s Attendance</p>
                  <p className="font-display font-extrabold text-[1.65rem] text-night-900 leading-tight tnum">
                    {stats.today.percent === null ? `${stats.averagePercent ?? 0}%` : `${stats.today.percent}%`}
                  </p>
                  <p className="text-[11px] font-bold text-ok-600 mt-0.5">
                    {stats.today.present}/{stats.today.total} present
                  </p>
                </div>
              </div>
              <Sparkline color="#10b981" points="4,22 18,15 30,18 46,8 60,12" />
            </Card>

            <button
              type="button"
              onClick={() => navigate("/admin/reports?tab=low")}
              className="text-left group cursor-pointer"
            >
              <Card className="p-4.5 anim-fade-up h-full flex items-center justify-between gap-3 hover:border-amber-300 transition-colors">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="grid place-items-center w-11 h-11 rounded-xl bg-amber-50 text-amber-500 shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-slate-500">At-Risk Students</p>
                    <p className="font-display font-extrabold text-[1.65rem] text-night-900 leading-tight tnum">
                      {stats.lowStudents.length}
                    </p>
                    <p className="text-[11px] font-semibold text-rose-500 mt-0.5">&lt; 75% attendance</p>
                  </div>
                </div>
                <Sparkline color="#f59e0b" points="4,20 18,17 30,21 44,12 60,16" />
              </Card>
            </button>
          </div>

          {/* 3-column analytics row */}
          <div className="grid lg:grid-cols-12 gap-4">
            <Card className="p-5 lg:col-span-5 anim-fade-up">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-2 font-display font-bold text-[15px] text-night-900">
                  <TrendingUp className="w-4 h-4 text-blue-600" /> Attendance Trend
                </span>
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                  Last {stats.trend.length} Days
                </span>
              </div>
              <TrendArea points={stats.trend} />
            </Card>

            <Card className="p-5 lg:col-span-3 anim-fade-up flex flex-col justify-between">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                <h3 className="font-display font-bold text-[15px] text-night-900">Present vs Absent</h3>
              </div>
              <div className="flex justify-center py-2">
                <Donut present={stats.presentTotal} absent={stats.absentTotal} />
              </div>
              <div className="space-y-1.5 mt-3 pt-3 border-t border-slate-100 text-[12.5px]">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Present
                  </span>
                  <span className="font-bold text-night-900 tnum">{stats.presentTotal.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-200" /> Absent
                  </span>
                  <span className="font-bold text-night-900 tnum">{stats.absentTotal.toLocaleString()}</span>
                </div>
              </div>
            </Card>

            <Card className="p-5 lg:col-span-4 anim-fade-up">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center gap-2 font-display font-bold text-[15px] text-night-900">
                  <BarChart3 className="w-4 h-4 text-blue-600" /> Subject-wise Attendance
                </span>
                <span className="text-[11px] font-semibold text-slate-500 border border-slate-200 px-2.5 py-0.5 rounded-lg">
                  75% Target
                </span>
              </div>
              <SubjectBars items={stats.subjectwise} />
            </Card>
          </div>

          {/* Bottom 2-column row */}
          <div className="grid lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-5 anim-fade-up overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display font-bold text-[15px] text-night-900">
                  <AlertTriangle className="w-4 h-4 text-rose-500" /> At-Risk Students
                </span>
                <button
                  type="button"
                  onClick={() => navigate("/admin/reports?tab=low")}
                  className="text-[12px] font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {stats.lowStudents.length === 0 ? (
                <EmptyState icon={Inbox} title="No low attendance" hint="Every student is above the 75% threshold." />
              ) : (
                <ul className="divide-y divide-slate-100 flex-1">
                  {stats.lowStudents.slice(0, 5).map((s) => (
                    <li key={s.studentId} className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="grid place-items-center w-9 h-9 rounded-full bg-blue-50 text-blue-700 text-[11.5px] font-bold shrink-0">
                          {initials(s.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-bold text-night-900 truncate">{s.name}</p>
                          <p className="text-[11px] font-semibold text-slate-400 truncate">
                            {s.enrollmentNo} · {s.className}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex flex-col items-end rounded-xl bg-rose-50 border border-rose-100 px-2.5 py-1 text-right shrink-0">
                        <span className="text-[12px] font-extrabold text-rose-600 tnum leading-none">{s.percent}%</span>
                        <span className="text-[10px] font-semibold text-rose-500 mt-0.5">Needs {s.needed}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="lg:col-span-7 anim-fade-up overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display font-bold text-[15px] text-night-900">
                  <Clock className="w-4 h-4 text-blue-600" /> Latest Sessions
                </span>
                <button
                  type="button"
                  onClick={() => navigate("/admin/reports")}
                  className="text-[12px] font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  View All <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Class</th>
                      <th>Subject</th>
                      <th>Teacher</th>
                      <th>Present</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.sessions.map((s) => (
                      <tr key={`${s.date}-${s.classId}-${s.subjectId}`}>
                        <td className="font-semibold text-slate-500 whitespace-nowrap text-[12px]">{fmtDay(s.date)}</td>
                        <td className="text-[12px] font-semibold text-slate-500">{s.className}</td>
                        <td className="font-bold text-night-900 text-[12.5px]">
                          <span className="font-mono text-[11px] text-blue-700 mr-1.5">{s.subjectCode}</span>
                          {s.subjectName}
                        </td>
                        <td className="text-slate-600 font-semibold text-[12.5px]">{s.teacherName}</td>
                        <td className="tnum font-semibold text-slate-700 text-[12.5px]">
                          {s.present} / {s.total}
                        </td>
                        <td>
                          <Badge tone={cn((s.percent ?? 100) >= 75 ? "ok" : "warn") as "ok" | "warn"}>
                            {(s.percent ?? 100) >= 75 ? "Good" : "Low"}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {stats.sessions.length === 0 && <TableSkeleton rows={0} />}
              </div>
            </Card>
          </div>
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
