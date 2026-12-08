import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import { Logo } from "../components/ui";
import type { PrivacyPolicyMetadata } from "../lib/types";

type PolicyKind =
  | "privacy"
  | "processing"
  | "retention"
  | "camera"
  | "terms";

function PolicyShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f6f9ff] text-[#0f172a]">
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-8 h-[68px] flex items-center justify-between">
          <Link to="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-4 text-[13px] font-bold">
            <Link to="/privacy-center" className="text-blue-600 hover:underline">
              Privacy Center
            </Link>
            <Link to="/" className="inline-flex items-center gap-1.5 text-slate-600 hover:text-night-900">
              <ArrowLeft className="w-4 h-4" /> Home
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-8 py-10 space-y-6">
        <div className="rounded-2xl bg-white border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
          <div className="border-b border-slate-100 pb-5">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-wider text-blue-600">
              <ShieldCheck className="w-4 h-4" /> DPDP Transparency Notice
            </span>
            <h1 className="font-display font-extrabold text-[1.85rem] sm:text-[2.2rem] text-night-900 mt-1">
              {title}
            </h1>
            <p className="text-[14px] text-slate-500 mt-1">{subtitle}</p>
          </div>
          <div className="space-y-5 text-[14px] leading-relaxed text-slate-700">{children}</div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-[12.5px] font-semibold text-slate-500">
          <Link to="/privacy-policy" className="hover:text-blue-600">Privacy Policy</Link>
          <Link to="/data-processing-policy" className="hover:text-blue-600">Data Processing</Link>
          <Link to="/data-retention-policy" className="hover:text-blue-600">Data Retention</Link>
          <Link to="/ai-camera-privacy" className="hover:text-blue-600">AI Camera Privacy</Link>
          <Link to="/terms-and-conditions" className="hover:text-blue-600">Terms &amp; Conditions</Link>
        </div>
      </main>
    </div>
  );
}

