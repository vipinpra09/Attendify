import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, BarChart3, Bell, Building2, CalendarDays, Camera, Check,
  CheckCircle2, Copy, GraduationCap, Layers, LogIn, Mail, Play, Rocket,
  ShieldCheck, Sparkles, Star, TrendingUp, Trophy, UserCheck, Users, Zap,
} from "lucide-react";
import { Button, Logo, cn } from "../components/ui";
import { useAuth, homeFor } from "../lib/auth";

const CONTACT_EMAIL = "vipinpra7348.work@gmail.com";

const HERO_FEATURES = [
  {
    icon: Camera,
    title: "AI Camera Monitoring",
    desc: "Detect & prevent proxy attendance",
    tone: "bg-blue-50 text-blue-600",
  },
  {
    icon: BarChart3,
    title: "Detailed Analytics",
    desc: "Track your progress easily",
    tone: "bg-indigo-50 text-indigo-600",
  },
  {
    icon: Zap,
    title: "Instant Notifications",
    desc: "Never miss important updates",
    tone: "bg-sky-50 text-sky-600",
  },
  {
    icon: ShieldCheck,
    title: "Secure & Reliable",
    desc: "Your data, our priority",
    tone: "bg-blue-50 text-blue-700",
  },
];

const STEPS = [
  {
    num: "1. Log In",
    desc: "Access your account securely",
    icon: UserCheck,
  },
  {
    num: "2. Check Attendance",
    desc: "View your attendance and reports",
    icon: CalendarDays,
  },
  {
    num: "3. Stay On Track",
    desc: "Meet the 75% policy with ease",
    icon: Trophy,
  },
];

type PortalKey = "ADMIN" | "TEACHER" | "STUDENT";

const PORTALS: Record<
  PortalKey,
  {
    label: string;
    badge: string;
    title: string;
    desc: string;
    points: string[];
    metrics: { label: string; value: string }[];
  }
> = {
  ADMIN: {
    label: "Admin Console",
    badge: "Institution Command Center",
    title: "Full visibility across every class, timetable & AI camera feed.",
    desc: "Manage students, faculty, parent contacts, CSV timetables, and automated SMS/Voice alerts from one unified workspace.",
    points: [
      "Import & export class timetables via CSV in seconds",
      "Real-time AI camera detection & parent absence alerts",
      "75% low-attendance radar with CSV compliance exports",
    ],
    metrics: [
      { label: "Active Classes", value: "12+" },
      { label: "AI Face Match", value: "99.2%" },
      { label: "Alert Channels", value: "SMS · Call" },
    ],
  },
  TEACHER: {
    label: "Faculty Portal",
    badge: "Smart Classroom Workflow",
    title: "Mark attendance in seconds or let AI Camera handle it.",
    desc: "Run live webcam recognition during your scheduled lecture slot, review attendance history, and broadcast class notices.",
    points: [
      "Duplicate-proof session marking with instant summaries",
      "One-click face enrollment from webcam or student photo",
      "Targeted notices for individual students or whole sections",
    ],
    metrics: [
      { label: "Session Speed", value: "< 15s" },
      { label: "Auto Notices", value: "Enabled" },
      { label: "Reports", value: "CSV / PDF" },
    ],
  },
  STUDENT: {
    label: "Student Portal",
    badge: "75% Eligibility Tracker",
    title: "Know where you stand in every subject at a glance.",
    desc: "Check your subject-wise attendance percentage, daily lecture timetable, and official campus notices anytime.",
    points: [
      "Live 75% threshold indicator & classes-needed calculator",
      "Full weekly timetable with faculty & lab group details",
      "Instant alerts when an absence notice is issued",
    ],
    metrics: [
      { label: "Policy Target", value: "75%" },
      { label: "Timetable Sync", value: "Live" },
      { label: "History Access", value: "24/7" },
    ],
  },
};

