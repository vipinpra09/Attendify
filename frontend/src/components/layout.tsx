import { useEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3, BookOpen, Calendar, Camera, ClipboardCheck, GraduationCap, History, Layers,
  LayoutDashboard, LogOut, Menu, ScanFace, School, Search, ShieldCheck, UserRound, Users, X, Bell, AlertTriangle,
  CalendarDays, CheckCircle2, ArrowRight, ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import { Badge, Logo, cn, useToast } from "./ui";
import { initials, type Role, type User } from "../lib/types";

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

const NAV: Record<Role, NavItem[]> = {
  ADMIN: [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/admin/students", label: "Students", icon: Users },
    { to: "/admin/teachers", label: "Teachers", icon: GraduationCap },
    { to: "/admin/subjects", label: "Subjects", icon: BookOpen },
    { to: "/admin/classes", label: "Classes", icon: School },
    { to: "/admin/timetable", label: "Time Table", icon: CalendarDays },
    { to: "/admin/smart-attendance", label: "AI Camera & Alerts", icon: ScanFace },
    { to: "/admin/notices", label: "Notices", icon: Bell },
    { to: "/admin/reports", label: "Reports", icon: BarChart3 },
    { to: "/privacy-center", label: "Privacy Center", icon: ShieldCheck },
  ],
  TEACHER: [
    { to: "/teacher", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/teacher/attendance", label: "Mark Attendance", icon: ClipboardCheck },
    { to: "/teacher/history", label: "Attendance History", icon: History },
    { to: "/teacher/timetable", label: "Time Table", icon: CalendarDays },
    { to: "/teacher/smart-attendance", label: "AI Camera & Alerts", icon: ScanFace },
    { to: "/teacher/notices", label: "Notices", icon: Bell },
    { to: "/teacher/reports", label: "Reports", icon: BarChart3 },
    { to: "/teacher/profile", label: "Profile", icon: UserRound },
    { to: "/privacy-center", label: "Privacy Center", icon: ShieldCheck },
  ],
  STUDENT: [
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/student/timetable", label: "Time Table", icon: CalendarDays },
    { to: "/student/history", label: "My History", icon: History },
    { to: "/student/notices", label: "Notices", icon: Bell },
    { to: "/student/profile", label: "Profile", icon: UserRound },
    { to: "/privacy-center", label: "Privacy Center", icon: ShieldCheck },
  ],
};

const roleTone: Record<Role, "night" | "brand" | "ok"> = { ADMIN: "night", TEACHER: "brand", STUDENT: "ok" };
const roleLabel: Record<Role, string> = { ADMIN: "Admin Console", TEACHER: "Faculty Portal", STUDENT: "Student Portal" };

function SidebarContent({ user, onNavigate }: { user: User; onNavigate?: () => void }) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const items = NAV[user.role];
  const hasProfile = user.role === "TEACHER" || user.role === "STUDENT";
  const canSmartCamera = user.role === "ADMIN" || user.role === "TEACHER";

  return (
    <div className="flex flex-col h-full bg-gradient-to-b from-[#132240] via-[#101c36] to-[#0b152a] text-white relative overflow-hidden">
      <div className="relative px-5 pt-6 pb-4">
        <Logo dark />
        <p className="mt-2.5 text-[11.5px] font-medium text-slate-300/80 leading-snug">
          Smart Attendance.
          <br />
          Better Tracking.
        </p>
      </div>

      <nav className="relative flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold transition-all duration-150",
                isActive
                  ? "bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white shadow-[0_6px_18px_-4px_rgba(37,99,235,0.65)]"
                  : "text-slate-300 hover:bg-white/10 hover:text-white",
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className={cn(
                    "w-[18px] h-[18px] shrink-0 transition-transform duration-150",
                    isActive ? "text-white" : "text-slate-400 group-hover:text-white",
                  )}
                />
                <span className="truncate">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {canSmartCamera && (
        <div className="px-3 pb-3">
          <div className="rounded-2xl bg-white/8 border border-white/10 p-3.5 text-center space-y-2">
            <span className="mx-auto grid place-items-center w-9 h-9 rounded-xl bg-blue-500/20 text-blue-300 border border-blue-400/20">
              <Camera className="w-5 h-5" />
            </span>
            <div>
              <p className="font-display font-bold text-[12.5px] text-white leading-tight">
                AI-Powered Monitoring
              </p>
              <p className="text-[11px] text-slate-300/80 mt-0.5 leading-snug">
                Keep your campus safe and disciplined.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                navigate(`/${user.role.toLowerCase()}/smart-attendance`);
              }}
              className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white py-1.5 px-3 text-[11.5px] font-bold transition-colors cursor-pointer"
            >
              Learn More <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="relative p-3 border-t border-white/10 bg-[#0a1326]/70">
        <div className="flex items-center gap-2.5 rounded-xl bg-white/6 border border-white/10 px-3 py-2">
          <button
            type="button"
            disabled={!hasProfile}
            onClick={() => {
              if (!hasProfile) return;
              onNavigate?.();
              navigate(`/${user.role.toLowerCase()}/profile`);
            }}
            className={cn(
              "flex items-center gap-2.5 min-w-0 flex-1 text-left",
              hasProfile ? "cursor-pointer group" : "cursor-default",
            )}
          >
            <span className="grid place-items-center w-8 h-8 rounded-full bg-white text-[#132240] text-[12px] font-extrabold shrink-0">
              {initials(user.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-bold text-white truncate group-hover:text-blue-300 transition-colors">{user.name}</p>
              <p className="text-[10.5px] font-semibold text-slate-400 capitalize">{user.role.toLowerCase()}</p>
            </div>
          </button>
          <button
            onClick={() => {
              logout();
              toast.push("info", "You have been logged out.");
              navigate("/login");
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Logout"
            aria-label="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- low attendance alert bell ---------- */
interface LowEntry { enrollmentNo: string; name: string; className: string; percent: number | null; needed: number }

function AlertBell({ user }: { user: User }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<LowEntry[] | null>(null);
  const navigate = useNavigate();
  const { token } = useAuth();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (user.role === "ADMIN") {
          const stats = await api.stats.admin(token);
          if (!cancelled) setEntries(stats.lowStudents.map((s) => ({ enrollmentNo: s.enrollmentNo, name: s.name, className: s.className, percent: s.percent, needed: s.needed })));
        } else {
          const rep = await api.reports.generate(token, "low", {});
          if (!cancelled) setEntries(rep.rows.map((r) => ({ enrollmentNo: String(r[0]), name: String(r[1]), className: String(r[2]), percent: typeof r[5] === "number" ? r[5] : parseFloat(String(r[5])), needed: Number(r[6]) })));
        }
      } catch {
        if (!cancelled) setEntries([]);
      }
    })();
    return () => { cancelled = true; };
  }, [token, user.role]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const count = entries?.length ?? 0;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "relative p-2.5 rounded-xl border bg-white transition-all cursor-pointer",
          open
            ? "border-brand-300 text-brand-600 bg-brand-50/40"
            : count > 0
            ? "border-slate-200 text-slate-600 hover:text-bad-600 hover:border-bad-200 hover:bg-bad-50"
            : "border-slate-200 text-slate-500 hover:text-brand-600 hover:border-brand-200",
        )}
        aria-label="Low attendance alerts"
      >
        <Bell className="w-[18px] h-[18px]" />
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[19px] h-[19px] px-1 grid place-items-center rounded-full bg-bad-500 text-white text-[10px] font-bold tnum ring-2 ring-paper">
            {count}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2.5 w-[340px] max-w-[88vw] bg-white rounded-2xl border border-slate-200/90 shadow-[0_20px_54px_-12px_rgba(15,20,46,0.28)] anim-scale-in z-50 overflow-hidden">
          <div className="px-4 py-3 bg-gradient-to-r from-bad-50 to-white border-b border-bad-100 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-bad-600" />
              <p className="text-[13px] font-bold text-bad-700">Low Attendance Alerts</p>
            </span>
            <Badge tone="bad" className="tnum">&lt; 75%</Badge>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {entries === null ? (
              <p className="px-4 py-7 text-[13px] text-slate-400 text-center font-medium">Loading alerts…</p>
            ) : entries.length === 0 ? (
              <div className="px-4 py-7 text-center">
                <CheckCircle2 className="w-7 h-7 text-ok-500 mx-auto mb-2" />
                <p className="text-[13px] text-slate-600 font-bold">All clear!</p>
                <p className="text-[12px] text-slate-400 mt-0.5">Everyone is above the 75% requirement.</p>
              </div>
            ) : (
              entries.slice(0, 8).map((e) => (
                <div key={e.enrollmentNo} className="px-4 py-2.5 border-b border-slate-100 last:border-0 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors">
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-slate-700 truncate">{e.name}</p>
                    <p className="text-[11px] font-semibold text-slate-400">{e.enrollmentNo} · {e.className}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge tone="bad" className="tnum">{e.percent}%</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
          <button
            onClick={() => {
              setOpen(false);
              navigate(`/${user.role.toLowerCase()}/reports?tab=low`);
            }}
            className="w-full px-4 py-2.5 text-[12.5px] font-bold text-brand-700 bg-brand-50/70 hover:bg-brand-100/70 transition-colors flex items-center justify-center gap-1 cursor-pointer border-t border-brand-100"
          >
            View full low-attendance report <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- shell ---------- */
export function Layout({ title, sub, children, actions }: { title: string; sub?: string; children: ReactNode; actions?: ReactNode }) {
  const { user } = useAuth();
  const [drawer, setDrawer] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#f5f8fe]">
      {/* desktop sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-[240px] z-40">
        <SidebarContent user={user} />
      </aside>

      {/* mobile drawer */}
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-night-950/50 backdrop-blur-[2px] anim-fade-in" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-[264px] anim-drawer shadow-2xl">
            <SidebarContent user={user} onNavigate={() => setDrawer(false)} />
            <button onClick={() => setDrawer(false)} className="absolute top-5 -right-12 p-2.5 rounded-xl bg-white text-night-900 shadow-lg" aria-label="Close menu">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      <div className="lg:pl-[240px] flex flex-col min-h-screen">
        <header className="sticky top-0 z-30 bg-[#f5f8fe]/90 backdrop-blur-md border-b border-slate-200/70">
          <div className="flex items-center gap-3 px-4 sm:px-7 h-[64px] max-w-[1320px] w-full mx-auto">
            <button onClick={() => setDrawer(true)} className="lg:hidden p-2 -ml-1.5 rounded-xl text-slate-600 hover:bg-white transition-colors" aria-label="Open menu">
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0 flex items-center gap-4">
              {title === "Admin Dashboard" ? (
                <div className="hidden sm:flex items-center gap-2.5 rounded-xl bg-white border border-slate-200/90 px-3.5 py-2 w-80 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="text-[12.5px] text-slate-400 flex-1 truncate">
                    Search anything… (e.g. student, subject)
                  </span>
                  <span className="text-[10.5px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">⌘K</span>
                </div>
              ) : (
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-[18px] text-night-900 leading-tight truncate">{title}</h2>
                  {sub && <p className="hidden sm:block text-[11.5px] font-medium text-slate-500 truncate">{sub}</p>}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              {user.role === "TEACHER" && location.pathname !== "/teacher/attendance" && (
                <button
                  onClick={() => navigate("/teacher/attendance")}
                  className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-brand-600 text-white px-3 py-1.5 text-[12px] font-bold shadow-[0_4px_12px_-3px_rgba(37,99,235,0.5)] hover:bg-brand-700 transition-all cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" /> Quick Mark
                </button>
              )}
              {(user.role === "ADMIN" || user.role === "TEACHER") && <AlertBell user={user} />}
              <span className="hidden md:inline-flex items-center gap-2 text-[12px] font-semibold text-slate-600 bg-white border border-slate-200/90 rounded-xl px-3.5 py-2 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {today}
              </span>
              {actions}
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 sm:px-7 py-5 max-w-[1320px] w-full mx-auto">{children}</main>
        <footer className="px-4 sm:px-7 py-4 text-[11.5px] font-semibold text-slate-400 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 max-w-[1320px] w-full mx-auto">
          <span>Attendify · Smart Attendance. Better Tracking.</span>
          <span className="text-slate-400/90">75% Attendance Policy Enforced</span>
        </footer>
      </div>
    </div>
  );
}

export function FullScreenLoader() {
  return (
    <div className="min-h-screen grid place-items-center bg-paper hero-mesh">
      <div className="flex flex-col items-center gap-4 anim-fade-in">
        <Logo />
        <span className="w-44 h-1.5 rounded-full bg-slate-200 overflow-hidden">
          <span className="block h-full w-1/2 rounded-full bg-brand-600 animate-[shimmer_1.2s_linear_infinite]" style={{ backgroundSize: "200% 100%" }} />
        </span>
        <p className="text-[12px] font-bold text-slate-400 uppercase tracking-widest">Loading Attendify…</p>
      </div>
    </div>
  );
}

export { Layers, ClipboardCheck };