export function PolicyPage({ kind }: { kind: PolicyKind }) {
  const [meta, setMeta] = useState<PrivacyPolicyMetadata | null>(null);

  useEffect(() => {
    api.privacy.getPolicy().then(setMeta).catch(() => setMeta(null));
  }, []);

  const fiduciary = meta?.dataFiduciaryName ?? "[Institution / Data Fiduciary Name]";
  const address = meta?.dataFiduciaryAddress ?? "[Institution Registered Address]";
  const officer = meta?.grievanceOfficerName ?? "[Grievance Officer Name]";
  const officerEmail = meta?.grievanceOfficerEmail ?? "[grievance@institution.edu]";

  if (kind === "privacy") {
    return (
      <PolicyShell
        title="Privacy Policy"
        subtitle={`Notice Version ${meta?.noticeVersion ?? "2025.1"} · Prepared for review under India's DPDP Act, 2023 & Rules, 2025`}
      >
        <section>
          <h2 className="font-display font-bold text-[16px] text-night-900">1. Data Fiduciary Identity &amp; Contact</h2>
          <p>
            <strong>Data Fiduciary:</strong> {fiduciary} ({address}). This placeholder must be configured by the participating institution before production deployment.
          </p>
        </section>
        <section>
          <h2 className="font-display font-bold text-[16px] text-night-900">2. Categories of Personal Data Collected</h2>
          <p>
            Attendify processes student and faculty names, institutional identifiers (enrollment/employee codes), email addresses, phone numbers, class/timetable enrollments, attendance logs, optional parent/guardian contact details, and optional client-side facial descriptors when explicitly enrolled.
          </p>
        </section>
        <section>
          <h2 className="font-display font-bold text-[16px] text-night-900">3. Purposes &amp; Lawful Grounds</h2>
          <p>
            Core academic attendance is maintained for institutional and educational obligations. Optional AI camera recognition and automated parent SMS/Voice Call alerts rely on explicit, revocable consent.
          </p>
        </section>
        <section>
          <h2 className="font-display font-bold text-[16px] text-night-900">4. Individual Rights &amp; Consent Withdrawal</h2>
          <p>
            Authenticated users can view, export (JSON/CSV), request correction, request erasure (subject to institutional retention checks), withdraw optional consents, and submit grievances inside the{" "}
            <Link to="/privacy-center" className="text-blue-600 font-bold underline">Privacy Center</Link>.
          </p>
        </section>
        <section>
          <h2 className="font-display font-bold text-[16px] text-night-900">5. Grievance Redressal</h2>
          <p>
            Contact the Grievance Officer: <strong>{officer}</strong> ({officerEmail}). Unresolved complaints may be escalated per applicable DPDP Board of India procedures once in force.
          </p>
        </section>
      </PolicyShell>
    );
  }

  if (kind === "processing") {
    return (
      <PolicyShell
        title="Data Processing Policy"
        subtitle="Sub-processors, role responsibilities, and institutional Data Processing Agreement (DPA) overview"
      >
        <p>
          Depending on deployment, the participating college acts as the <strong>Data Fiduciary</strong> and the Attendify platform operator acts as a <strong>Data Processor</strong> under a signed institutional DPA.
        </p>
        <ul className="list-disc pl-5 space-y-2">
          {(meta?.processors ?? [
            { name: "Vercel", role: "Frontend Hosting & CDN", data: "Web assets, request metadata" },
            { name: "Neon / Render PostgreSQL", role: "Database & Backend Hosting", data: "Academic & privacy records" },
            { name: "Twilio (Optional)", role: "SMS & Voice Call Gateway", data: "Parent phone & alert text when enabled" },
            { name: "Client-Side Face-API", role: "In-Browser Descriptor Extraction", data: "No raw video frames sent to external AI APIs" },
          ]).map((p) => (
            <li key={p.name}>
              <strong>{p.name}</strong> ({p.role}): {p.data}
            </li>
          ))}
        </ul>
      </PolicyShell>
    );
  }

  if (kind === "retention") {
    return (
      <PolicyShell
        title="Data Retention & Deletion Policy"
        subtitle="Configurable retention schedules, legal holds, and anonymization rules"
      >
        <p>
          Attendify does not hardcode arbitrary deletion of mandatory academic records. Retention periods are configured per institution in the Admin Privacy Center:
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>Attendance Records:</strong> Retained per institutional/university statutory rules; blocked from automatic deletion during erasure checks.</li>
          <li><strong>AI Camera Detection Logs &amp; Parent Alert Logs:</strong> Configurable retention window with scheduled cleanup or anonymization.</li>
          <li><strong>Biometric Face Descriptors:</strong> Removed immediately upon withdrawal of <code>AI_CAMERA_ATTENDANCE</code> consent or approved erasure request.</li>
          <li><strong>Consent &amp; Audit Records:</strong> Retained to demonstrate compliance with consent, withdrawal, and grievance obligations.</li>
        </ul>
      </PolicyShell>
    );
  }

  if (kind === "camera") {
    return (
      <PolicyShell
        title="AI Camera Privacy & Notice"
        subtitle="Transparency for classroom webcam facial descriptor matching"
      >
        <p>
          Attendify&apos;s Smart AI Camera runs <strong>client-side</strong> in the authorized teacher/admin browser using <code>@vladmandic/face-api</code>. Raw video streams and raw camera photos are not uploaded to external third-party AI APIs.
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li><strong>What is stored:</strong> Only a 128-dimensional numerical face descriptor (when enrolled) and timestamped detection logs (<code>studentId</code>, <code>slotIndex</code>, <code>confidence</code>).</li>
          <li><strong>Voluntary &amp; Revocable:</strong> Students can withdraw AI Camera consent in the Privacy Center, which deletes their face descriptor and falls back to standard teacher attendance marking.</li>
          <li><strong>Challenge Mechanism:</strong> Any student who believes an AI camera absence alert is inaccurate can submit an <em>AI Camera Attendance Dispute</em> in the Privacy Center.</li>
        </ul>
      </PolicyShell>
    );
  }

  return (
    <PolicyShell
      title="Terms & Conditions"
      subtitle="Platform usage terms for institutions, faculty, and students"
    >
      <p>
        Access to Attendify is restricted to authorized students, faculty, and administrators provisioned by {fiduciary}. Users must keep their credentials confidential and must not attempt unauthorized access, scraping, or impersonation.
      </p>
      <p>
        Note: Technical controls in Attendify support DPDP Act 2023 and DPDP Rules 2025 readiness, but final legal compliance requires institutional configuration of Data Fiduciary details, DPAs, and review by a qualified Indian privacy lawyer.
      </p>
    </PolicyShell>
  );
}

export default PolicyPage;
