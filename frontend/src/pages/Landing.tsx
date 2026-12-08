import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, BarChart3, Bell, BellRing, Building2, CalendarDays,
  Camera, CheckCircle2, Clock, GraduationCap, Heart, Layers, Lock,
  LogIn, Play, Rocket, ShieldCheck, Sparkles, TrendingUp, Users, Zap,
} from "lucide-react";
import { Button, Logo, cn } from "../components/ui";
import { useAuth, homeFor } from "../lib/auth";

function HeroDashboardMockup() {
  return (
    <div className="relative lg:pl-4">
      {/* Soft blue glow behind card */}
      <div
        className="pointer-events-none absolute -inset-6 rounded-[36px] bg-gradient-to-tr from-blue-500/20 via-indigo-400/10 to-sky-300/25 blur-3xl"
        aria-hidden
      />

      {/* Tilted floating dashboard frame */}
      <div className="relative rounded-[22px] bg-white/95 border border-slate-200/90 shadow-[0_32px_70px_-20px_rgba(37,99,235,0.22)] overflow-hidden lg:rotate-[0.75deg] transition-transform duration-500 hover:rotate-0">
        {/* Window top bar */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
          </div>
          <div className="hidden sm:flex items-center gap-2 rounded-lg bg-white border border-slate-200/80 px-3 py-1 text-[10.5px] text-slate-400 w-48">
            <span>Search…</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="relative p-1 text-slate-400">
              <Bell className="w-3.5 h-3.5" />
              <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-bad-500" />
            </span>
            <span className="grid place-items-center w-6 h-6 rounded-full bg-blue-600 text-white text-[9px] font-bold">
              VP
            </span>
          </div>
        </div>

        <div className="grid grid-cols-12 min-h-[340px]">
          {/* Mini sidebar */}
          <div className="hidden sm:flex col-span-3 flex-col bg-[#f8faff] border-r border-slate-100 p-3 space-y-1.5">
            <div className="pb-2 mb-1 border-b border-slate-100">
              <Logo compact />
            </div>
            {[
              { label: "Dashboard", active: true },
              { label: "Students", active: false },
              { label: "Teachers", active: false },
              { label: "Subjects", active: false },
              { label: "Classes", active: false },
              { label: "Time Table", active: false },
              { label: "Reports", active: false },
              { label: "Notices", active: false },
            ].map((item) => (
              <div
                key={item.label}
                className={cn(
                  "px-2.5 py-1.5 rounded-lg text-[10.5px] font-semibold",
                  item.active
                    ? "bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white shadow-xs"
                    : "text-slate-500",
                )}
              >
                {item.label}
              </div>
            ))}
          </div>

          {/* Mini main content */}
          <div className="col-span-12 sm:col-span-9 p-4 bg-[#f9fbff] space-y-3.5">
            <div>
              <p className="font-display font-bold text-[14px] text-night-900">
                Welcome back, Admin 👋
              </p>
              <p className="text-[10.5px] text-slate-400">
                Here&apos;s your institution&apos;s attendance at a glance.
              </p>
            </div>

            {/* 3 mini KPIs */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-white border border-slate-200/70 p-2.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="grid place-items-center w-7 h-7 rounded-lg bg-blue-50 text-blue-600">
                    <Users className="w-3.5 h-3.5" />
                  </span>
                  <div>
                    <p className="text-[9.5px] text-slate-400 font-semibold">Total Students</p>
                    <p className="font-display font-bold text-[14px] text-night-900 leading-tight">1,240</p>
                  </div>
                </div>
                <p className="mt-1 text-[9px] font-bold text-ok-600">↑ 2.8%</p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200/70 p-2.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="grid place-items-center w-7 h-7 rounded-lg bg-purple-50 text-purple-600">
                    <GraduationCap className="w-3.5 h-3.5" />
                  </span>
                  <div>
                    <p className="text-[9.5px] text-slate-400 font-semibold">Faculty</p>
                    <p className="font-display font-bold text-[14px] text-night-900 leading-tight">86</p>
                  </div>
                </div>
                <p className="mt-1 text-[9px] font-semibold text-slate-400">Active Teachers</p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200/70 p-2.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="grid place-items-center w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600">
                    <CalendarDays className="w-3.5 h-3.5" />
                  </span>
                  <div>
                    <p className="text-[9.5px] text-slate-400 font-semibold">Today&apos;s Rate</p>
                    <p className="font-display font-bold text-[14px] text-night-900 leading-tight">92.4%</p>
                  </div>
                </div>
                <p className="mt-1 text-[9px] font-bold text-ok-600">↑ 2.1%</p>
              </div>
            </div>

            {/* Mini charts row */}
            <div className="grid grid-cols-12 gap-2.5">
              <div className="col-span-7 rounded-xl bg-white border border-slate-200/70 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-night-900">Attendance Trend</span>
                  <span className="text-[9px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                    Last 7 Days
                  </span>
                </div>
                <svg viewBox="0 0 220 90" className="w-full h-24">
                  <defs>
                    <linearGradient id="heroTrend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1="0" y1="30" x2="220" y2="30" stroke="#e2e8f0" strokeDasharray="3 3" />
                  <line x1="0" y1="60" x2="220" y2="60" stroke="#e2e8f0" strokeDasharray="3 3" />
                  <path
                    d="M8,62 L44,50 L80,52 L116,38 L152,26 L188,28 L212,32 L212,86 L8,86 Z"
                    fill="url(#heroTrend)"
                  />
                  <polyline
                    points="8,62 44,50 80,52 116,38 152,26 188,28 212,32"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {[
                    [8, 62],
                    [44, 50],
                    [80, 52],
                    [116, 38],
                    [152, 26],
                    [188, 28],
                    [212, 32],
                  ].map(([cx, cy], idx) => (
                    <circle key={idx} cx={cx} cy={cy} r="2.8" fill="#ffffff" stroke="#2563eb" strokeWidth="2" />
                  ))}
                </svg>
              </div>

              <div className="col-span-5 rounded-xl bg-white border border-slate-200/70 p-3 flex flex-col items-center justify-center">
                <div className="relative w-20 h-20 grid place-items-center">
                  <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90">
                    <circle cx="40" cy="40" r="30" fill="none" stroke="#fed7aa" strokeWidth="9" />
                    <circle
                      cx="40"
                      cy="40"
                      r="30"
                      fill="none"
                      stroke="#3b82f6"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={188.4}
                      strokeDashoffset={188.4 * 0.08}
                    />
                  </svg>
                  <div className="absolute text-center">
                    <p className="font-display font-bold text-[13px] text-night-900 leading-none">92.4%</p>
                    <p className="text-[8.5px] text-slate-400 font-semibold mt-0.5">Present</p>
                  </div>
                </div>
                <div className="w-full mt-2 space-y-1 text-[9.5px]">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-600 font-semibold">
                      <span className="w-2 h-2 rounded-full bg-blue-500" /> Present
                    </span>
                    <span className="font-bold text-night-900">1,140</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-slate-600 font-semibold">
                      <span className="w-2 h-2 rounded-full bg-amber-400" /> Absent
                    </span>
                    <span className="font-bold text-night-900">92</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating toast badge */}
      <div className="hidden sm:flex items-center gap-3 rounded-2xl bg-white border border-slate-200/90 px-4 py-3 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.18)] absolute -bottom-5 left-4 z-10">
        <span className="grid place-items-center w-9 h-9 rounded-full bg-emerald-500 text-white shrink-0">
          <CheckCircle2 className="w-5 h-5" />
        </span>
        <div>
          <p className="text-[12.5px] font-bold text-night-900 leading-tight">Attendance Updated!</p>
          <p className="text-[11px] font-semibold text-slate-500">92% attendance today</p>
        </div>
        <TrendingUp className="w-4 h-4 text-emerald-500 ml-1" />
      </div>
    </div>
  );
}

const FEATURES = [
  {
    icon: Camera,
    title: "AI Camera Alerts",
    desc: "Detect attendance in real-time with AI-powered camera monitoring.",
    tone: "bg-blue-50 text-blue-600",
  },
  {
    icon: BarChart3,
    title: "Detailed Analytics",
    desc: "Get insightful reports and attendance trends across every class.",
    tone: "bg-purple-50 text-purple-600",
  },
  {
    icon: BellRing,
    title: "Smart Notifications",
    desc: "Keep students and parents informed with instant SMS, calls & notices.",
    tone: "bg-emerald-50 text-emerald-600",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Reliable",
    desc: "Your data, our priority with role-based JWT access & security.",
    tone: "bg-amber-50 text-amber-600",
  },
];

const STATS = [
  { icon: GraduationCap, value: "1,000+", label: "Students Managed" },
  { icon: Building2, value: "50+", label: "Institutions Trust Us" },
  { icon: TrendingUp, value: "99.9%", label: "Uptime Guarantee" },
  { icon: Heart, value: "100%", label: "Student Satisfaction" },
];

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeNav, setActiveNav] = useState("Home");

  const go = () => navigate(user ? homeFor(user.role) : "/login");

  const scrollTo = (id: string, label: string) => {
    setActiveNav(label);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-night-900 relative overflow-x-clip">
      {/* Ambient soft blue background */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.16),_transparent_55%),radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.12),_transparent_50%)]"
        aria-hidden
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-[#f6f9ff]/85 backdrop-blur-md border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-[72px] flex items-center justify-between gap-4">
          <button type="button" onClick={() => scrollTo("home", "Home")} className="cursor-pointer">
            <Logo />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-[14px] font-semibold text-slate-600">
            {[
              { label: "Home", id: "home" },
              { label: "Features", id: "features" },
              { label: "Portals", id: "portals" },
              { label: "Stats", id: "stats" },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => scrollTo(item.id, item.label)}
                className={cn(
                  "relative py-1 transition-colors cursor-pointer hover:text-blue-600",
                  activeNav === item.label && "text-night-900 font-bold",
                )}
              >
                {item.label}
                {activeNav === item.label && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-blue-600" />
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              icon={LogIn}
              onClick={go}
              className="rounded-xl bg-white border-slate-200 text-night-900 hover:bg-slate-50 px-4"
            >
              {user ? "Dashboard" : "Login"}
            </Button>
            <Button
              size="sm"
              onClick={go}
              className="rounded-xl bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.6)] hover:brightness-105 px-4"
            >
              Get Started <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="relative max-w-7xl mx-auto px-4 sm:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          <div className="lg:col-span-5 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-blue-100 px-3.5 py-1.5 text-[12px] font-bold text-blue-700 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              Smart College Attendance Management
            </span>

            <h1 className="font-display font-extrabold text-[2.5rem] sm:text-[3.25rem] leading-[1.08] tracking-tight text-[#0f172a]">
              Attendify
              <br />
              <span className="text-[#2563eb]">Smart Attendance.</span>
              <br />
              Better Tracking.
            </h1>

            <p className="text-[15.5px] leading-relaxed text-slate-600 max-w-lg">
              A modern and intelligent attendance system for colleges, with real-time tracking, AI-powered alerts, parent notifications, and powerful analytics.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                onClick={go}
                className="rounded-xl bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white px-6 py-3 text-[14px] font-bold shadow-[0_12px_28px_-8px_rgba(37,99,235,0.65)] hover:brightness-105"
              >
                <Rocket className="w-4 h-4" />
                {user ? "Open Dashboard" : "Get Started Free"}
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate("/login")}
                className="rounded-xl bg-white border-slate-200/90 text-night-900 px-5 py-3 text-[14px] font-bold hover:bg-slate-50 shadow-2xs"
              >
                <Play className="w-4 h-4 text-night-900 fill-night-900" />
                Watch Demo
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-[12.5px] font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" /> Secure &amp; Reliable
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-blue-600" /> Real-Time Updates
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-blue-600" /> AI-Powered Alerts
              </span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <HeroDashboardMockup />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="relative max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="text-center max-w-2xl mx-auto space-y-2.5 mb-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-blue-100 px-3 py-1 text-[11.5px] font-bold text-blue-700 shadow-2xs">
            <Sparkles className="w-3 h-3 text-blue-600" /> Powerful Features
          </span>
          <h2 className="font-display font-extrabold text-[1.9rem] sm:text-[2.25rem] text-[#0f172a] tracking-tight">
            Everything You Need
          </h2>
          <p className="text-[14.5px] text-slate-500 font-medium">
            A complete solution for smart attendance management in your institution.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-2xl bg-white/95 border border-slate-200/80 p-5 shadow-[0_8px_30px_-14px_rgba(15,23,42,0.08)] hover:shadow-[0_16px_38px_-14px_rgba(37,99,235,0.18)] hover:-translate-y-0.5 transition-all"
            >
              <div className="flex items-start gap-3.5">
                <span className={cn("grid place-items-center w-11 h-11 rounded-xl shrink-0", f.tone)}>
                  <f.icon className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display font-bold text-[15px] text-night-900">{f.title}</h3>
                  <p className="mt-1 text-[12.5px] text-slate-500 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Stats Strip */}
      <section id="stats" className="relative max-w-7xl mx-auto px-4 sm:px-8 pb-14">
        <div className="rounded-2xl bg-white/90 border border-slate-200/80 px-6 py-7 shadow-[0_10px_32px_-16px_rgba(15,23,42,0.08)] grid grid-cols-2 lg:grid-cols-4 gap-6">
          {STATS.map((s) => (
            <div key={s.label} className="flex items-center gap-3.5 justify-center sm:justify-start">
              <span className="grid place-items-center w-11 h-11 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                <s.icon className="w-5 h-5" />
              </span>
              <div>
                <p className="font-display font-extrabold text-[1.45rem] text-[#0f172a] leading-none tnum">
                  {s.value}
                </p>
                <p className="text-[12px] font-semibold text-slate-500 mt-1">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Role Portals Strip */}
      <section id="portals" className="relative max-w-7xl mx-auto px-4 sm:px-8 pb-16">
        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              icon: Layers,
              role: "Admin Console",
              desc: "Manage students, teachers, classes, CSV timetables, AI camera alerts & analytics.",
            },
            {
              icon: Clock,
              role: "Faculty Portal",
              desc: "Mark attendance, run live AI webcam recognition, and broadcast targeted notices.",
            },
            {
              icon: Lock,
              role: "Student Portal",
              desc: "Track 75% attendance eligibility, daily timetable, history, and instant notices.",
            },
          ].map((p) => (
            <div
              key={p.role}
              className="rounded-2xl bg-white border border-slate-200/80 p-5 flex items-start gap-3.5"
            >
              <span className="grid place-items-center w-10 h-10 rounded-xl bg-blue-50 text-blue-600 shrink-0">
                <p.icon className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-display font-bold text-[15px] text-night-900">{p.role}</h3>
                <p className="text-[12.5px] text-slate-500 mt-1">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-[12.5px] font-semibold text-slate-500">
          <Logo />
          <span>© {new Date().getFullYear()} Attendify · Smart Attendance. Better Tracking.</span>
        </div>
      </footer>
    </div>
  );
}
