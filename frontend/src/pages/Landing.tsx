import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, ArrowRight, BarChart3, Bell, BellRing, CalendarDays,
  CheckCircle2, ClipboardCheck, GraduationCap, Layers, Lock, ShieldCheck,
  Sparkles, Users,
  type LucideIcon,
} from "lucide-react";
import { Badge, Button, Logo, cn } from "../components/ui";
import { useAuth, homeFor } from "../lib/auth";
import { fmtDate, todayISO } from "../lib/types";

/* ---------- interactive live attendance register widget ---------- */
const DEMO_ROWS = [
  { name: "Aarav Kumar", roll: "CSE23001" },
  { name: "Diya Patel", roll: "CSE23002" },
  { name: "Rohan Mehta", roll: "CSE23003" },
  { name: "Sneha Reddy", roll: "CSE23004" },
  { name: "Arjun Singh", roll: "CSE23005" },
];

function LiveRegister() {
  const [statuses, setStatuses] = useState<boolean[]>([true, true, false, true, true]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => {
      setStatuses((prev) => {
        const i = Math.floor(Math.random() * prev.length);
        const next = [...prev];
        next[i] = !next[i];
        return next;
      });
    }, 2100);
    return () => clearInterval(t);
  }, [paused]);

  const toggle = (i: number) => {
    setPaused(true);
    setStatuses((prev) => prev.map((v, idx) => (idx === i ? !v : v)));
  };

  const present = statuses.filter(Boolean).length;
  const pctVal = Math.round((present / statuses.length) * 100);
  const r = 30;
  const c = 2 * Math.PI * r;

  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-3xl bg-gradient-to-tr from-brand-600/20 via-brand-400/10 to-ok-500/15 blur-2xl" aria-hidden />
      <div className="relative bg-white rounded-2xl border border-slate-200/90 shadow-[0_28px_72px_-20px_rgba(15,20,46,0.34)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-night-900 night-grid">
          <div>
            <p className="text-[13px] font-bold text-white">AIML-E · Data Structures</p>
            <p className="text-[11px] font-semibold text-slate-400">{fmtDate(todayISO())} · Period 3</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setPaused(true); setStatuses(DEMO_ROWS.map(() => true)); }}
              className="text-[10.5px] font-bold px-2 py-1 rounded-md bg-white/10 text-slate-200 hover:bg-white/20 transition-colors cursor-pointer"
            >
              All P
            </button>
            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-widest text-ok-200">
              <span className="w-1.5 h-1.5 rounded-full bg-ok-400 live-dot" /> {paused ? "Interactive" : "Live"}
            </span>
          </div>
        </div>
        <div className="p-5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Click a student to toggle
            </span>
            <span className="text-[11px] font-bold text-brand-600 tnum">
              {present}/{DEMO_ROWS.length} Present
            </span>
          </div>
          <ul className="space-y-2">
            {DEMO_ROWS.map((s, i) => (
              <li key={s.roll}>
                <button
                  type="button"
                  onClick={() => toggle(i)}
                  className={cn(
                    "w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all duration-200 cursor-pointer text-left",
                    statuses[i]
                      ? "border-ok-200/80 bg-ok-50/55 hover:bg-ok-50"
                      : "border-bad-200/80 bg-bad-50/55 hover:bg-bad-50",
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={cn("w-2 h-2 rounded-full shrink-0 transition-colors", statuses[i] ? "bg-ok-500" : "bg-bad-500")} />
                    <span className="text-[13px] font-bold text-slate-800 truncate">{s.name}</span>
                    <span className="font-mono text-[10.5px] text-slate-400 hidden sm:inline">{s.roll}</span>
                  </span>
                  <span
                    className={cn(
                      "text-[10.5px] font-bold tracking-wide px-2.5 py-0.5 rounded-md transition-colors",
                      statuses[i] ? "bg-ok-100 text-ok-700" : "bg-bad-100 text-bad-700",
                    )}
                  >
                    {statuses[i] ? "PRESENT" : "ABSENT"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center gap-4 rounded-xl bg-slate-50/90 border border-slate-200/70 px-4 py-3">
            <svg width="72" height="72" className="-rotate-90 shrink-0">
              <circle cx="36" cy="36" r={r} fill="none" stroke="#e8ecf5" strokeWidth="8" />
              <circle
                cx="36"
                cy="36"
                r={r}
                fill="none"
                stroke={pctVal >= 75 ? "var(--color-ok-500)" : "var(--color-bad-500)"}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c - (c * pctVal) / 100}
                style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.16,1,0.3,1), stroke 0.3s ease" }}
              />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-bold text-night-900 tnum">
                {pctVal}% <span className="text-[12px] font-sans font-semibold text-slate-400">session rate</span>
              </p>
              <p className="text-[12px] font-semibold text-slate-500 tnum">
                {present} of {DEMO_ROWS.length} marked · duplicate-proof
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- portal showcase ---------- */
type PortalKey = "ADMIN" | "TEACHER" | "STUDENT";
const PORTALS: Record<PortalKey, {
  label: string;
  badge: string;
  title: string;
  desc: string;
  highlights: string[];
  metrics: { label: string; value: string; tone: string }[];
}> = {
  ADMIN: {
    label: "Admin Console",
    badge: "Full Institution Control",
    title: "Manage students, faculty, classes & compliance from one command center.",
    desc: "Provision accounts with unique enrollment and employee codes, monitor institution-wide attendance trends, publish campus notices, and export audit-ready CSV reports.",
    highlights: [
      "Manage students, teachers, subjects & class sections",
      "Real-time low-attendance (< 75%) radar & bell alerts",
      "Campus-wide & class-targeted notice broadcasts",
    ],
    metrics: [
      { label: "Enrolled Students", value: "480+", tone: "text-brand-600" },
      { label: "Active Classes", value: "12", tone: "text-night-900" },
      { label: "Threshold Guard", value: "75%", tone: "text-ok-600" },
    ],
  },
  TEACHER: {
    label: "Faculty Portal",
    badge: "Fast Classroom Marking",
    title: "Mark an entire lecture session in seconds — never worry about duplicates.",
    desc: "Pick your class, subject, and date to load the roster automatically. Bulk-mark all present, search students, re-open saved sessions for edits, and check your weekly timetable.",
    highlights: [
      "One-tap Present/Absent with bulk actions & roster search",
      "Automatic duplicate-session guard with safe editing",
      "Subject-scoped reports, CSV export & notice composer",
    ],
    metrics: [
      { label: "Session Save", value: "< 10s", tone: "text-brand-600" },
      { label: "Duplicates", value: "0", tone: "text-ok-600" },
      { label: "Subject Scope", value: "100%", tone: "text-night-900" },
    ],
  },
  STUDENT: {
    label: "Student Portal",
    badge: "Complete Transparency",
    title: "Know your exact attendance percentage and recovery plan at all times.",
    desc: "Track live subject-wise progress against the 75% rule, check how many classes you need to recover (or can safely buffer), view your weekly timetable, and read direct notices.",
    highlights: [
      "Live overall ring & per-subject progress vs 75% line",
      "Exact class recovery or safe-buffer calculator",
      "Filterable personal history, timetable & campus notices",
    ],
    metrics: [
      { label: "Min Policy", value: "75%", tone: "text-ok-600" },
      { label: "Update Delay", value: "Live", tone: "text-brand-600" },
      { label: "Subject View", value: "Theory + Lab", tone: "text-night-900" },
    ],
  },
};

/* ---------- features ---------- */
interface Feature {
  icon: LucideIcon;
  title: string;
  desc: string;
  span: string;
  extra?: "toggles" | "bars" | "alert" | "roles" | "rolls" | "timetable" | "notices";
}

const FEATURES: Feature[] = [
  { icon: ClipboardCheck, title: "Digital Attendance", span: "md:col-span-3", extra: "toggles", desc: "Teachers mark a full class in seconds — one-tap present/absent, bulk actions, duplicate-proof saving and instant re-opening of any session." },
  { icon: BarChart3, title: "Attendance Reports", span: "md:col-span-3", extra: "bars", desc: "Daily, monthly, subject-wise and student-wise reports with automatic percentages and one-click CSV export for office records." },
  { icon: Users, title: "Student Management", span: "md:col-span-2", extra: "rolls", desc: "Enrollment numbers, branches, semesters and sections — unique, validated records instead of messy registers." },
  { icon: BellRing, title: "Low Attendance Alerts", span: "md:col-span-2", extra: "alert", desc: "Anyone below the 75% threshold is flagged automatically, with the exact number of classes needed to recover." },
  { icon: ShieldCheck, title: "Role-Based Access", span: "md:col-span-2", extra: "roles", desc: "Admins manage the system, teachers mark their subjects, students see only their own record." },
  { icon: CalendarDays, title: "Class Time Table & Directory", span: "md:col-span-3", extra: "timetable", desc: "Interactive 9-period weekly matrix highlighting today's schedule, split lab groups (G1/G2), and searchable faculty directory." },
  { icon: Bell, title: "Targeted Notice Board", span: "md:col-span-3", extra: "notices", desc: "Publish campus-wide broadcasts, class notices, or direct student advisories with urgent priority flagging." },
];

function FeatureExtra({ kind }: { kind: Feature["extra"] }) {
  if (kind === "toggles")
    return (
      <div className="flex gap-1.5 mt-4">
        {["P", "P", "A", "P"].map((x, i) => (
          <span key={i} className={cn("w-8 h-8 grid place-items-center rounded-lg text-[11px] font-bold", x === "P" ? "bg-ok-100 text-ok-700" : "bg-bad-100 text-bad-700")}>{x}</span>
        ))}
        <span className="ml-1.5 self-center text-[11.5px] font-bold text-slate-400">75% saved ✓</span>
      </div>
    );
  if (kind === "bars")
    return (
      <div className="flex items-end gap-1.5 h-10 mt-4">
        {[82, 68, 91, 75, 88, 79].map((h, i) => (
          <span key={i} className="w-5 rounded-t-md anim-bar" style={{ height: `${h}%`, background: h < 75 ? "var(--color-warn-500)" : "var(--color-brand-500)", animationDelay: `${i * 80}ms` }} />
        ))}
      </div>
    );
  if (kind === "alert")
    return (
      <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-bad-50 border border-bad-100 px-2.5 py-1.5">
        <AlertTriangle className="w-3.5 h-3.5 text-bad-500" />
        <span className="text-[11.5px] font-bold text-bad-700 tnum">Java · 68% · needs 4 classes</span>
      </div>
    );
  if (kind === "roles")
    return (
      <div className="flex flex-wrap gap-1.5 mt-4">
        {[["Admin", "bg-night-900 text-white"], ["Teacher", "bg-brand-100 text-brand-700"], ["Student", "bg-ok-100 text-ok-700"]].map(([label, cls]) => (
          <span key={label} className={cn("px-2.5 py-1 rounded-md text-[11px] font-bold", cls)}>{label}</span>
        ))}
      </div>
    );
  if (kind === "rolls")
    return (
      <div className="mt-4 flex flex-wrap gap-1.5 font-mono text-[11px] font-semibold text-slate-500">
        {["CSE23001", "CSE23002", "ECE23001"].map((r) => (
          <span key={r} className="px-2 py-1 rounded-md bg-slate-100 border border-slate-200">{r}</span>
        ))}
      </div>
    );
  if (kind === "timetable")
    return (
      <div className="mt-4 flex flex-wrap gap-1.5">
        <span className="px-2.5 py-1 rounded-md bg-brand-50 border border-brand-200 text-brand-700 text-[11px] font-bold">Theory · ALL</span>
        <span className="px-2.5 py-1 rounded-md bg-warn-50 border border-warn-200 text-warn-700 text-[11px] font-bold">Lab · G1 / G2</span>
        <span className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-bold">Print PDF</span>
      </div>
    );
  if (kind === "notices")
    return (
      <div className="mt-4 flex flex-wrap gap-1.5">
        <span className="px-2.5 py-1 rounded-md bg-bad-50 border border-bad-200 text-bad-700 text-[11px] font-bold">URGENT</span>
        <span className="px-2.5 py-1 rounded-md bg-ok-50 border border-ok-200 text-ok-700 text-[11px] font-bold">Direct to Student</span>
      </div>
    );
  return null;
}

export default function Landing() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [portal, setPortal] = useState<PortalKey>("TEACHER");
  const year = useMemo(() => new Date().getFullYear(), []);

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const activePortal = PORTALS[portal];

  return (
    <div className="min-h-screen bg-paper text-slate-800">
      {/* navbar */}
      <header className="sticky top-0 z-40 bg-paper/85 backdrop-blur-md border-b border-slate-200/75">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="cursor-pointer" aria-label="Attendify home">
            <Logo />
          </button>
          <nav className="hidden sm:flex items-center gap-1">
            {[
              ["Home", () => window.scrollTo({ top: 0, behavior: "smooth" })],
              ["Portals", () => scrollTo("portals")],
              ["Features", () => scrollTo("features")],
              ["Workflow", () => scrollTo("workflow")],
            ].map(([label, fn]) => (
              <button
                key={label as string}
                onClick={fn as () => void}
                className="px-3.5 py-2 rounded-xl text-[13.5px] font-bold text-slate-600 hover:text-brand-700 hover:bg-brand-50/80 transition-colors cursor-pointer"
              >
                {label as string}
              </button>
            ))}
          </nav>
          <Button onClick={() => navigate(user ? homeFor(user.role) : "/login")}>
            {user ? "Open Dashboard" : "Login"} <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden hero-mesh">
        <div className="absolute inset-0 dot-grid opacity-55 [mask-image:radial-gradient(75%_65%_at_50%_35%,black,transparent)]" aria-hidden />
        <div className="relative max-w-6xl mx-auto px-5 pt-14 pb-20 lg:pt-20 lg:pb-24 grid lg:grid-cols-[1.06fr_0.94fr] gap-12 lg:gap-10 items-center">
          <div>
            <Badge tone="brand" className="anim-fade-up mb-5 px-3 py-1">
              <Sparkles className="w-3.5 h-3.5 text-brand-600" /> College Attendance Management System
            </Badge>
            <h1 className="anim-fade-up font-display font-extrabold text-night-900 leading-[1.03] text-[2.65rem] sm:text-[3.35rem] lg:text-[3.8rem] tracking-tight" style={{ animationDelay: "60ms" }}>
              Smart Attendance.
              <br />
              <span className="relative inline-block">
                Better Tracking.
                <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 300 12" fill="none" aria-hidden>
                  <path d="M3 9c60-6 180-6 294-3" stroke="var(--color-brand-400)" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="anim-fade-up mt-6 text-[16px] leading-relaxed text-slate-600 max-w-xl font-medium" style={{ animationDelay: "120ms" }}>
              Attendify unifies attendance marking, 75% compliance alerts, class timetables, and targeted notices into one crisp workspace for administrators, teachers, and students.
            </p>
            <div className="anim-fade-up mt-8 flex flex-wrap gap-3" style={{ animationDelay: "180ms" }}>
              <Button size="lg" onClick={() => navigate(user ? homeFor(user.role) : "/login")}>
                {user ? "Go to Dashboard" : "Sign In to Portal"} <ArrowRight className="w-4 h-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => scrollTo("features")}>
                Explore Features
              </Button>
            </div>
            <div className="anim-fade-up mt-8 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-[12.5px] font-bold text-slate-500" style={{ animationDelay: "240ms" }}>
              {["3 role portals", "Auto percentages", "75% threshold alerts", "CSV & PDF exports"].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-ok-500" /> {t}
                </span>
              ))}
            </div>
          </div>
          <div className="anim-fade-up" style={{ animationDelay: "180ms" }}>
            <LiveRegister />
          </div>
        </div>
      </section>

      {/* role portals showcase */}
      <section id="portals" className="max-w-6xl mx-auto px-5 py-14 lg:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
          <div>
            <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600 mb-2">Role-Tailored Workspaces</p>
            <h2 className="font-display font-bold text-[1.9rem] lg:text-[2.2rem] text-night-900 tracking-tight leading-tight">
              Built for every member of campus
            </h2>
          </div>
          <div className="inline-flex p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-xs self-start">
            {(["ADMIN", "TEACHER", "STUDENT"] as PortalKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPortal(key)}
                className={cn(
                  "px-4 py-2 rounded-xl text-[13px] font-bold transition-all cursor-pointer",
                  portal === key
                    ? "bg-night-900 text-white shadow-sm"
                    : "text-slate-600 hover:text-night-900",
                )}
              >
                {PORTALS[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-[0_14px_44px_-20px_rgba(15,20,46,0.16)] p-6 sm:p-8 lg:p-10 grid lg:grid-cols-[1.15fr_0.85fr] gap-8 items-center">
          <div>
            <Badge tone="brand" className="mb-3">{activePortal.badge}</Badge>
            <h3 className="font-display font-bold text-[1.45rem] sm:text-[1.7rem] text-night-900 leading-snug">
              {activePortal.title}
            </h3>
            <p className="mt-3 text-[14.5px] text-slate-600 font-medium leading-relaxed">
              {activePortal.desc}
            </p>
            <ul className="mt-5 space-y-2.5">
              {activePortal.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2.5 text-[13.5px] font-semibold text-slate-700">
                  <CheckCircle2 className="w-4.5 h-4.5 text-ok-500 shrink-0 mt-0.5" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {activePortal.metrics.map((m) => (
              <div key={m.label} className="rounded-2xl bg-paper border border-slate-200/80 p-4 text-center">
                <p className={cn("font-display font-extrabold text-[1.45rem] sm:text-[1.7rem] tnum leading-none", m.tone)}>
                  {m.value}
                </p>
                <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{m.label}</p>
              </div>
            ))}
            <div className="col-span-3 rounded-2xl bg-night-900 night-grid p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-brand-600 text-white shrink-0">
                  <GraduationCap className="w-4.5 h-4.5" />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-white">{activePortal.label}</p>
                  <p className="text-[11px] font-semibold text-slate-400">JWT secured · instant sync</p>
                </div>
              </div>
              <Button size="sm" onClick={() => navigate("/login")}>Open</Button>
            </div>
          </div>
        </div>
      </section>

      {/* features bento */}
      <section id="features" className="max-w-6xl mx-auto px-5 py-14 lg:py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600 mb-2">Everything the paper register never did</p>
          <h2 className="font-display font-bold text-[1.9rem] lg:text-[2.2rem] text-night-900 tracking-tight leading-tight">
            One system for the whole attendance lifecycle
          </h2>
        </div>
        <div className="grid md:grid-cols-6 gap-4">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className={cn(
                "anim-fade-up group bg-white rounded-2xl border border-slate-200/90 p-6 hover:border-brand-300 hover:shadow-[0_16px_38px_-14px_rgba(67,84,228,0.28)] hover:-translate-y-1 transition-all duration-200",
                f.span,
              )}
              style={{ animationDelay: `${i * 55}ms` }}
            >
              <span className="inline-grid place-items-center w-11 h-11 rounded-xl bg-brand-50 text-brand-600 group-hover:bg-brand-600 group-hover:text-white transition-colors duration-200">
                <f.icon className="w-5.5 h-5.5" />
              </span>
              <h3 className="mt-4 font-display font-bold text-[16.5px] text-night-900">{f.title}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-500 font-medium">{f.desc}</p>
              <FeatureExtra kind={f.extra} />
            </div>
          ))}
        </div>
      </section>

      {/* workflow strip */}
      <section id="workflow" className="max-w-6xl mx-auto px-5 py-12 lg:py-16">
        <div className="rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-brand-600 mb-1.5">How it works</p>
              <h2 className="font-display font-bold text-[1.7rem] text-night-900 tracking-tight">From setup to insights in 3 steps</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-slate-500">
              <Lock className="w-3.5 h-3.5 text-brand-600" /> BCrypt & JWT protected
            </span>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { step: "01", icon: Layers, title: "Organize Classes & Subjects", desc: "Admins set up branches, sections, faculty, student enrollments, and weekly timetables." },
              { step: "02", icon: ClipboardCheck, title: "Mark Sessions Effortlessly", desc: "Teachers pick a class, subject, and date — duplicate sessions are automatically prevented." },
              { step: "03", icon: BarChart3, title: "Monitor 75% & Export CSV", desc: "Dashboards update instantly, at-risk students are flagged, and reports export in one click." },
            ].map((item) => (
              <div key={item.step} className="rounded-2xl bg-paper/75 border border-slate-200/80 p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-mono text-[12px] font-bold text-brand-700 bg-brand-50 border border-brand-200/70 px-2.5 py-0.5 rounded-md">
                    STEP {item.step}
                  </span>
                  <item.icon className="w-5 h-5 text-slate-400" />
                </div>
                <h3 className="font-display font-bold text-[15.5px] text-night-900">{item.title}</h3>
                <p className="mt-1.5 text-[13px] font-medium text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-6xl mx-auto px-5 py-12 lg:py-16">
        <div className="relative overflow-hidden rounded-3xl night-banner px-7 py-11 lg:px-12 lg:py-14 flex flex-col lg:flex-row lg:items-center gap-6 justify-between shadow-[0_24px_60px_-20px_rgba(15,20,46,0.45)]">
          <div className="relative">
            <Badge tone="brand" className="mb-3 bg-brand-600/25 border-brand-400/30 text-brand-200">
              Ready to get started
            </Badge>
            <h2 className="font-display font-bold text-white text-[1.7rem] lg:text-[2.1rem] tracking-tight">
              Ready to retire the paper register?
            </h2>
            <p className="mt-2 text-[14.5px] font-medium text-slate-300 max-w-xl">
              Sign in as an administrator, teacher, or student to explore live attendance tracking, schedules, notices, and CSV reporting.
            </p>
          </div>
          <div className="relative flex gap-3 shrink-0">
            <Button size="lg" onClick={() => navigate(user ? homeFor(user.role) : "/login")}>
              {user ? "Open Dashboard" : "Go to Login"} <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-5 py-10 grid sm:grid-cols-3 gap-8">
          <div>
            <Logo />
            <p className="mt-3 text-[13px] font-medium text-slate-500 leading-relaxed">
              Attendify – College Attendance Management System.<br />Smart Attendance. Better Tracking.
            </p>
          </div>
          <div>
            <p className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-3">Explore</p>
            <div className="flex flex-col items-start gap-2">
              {[
                ["Portals", () => scrollTo("portals")],
                ["Features", () => scrollTo("features")],
                ["Workflow", () => scrollTo("workflow")],
                ["Login", () => navigate("/login")],
              ].map(([label, fn]) => (
                <button key={label as string} onClick={fn as () => void} className="text-[13.5px] font-bold text-slate-600 hover:text-brand-700 transition-colors cursor-pointer">
                  {label as string}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-slate-400 mb-3">Project</p>
            <p className="text-[13px] font-semibold text-slate-700">College Attendance Platform · {year}</p>
            <p className="text-[13px] font-semibold text-slate-600 mt-1">Author — Vipin Prajapati</p>
            <p className="text-[12px] font-medium text-slate-400 mt-2">React · TypeScript · Spring Boot · PostgreSQL</p>
          </div>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-[12px] font-semibold text-slate-400">
          © {year} Attendify · College Attendance Management System
        </div>
      </footer>
    </div>
  );
}