function StudentPhoneMockup() {
  return (
    <div className="relative mx-auto w-[250px] sm:w-[270px] -rotate-2 hover:rotate-0 transition-transform duration-500">
      <div className="rounded-[34px] bg-[#0f172a] p-2.5 shadow-[0_30px_70px_-18px_rgba(15,23,42,0.45)] ring-1 ring-slate-800">
        <div className="rounded-[26px] bg-white overflow-hidden">
          <div className="bg-[#1d4ed8] px-4 pt-2.5 pb-4 text-white">
            <div className="flex items-center justify-between text-[10px] font-bold opacity-85 mb-2">
              <span>9:41</span>
              <span>5G · 100%</span>
            </div>
            <Logo dark compact />
          </div>

          <div className="p-4 space-y-3 bg-[#f8fbff]">
            <div>
              <p className="font-display font-bold text-[13.5px] text-night-900">Hello, Student! 👋</p>
              <p className="text-[10.5px] text-slate-400 font-medium">Here&apos;s your attendance summary</p>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 flex flex-col items-center shadow-2xs">
              <div className="relative w-24 h-24 grid place-items-center">
                <svg viewBox="0 0 96 96" className="w-24 h-24 -rotate-90">
                  <circle cx="48" cy="48" r="36" fill="none" stroke="#e2e8f0" strokeWidth="10" />
                  <circle
                    cx="48"
                    cy="48"
                    r="36"
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={226.1}
                    strokeDashoffset={226.1 * 0.08}
                  />
                </svg>
                <div className="absolute text-center">
                  <p className="font-display font-extrabold text-[17px] text-night-900 leading-none">92%</p>
                  <p className="text-[9.5px] text-slate-400 font-semibold mt-0.5">Present</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-white border border-slate-200/80 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                  <CalendarDays className="w-3.5 h-3.5 text-blue-600" />
                  Total Classes
                </div>
                <p className="font-display font-extrabold text-[16px] text-night-900 mt-1">24</p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200/80 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  Attended
                </div>
                <p className="font-display font-extrabold text-[16px] text-night-900 mt-1">22</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeNav, setActiveNav] = useState("Home");
  const [portal, setPortal] = useState<PortalKey>("ADMIN");
  const [copied, setCopied] = useState(false);

  const go = () => navigate(user ? homeFor(user.role) : "/login");

  const scrollTo = (id: string, label: string) => {
    setActiveNav(label);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${CONTACT_EMAIL}`;
    }
  };

  const currentPortal = PORTALS[portal];

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-[#0f172a] relative overflow-x-clip">
      {/* Ambient soft blue glow */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[580px] bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.16),_transparent_55%),radial-gradient(ellipse_at_top_left,_rgba(99,102,241,0.10),_transparent_50%)]"
        aria-hidden
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 bg-[#f6f9ff]/88 backdrop-blur-md border-b border-slate-200/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-[72px] flex items-center justify-between gap-4">
          <button type="button" onClick={() => scrollTo("home", "Home")} className="cursor-pointer">
            <Logo />
          </button>

          <nav className="hidden md:flex items-center gap-7 text-[14px] font-semibold text-slate-600">
            {[
              { label: "Home", id: "home" },
              { label: "Features", id: "features" },
              { label: "How It Works", id: "how-it-works" },
              { label: "Portals", id: "portals" },
              { label: "Contact", id: "contact" },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => scrollTo(item.id, item.label)}
                className={cn(
                  "relative py-1 transition-colors cursor-pointer hover:text-blue-600",
                  activeNav === item.label && "text-[#0f172a] font-bold",
                )}
              >
                {item.label}
                {activeNav === item.label && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#2563eb]" />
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
              className="rounded-xl bg-white border-slate-200 text-[#0f172a] hover:bg-slate-50 px-4"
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
      <section id="home" className="relative max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-12 lg:pt-12 lg:pb-14">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-blue-100 px-3.5 py-1.5 text-[12px] font-bold text-blue-700 shadow-2xs">
              <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              Smart College Attendance Management
            </span>

            <h1 className="font-display font-extrabold text-[2.6rem] sm:text-[3.35rem] leading-[1.06] tracking-tight text-[#0f172a]">
              Attend Smart.
              <br />
              <span className="text-[#2563eb]">Stay Ahead.</span>
            </h1>

            <p className="text-[15.5px] leading-relaxed text-slate-600 max-w-md">
              Attendify helps you track your attendance, get AI camera alerts, notify parents automatically, and stay updated — all in one place.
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
                className="rounded-xl bg-white border-slate-200/90 text-[#0f172a] px-5 py-3 text-[14px] font-bold hover:bg-slate-50 shadow-2xs"
              >
                <Play className="w-4 h-4 text-[#0f172a] fill-[#0f172a]" />
                Watch Demo
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <div className="flex -space-x-2">
                {["VK", "AS", "PS", "RG"].map((av, idx) => (
                  <span
                    key={av}
                    className={cn(
                      "grid place-items-center w-8 h-8 rounded-full border-2 border-white text-[10.5px] font-bold text-white shadow-xs",
                      idx === 0
                        ? "bg-blue-600"
                        : idx === 1
                          ? "bg-indigo-600"
                          : idx === 2
                            ? "bg-emerald-600"
                            : "bg-slate-700",
                    )}
                  >
                    {av}
                  </span>
                ))}
              </div>
              <p className="text-[12.5px] font-semibold text-slate-600">
                Trusted by <strong className="text-[#0f172a]">1,000+ Students</strong>
              </p>
              <span className="text-slate-300">|</span>
              <div className="flex items-center gap-1 text-[12.5px] font-bold text-[#0f172a]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                ))}
                <span className="ml-1 text-slate-600">4.8/5</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative">
            <div className="relative rounded-[28px] overflow-hidden shadow-[0_28px_70px_-22px_rgba(37,99,235,0.28)] border border-white/80 bg-[#e9f1ff]">
              <img
                src="/hero-student.jpg"
                alt="Attendify Smart College Attendance Student"
                className="w-full h-[340px] sm:h-[420px] object-cover object-center"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#f6f9ff]/35 via-transparent to-transparent"
                aria-hidden
              />

              <div className="hidden sm:flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 px-4 py-3 shadow-[0_16px_36px_-10px_rgba(15,23,42,0.18)] absolute top-14 left-5">
                <span className="grid place-items-center w-9 h-9 rounded-xl bg-blue-50 text-blue-600">
                  <CalendarDays className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-display font-extrabold text-[17px] text-[#0f172a] leading-none">92%</p>
                  <p className="text-[11px] font-semibold text-slate-500 mt-0.5">Overall Attendance</p>
                </div>
                <TrendingUp className="w-4 h-4 text-emerald-500 ml-1" />
              </div>

              <div className="hidden sm:flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 px-4 py-2.5 shadow-[0_16px_36px_-10px_rgba(15,23,42,0.18)] absolute bottom-12 left-8">
                <span className="grid place-items-center w-8 h-8 rounded-full bg-emerald-500 text-white">
                  <CheckCircle2 className="w-4.5 h-4.5" />
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-[#0f172a] leading-tight">All Good!</p>
                  <p className="text-[11px] font-semibold text-slate-500">Keep it up!</p>
                </div>
              </div>

              <div className="hidden md:flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 px-4 py-2.5 shadow-[0_16px_36px_-10px_rgba(15,23,42,0.18)] absolute top-12 right-5">
                <span className="relative grid place-items-center w-8 h-8 rounded-xl bg-blue-50 text-blue-600">
                  <Bell className="w-4.5 h-4.5" />
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-bold grid place-items-center">
                    1
                  </span>
                </span>
                <div>
                  <p className="text-[12.5px] font-bold text-[#0f172a] leading-tight">Attendance Updated!</p>
                  <p className="text-[11px] font-semibold text-slate-500">You are 92% present.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Feature Horizontal Bar */}
      <section id="features" className="relative max-w-7xl mx-auto px-4 sm:px-8 pb-12">
        <div className="rounded-2xl bg-white/95 border border-slate-200/80 px-6 py-5 shadow-[0_12px_36px_-16px_rgba(15,23,42,0.08)] grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {HERO_FEATURES.map((f) => (
            <div key={f.title} className="flex items-center gap-3.5">
              <span className={cn("grid place-items-center w-11 h-11 rounded-xl shrink-0", f.tone)}>
                <f.icon className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-display font-bold text-[14px] text-[#0f172a]">{f.title}</h3>
                <p className="text-[12px] text-slate-500 font-medium mt-0.5">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works Section with Phone Mockup */}
      <section id="how-it-works" className="relative max-w-7xl mx-auto px-4 sm:px-8 py-10">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-4 flex justify-center">
            <StudentPhoneMockup />
          </div>

          <div className="lg:col-span-8 text-center lg:text-left space-y-8">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-blue-100 px-3.5 py-1 text-[11.5px] font-bold text-blue-700 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" /> How It Works
              </span>
              <h2 className="font-display font-extrabold text-[2rem] sm:text-[2.5rem] text-[#0f172a] tracking-tight">
                Simple. Smart. <span className="text-[#2563eb]">Effective.</span>
              </h2>
              <p className="text-[14.5px] text-slate-500 font-medium">
                Get complete control over your attendance in just a few clicks.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-5">
              {STEPS.map((st, idx) => (
                <div
                  key={st.num}
                  className="relative rounded-2xl bg-white/95 border border-slate-200/80 p-5 text-center shadow-[0_10px_28px_-14px_rgba(15,23,42,0.08)]"
                >
                  <span className="mx-auto grid place-items-center w-12 h-12 rounded-2xl bg-blue-50 text-[#2563eb] mb-3">
                    <st.icon className="w-6 h-6" />
                  </span>
                  <h3 className="font-display font-bold text-[15px] text-[#0f172a]">{st.num}</h3>
                  <p className="text-[12.5px] text-slate-500 mt-1">{st.desc}</p>
                  {idx < STEPS.length - 1 && (
                    <ArrowRight className="hidden sm:block w-4 h-4 text-slate-300 absolute -right-3.5 top-1/2 -translate-y-1/2 z-10" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Role Portals Showcase */}
      <section id="portals" className="relative max-w-7xl mx-auto px-4 sm:px-8 py-12">
        <div className="rounded-3xl bg-white border border-slate-200/80 p-6 sm:p-10 shadow-[0_18px_48px_-20px_rgba(15,23,42,0.10)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-blue-600">
                <Layers className="w-3.5 h-3.5" /> Built For Every Campus Role
              </span>
              <h2 className="font-display font-extrabold text-[1.65rem] sm:text-[2rem] text-[#0f172a] mt-1">
                One Platform, Three Tailored Portals
              </h2>
            </div>

            <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/90 border border-slate-200/80 w-fit">
              {(["ADMIN", "TEACHER", "STUDENT"] as PortalKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPortal(key)}
                  className={cn(
                    "px-4 py-2 rounded-lg text-[12.5px] font-bold transition-all cursor-pointer",
                    portal === key
                      ? "bg-[#2563eb] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0f172a]",
                  )}
                >
                  {PORTALS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-center pt-7">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 text-blue-700 px-3 py-1 text-[11.5px] font-bold">
                {currentPortal.badge}
              </span>
              <h3 className="font-display font-extrabold text-[1.45rem] sm:text-[1.75rem] text-[#0f172a] leading-snug">
                {currentPortal.title}
              </h3>
              <p className="text-[14.5px] text-slate-600 leading-relaxed">{currentPortal.desc}</p>
              <ul className="space-y-2.5 pt-1">
                {currentPortal.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-[13.5px] font-semibold text-slate-700">
                    <CheckCircle2 className="w-4.5 h-4.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {currentPortal.metrics.map((m) => (
                  <div key={m.label} className="rounded-2xl bg-[#f8fbff] border border-blue-100/80 p-4 text-center">
                    <p className="font-display font-extrabold text-[1.25rem] text-[#2563eb]">{m.value}</p>
                    <p className="text-[11px] font-semibold text-slate-500 mt-1">{m.label}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-gradient-to-r from-[#132240] to-[#1e3a8a] p-5 text-white flex items-center justify-between gap-4">
                <div>
                  <p className="font-display font-bold text-[15px]">Try {currentPortal.label} Live</p>
                  <p className="text-[12px] text-blue-200 mt-0.5">Instant demo access with pre-seeded data</p>
                </div>
                <Button
                  size="sm"
                  onClick={go}
                  className="rounded-xl bg-white text-[#1d4ed8] hover:bg-blue-50 font-bold shrink-0"
                >
                  Launch <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact & CTA Section */}
      <section id="contact" className="relative max-w-7xl mx-auto px-4 sm:px-8 pb-16">
        <div className="rounded-3xl bg-gradient-to-r from-[#132240] via-[#172c56] to-[#1d4ed8] p-7 sm:p-10 text-white shadow-[0_24px_60px_-20px_rgba(19,34,64,0.55)] grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/15 px-3 py-1 text-[11.5px] font-bold text-blue-100">
              <Building2 className="w-3.5 h-3.5" /> Contact &amp; Institution Onboarding
            </span>
            <h2 className="font-display font-extrabold text-[1.75rem] sm:text-[2.25rem] leading-tight">
              Have Questions or Want Attendify for Your Campus?
            </h2>
            <p className="text-[14.5px] text-blue-100/90 max-w-xl">
              Reach out directly for custom college deployments, AI camera setup, or Twilio SMS/Voice parent alert integration.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                onClick={go}
                className="rounded-xl bg-white text-[#1d4ed8] hover:bg-blue-50 font-bold px-5 py-2.5"
              >
                <Users className="w-4 h-4" />
                {user ? "Open Dashboard" : "Get Started Free"}
                <ArrowRight className="w-4 h-4" />
              </Button>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="inline-flex items-center gap-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-4 py-2.5 text-[13.5px] font-bold text-white transition-colors"
              >
                <Mail className="w-4 h-4" />
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 space-y-3">
              <div className="flex items-center gap-3">
                <span className="grid place-items-center w-10 h-10 rounded-xl bg-blue-500/30 text-white border border-white/15">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-[11.5px] font-bold uppercase tracking-wider text-blue-200">Direct Contact Email</p>
                  <p className="font-display font-bold text-[15px] text-white break-all">{CONTACT_EMAIL}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void copyEmail()}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-white text-[#0f172a] hover:bg-blue-50 py-2 px-3 text-[12.5px] font-bold transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Email Copied!" : "Copy Email"}
                </button>
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=Attendify%20Campus%20Inquiry`}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] hover:bg-[#3b82f6] text-white py-2 px-3 text-[12.5px] font-bold transition-colors"
                >
                  <Mail className="w-4 h-4" /> Send Email
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="footer" className="border-t border-slate-200/80 bg-white/85">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-[12.5px] font-semibold text-slate-500">
          <Logo />
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/privacy-policy" className="hover:text-blue-600">Privacy Policy</Link>
            <Link to="/ai-camera-privacy" className="hover:text-blue-600">AI Camera Privacy</Link>
            <Link to="/data-retention-policy" className="hover:text-blue-600">Retention</Link>
            <Link to="/terms-and-conditions" className="hover:text-blue-600">Terms</Link>
          </div>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-blue-600 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" /> {CONTACT_EMAIL}
          </a>
          <span>Smarter Attendance for a Better Tomorrow · © {new Date().getFullYear()} Attendify</span>
        </div>
      </footer>
    </div>
  );
}
