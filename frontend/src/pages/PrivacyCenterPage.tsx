import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle, CheckCircle2, Database, Download, FileText, Lock,
  MessageSquare, RefreshCw, ShieldAlert, ShieldCheck, Trash2, UserCheck,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Layout } from "../components/layout";
import {
  Badge, Button, Card, Confirm, EmptyState, Input, PageHead, Select, Spinner, useToast, cn,
} from "../components/ui";
import {
  downloadCSV,
  type MyPrivacyData,
  type PrivacyAuditLogItem,
  type PrivacyPolicyMetadata,
  type RetentionPolicyItem,
  type SecurityIncidentItem,
} from "../lib/types";

type TabKey = "dashboard" | "mydata" | "consents" | "rights" | "admin";

export function PrivacyCenterPage() {
  const { token, user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === "ADMIN";

  const [tab, setTab] = useState<TabKey>("dashboard");
  const [policy, setPolicy] = useState<PrivacyPolicyMetadata | null>(null);
  const [myData, setMyData] = useState<MyPrivacyData | null>(null);
  const [retention, setRetention] = useState<RetentionPolicyItem[]>([]);
  const [incidents, setIncidents] = useState<SecurityIncidentItem[]>([]);
  const [audits, setAudits] = useState<PrivacyAuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Forms
  const [corrName, setCorrName] = useState("");
  const [corrPhone, setCorrPhone] = useState("");
  const [corrParentPhone, setCorrParentPhone] = useState("");
  const [erasureOpen, setErasureOpen] = useState(false);
  const [erasureReason, setErasureReason] = useState("");
  const [compCategory, setCompCategory] = useState("AI_CAMERA_DISPUTE");
  const [compSubject, setCompSubject] = useState("");
  const [compDesc, setCompDesc] = useState("");

  // Admin incident form
  const [incTitle, setIncTitle] = useState("");
  const [incSeverity, setIncSeverity] = useState("MEDIUM");
  const [incCategories, setIncCategories] = useState("STUDENT_PROFILE, ATTENDANCE");
  const [incCount, setIncCount] = useState("0");
  const [incActions, setIncActions] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pol, mine] = await Promise.all([
        api.privacy.getPolicy(),
        api.privacy.getMyData(token),
      ]);
      setPolicy(pol);
      setMyData(mine);
      setCorrName(mine.name || "");
      setCorrPhone(String(mine.profile?.phone ?? ""));
      setCorrParentPhone(String(mine.profile?.parentPhone ?? ""));

      if (isAdmin) {
        const [ret, inc, aud] = await Promise.all([
          api.privacy.getRetention(token),
          api.privacy.getIncidents(token),
          api.privacy.getAuditLogs(token),
        ]);
        setRetention(ret);
        setIncidents(inc);
        setAudits(aud);
      }
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to load Privacy Center.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleExport = async (format: "JSON" | "CSV") => {
    try {
      const res = await api.privacy.exportData(token, format);
      if (format === "JSON") {
        const blob = new Blob([JSON.stringify(res, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `attendify-personal-data-${myData?.userId ?? "export"}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const rows: (string | number)[][] = [
          ["Name", myData?.name ?? ""],
          ["Email", myData?.email ?? ""],
          ["Role", myData?.role ?? ""],
          ["Institution", myData?.institutionId ?? ""],
          ["Total Classes", String(myData?.attendanceSummary?.totalClasses ?? 0)],
          ["Present", String(myData?.attendanceSummary?.present ?? 0)],
          ["Camera Detections", myData?.cameraDetectionCount ?? 0],
        ];
        downloadCSV("attendify-personal-data.csv", ["Field", "Value"], rows);
      }
      toast.push("success", `Personal data exported (${format}).`);
      void loadAll();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Export failed.");
    }
  };

  const toggleConsent = async (purposeCode: string, currentlyGranted: boolean) => {
    try {
      if (currentlyGranted) {
        await api.privacy.withdrawConsent(token, purposeCode);
        toast.push("info", `Consent withdrawn for ${purposeCode}.`);
      } else {
        await api.privacy.grantConsent(token, purposeCode, policy?.noticeVersion);
        toast.push("success", `Consent granted for ${purposeCode}.`);
      }
      await loadAll();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to update consent.");
    }
  };

  const submitCorrection = async () => {
    try {
      await api.privacy.createRequest(token, "CORRECTION", {
        name: corrName,
        phone: corrPhone,
        parentPhone: corrParentPhone,
      });
      toast.push("success", "Data correction request submitted.");
      await loadAll();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to submit correction request.");
    }
  };

  const submitErasure = async () => {
    try {
      await api.privacy.createRequest(token, "ERASURE", {
        reason: erasureReason || "User-initiated DPDP erasure request",
      });
      setErasureOpen(false);
      setErasureReason("");
      toast.push("success", "Erasure request submitted with retention check.");
      await loadAll();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to submit erasure request.");
    }
  };

  const submitComplaint = async () => {
    if (!compSubject.trim() || !compDesc.trim()) {
      toast.push("error", "Please enter a subject and description.");
      return;
    }
    try {
      await api.privacy.createComplaint(token, {
        category: compCategory,
        subject: compSubject,
        description: compDesc,
      });
      setCompSubject("");
      setCompDesc("");
      toast.push("success", "Privacy grievance submitted.");
      await loadAll();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to submit grievance.");
    }
  };

  const createIncident = async () => {
    if (!incTitle.trim()) {
      toast.push("error", "Incident title is required.");
      return;
    }
    try {
      await api.privacy.createIncident(token, {
        title: incTitle,
        severity: incSeverity,
        affectedCategories: incCategories,
        affectedUserCount: Number(incCount) || 0,
        containmentActions: incActions,
      });
      setIncTitle("");
      setIncActions("");
      toast.push("success", "Security incident registered.");
      await loadAll();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to register incident.");
    }
  };

  return (
    <Layout
      title="DPDP Privacy Center"
      sub="Manage personal data, consent preferences, data rights requests, and grievance redressal"
    >
      <div className="space-y-6 pb-10">
        <PageHead
          title="Privacy & Data Protection Center"
          sub="Controls aligned with India's Digital Personal Data Protection Act, 2023 & DPDP Rules, 2025."
        >
          <Button variant="outline" icon={RefreshCw} onClick={() => void loadAll()}>
            Refresh
          </Button>
        </PageHead>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1 bg-white rounded-xl border border-slate-200/90 w-fit">
          {[
            { id: "dashboard" as const, label: "Privacy Dashboard", icon: ShieldCheck },
            { id: "mydata" as const, label: "My Personal Data", icon: Database },
            { id: "consents" as const, label: "Consents", icon: UserCheck },
            { id: "rights" as const, label: "Data Rights & Grievance", icon: MessageSquare },
            ...(isAdmin ? [{ id: "admin" as const, label: "Security & Retention", icon: ShieldAlert }] : []),
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "px-3.5 py-2 rounded-lg text-[12.5px] font-bold inline-flex items-center gap-2 transition-all cursor-pointer",
                  tab === item.id
                    ? "bg-[#2563eb] text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-night-900",
                )}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {loading && !myData ? (
          <Card className="py-20 flex flex-col items-center justify-center gap-3">
            <Spinner className="w-8 h-8 text-blue-600" />
            <p className="text-[13px] text-slate-500 font-semibold">Loading Privacy Center…</p>
          </Card>
        ) : (
          <>
            {/* TAB 1: DASHBOARD */}
            {tab === "dashboard" && (
              <div className="space-y-5">
                <Card className="p-5 bg-gradient-to-r from-[#eef4ff] to-white border-blue-100">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 max-w-2xl">
                      <Badge tone="brand">Notice Version {policy?.noticeVersion ?? "2025.1"}</Badge>
                      <h3 className="font-display font-bold text-[17px] text-night-900 mt-1">
                        Data Fiduciary: {policy?.dataFiduciaryName}
                      </h3>
                      <p className="text-[12.5px] text-slate-600 leading-relaxed">
                        {policy?.legalFrameworkNote}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 text-[12px] space-y-1 min-w-[240px]">
                      <p className="font-bold text-night-900">Grievance Officer</p>
                      <p className="text-slate-600">{policy?.grievanceOfficerName}</p>
                      <p className="font-mono text-blue-600">{policy?.grievanceOfficerEmail}</p>
                    </div>
                  </div>
                </Card>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card className="p-4">
                    <p className="text-[11.5px] font-bold text-slate-400 uppercase">Active Consents</p>
                    <p className="font-display font-extrabold text-[22px] text-night-900 mt-1">
                      {myData?.consents.filter((c) => c.status === "GRANTED").length ?? 0}
                    </p>
                    <p className="text-[11.5px] text-slate-500">Optional purposes granted</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-[11.5px] font-bold text-slate-400 uppercase">Privacy Requests</p>
                    <p className="font-display font-extrabold text-[22px] text-night-900 mt-1">
                      {myData?.requests.length ?? 0}
                    </p>
                    <p className="text-[11.5px] text-slate-500">Correction / Erasure / Access</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-[11.5px] font-bold text-slate-400 uppercase">Grievances</p>
                    <p className="font-display font-extrabold text-[22px] text-night-900 mt-1">
                      {myData?.complaints.length ?? 0}
                    </p>
                    <p className="text-[11.5px] text-slate-500">Submitted complaints</p>
                  </Card>
                  <Card className="p-4">
                    <p className="text-[11.5px] font-bold text-slate-400 uppercase">AI Camera Logs</p>
                    <p className="font-display font-extrabold text-[22px] text-night-900 mt-1">
                      {myData?.cameraDetectionCount ?? 0}
                    </p>
                    <p className="text-[11.5px] text-slate-500">Recorded detections</p>
                  </Card>
                </div>

                <Card className="p-5 space-y-3">
                  <h3 className="font-display font-bold text-[15.5px] text-night-900">
                    Transparency &amp; Policy Documents
                  </h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    {[
                      { to: "/privacy-policy", label: "Privacy Policy" },
                      { to: "/data-processing-policy", label: "Data Processing" },
                      { to: "/data-retention-policy", label: "Data Retention" },
                      { to: "/ai-camera-privacy", label: "AI Camera Privacy" },
                      { to: "/terms-and-conditions", label: "Terms & Conditions" },
                    ].map((l) => (
                      <Link
                        key={l.to}
                        to={l.to}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-[12.5px] font-bold text-night-900 hover:border-blue-400 hover:bg-blue-50/50 transition-colors"
                      >
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="truncate">{l.label}</span>
                      </Link>
                    ))}
                  </div>
                </Card>
              </div>
            )}

            {/* TAB 2: MY PERSONAL DATA */}
            {tab === "mydata" && myData && (
              <div className="space-y-5">
                <Card className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display font-bold text-[16px] text-night-900">
                      Export Your Personal Data
                    </h3>
                    <p className="text-[12.5px] text-slate-500">
                      Download a portable copy of your account, attendance summary, and consent history.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" icon={Download} onClick={() => void handleExport("CSV")}>
                      Download CSV
                    </Button>
                    <Button variant="primary" icon={Download} onClick={() => void handleExport("JSON")}>
                      Download JSON
                    </Button>
                  </div>
                </Card>

                <div className="grid lg:grid-cols-2 gap-5">
                  <Card className="p-5 space-y-3">
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">Account &amp; Profile</h3>
                    <dl className="grid grid-cols-2 gap-3 text-[12.5px]">
                      <div>
                        <dt className="text-slate-400 font-semibold">Full Name</dt>
                        <dd className="font-bold text-night-900">{myData.name}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400 font-semibold">Email</dt>
                        <dd className="font-bold text-night-900">{myData.email}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400 font-semibold">Role</dt>
                        <dd className="font-bold text-night-900">{myData.role}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-400 font-semibold">Institution ID</dt>
                        <dd className="font-mono text-night-900">{myData.institutionId}</dd>
                      </div>
                      {Object.entries(myData.profile).map(([k, v]) => (
                        <div key={k}>
                          <dt className="text-slate-400 font-semibold capitalize">{k}</dt>
                          <dd className="font-bold text-night-900">{String(v ?? "—")}</dd>
                        </div>
                      ))}
                    </dl>
                  </Card>

                  <Card className="p-5 space-y-3">
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">
                      Attendance &amp; Camera Summary
                    </h3>
                    <div className="grid grid-cols-2 gap-3 text-[12.5px]">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-slate-400 font-semibold">Total Classes</p>
                        <p className="font-display font-extrabold text-[18px] text-night-900">
                          {String(myData.attendanceSummary?.totalClasses ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-slate-400 font-semibold">Present</p>
                        <p className="font-display font-extrabold text-[18px] text-ok-600">
                          {String(myData.attendanceSummary?.present ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-slate-400 font-semibold">Attendance %</p>
                        <p className="font-display font-extrabold text-[18px] text-blue-600">
                          {myData.attendanceSummary?.percent != null ? `${myData.attendanceSummary.percent}%` : "—"}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-slate-400 font-semibold">AI Camera Detections</p>
                        <p className="font-display font-extrabold text-[18px] text-night-900">
                          {myData.cameraDetectionCount}
                        </p>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {/* TAB 3: CONSENTS */}
            {tab === "consents" && policy && (
              <div className="space-y-4">
                <Card className="p-4 bg-blue-50/60 border-blue-100 text-[12.5px] text-slate-700">
                  <strong>DPDP Consent Principle:</strong> Optional purposes are never preselected and are not required for core academic attendance. You may grant or withdraw consent for each purpose independently at any time.
                </Card>
                {policy.purposes.map((p) => {
                  const rec = myData?.consents.find((c) => c.purposeCode === p.purposeCode);
                  const granted = rec?.status === "GRANTED";
                  return (
                    <Card key={p.purposeCode} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-display font-bold text-[15px] text-night-900">{p.title}</h4>
                          <Badge tone={p.optional ? "brand" : "slate"}>{p.lawfulBasis}</Badge>
                          {p.optional && (
                            <Badge tone={granted ? "ok" : "warn"}>
                              {granted ? "GRANTED" : rec?.status === "WITHDRAWN" ? "WITHDRAWN" : "NOT GRANTED"}
                            </Badge>
                          )}
                        </div>
                        <p className="text-[12.5px] text-slate-600">{p.description}</p>
                        {rec?.updatedAt && (
                          <p className="text-[11px] text-slate-400">
                            Notice v{rec.noticeVersion} · Updated {new Date(rec.updatedAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                      {p.optional ? (
                        <Button
                          variant={granted ? "outline" : "primary"}
                          onClick={() => void toggleConsent(p.purposeCode, granted)}
                        >
                          {granted ? "Withdraw Consent" : "Grant Consent"}
                        </Button>
                      ) : (
                        <Badge tone="slate">
                          <Lock className="w-3 h-3 mr-1" /> Mandatory Academic Record
                        </Badge>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}

            {/* TAB 4: DATA RIGHTS & GRIEVANCE */}
            {tab === "rights" && (
              <div className="space-y-6">
                <div className="grid lg:grid-cols-3 gap-5">
                  {/* Correction */}
                  <Card className="p-5 space-y-3">
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">Request Data Correction</h3>
                    <Input value={corrName} onChange={(e) => setCorrName(e.target.value)} placeholder="Full Name" />
                    <Input value={corrPhone} onChange={(e) => setCorrPhone(e.target.value)} placeholder="Phone" />
                    <Input value={corrParentPhone} onChange={(e) => setCorrParentPhone(e.target.value)} placeholder="Parent Phone" />
                    <Button variant="primary" className="w-full" onClick={() => void submitCorrection()}>
                      Submit Correction Request
                    </Button>
                  </Card>

                  {/* Erasure */}
                  <Card className="p-5 space-y-3 flex flex-col justify-between">
                    <div className="space-y-2">
                      <h3 className="font-display font-bold text-[15.5px] text-night-900">Request Data Erasure</h3>
                      <p className="text-[12.5px] text-slate-500">
                        Optional biometric descriptors and alert logs can be erased. Mandatory academic attendance registers are subject to institutional retention checks.
                      </p>
                      <Input
                        value={erasureReason}
                        onChange={(e) => setErasureReason(e.target.value)}
                        placeholder="Optional reason for erasure…"
                      />
                    </div>
                    <Button variant="danger" icon={Trash2} className="w-full" onClick={() => setErasureOpen(true)}>
                      Request Erasure
                    </Button>
                  </Card>

                  {/* Grievance */}
                  <Card className="p-5 space-y-3">
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">Submit Grievance</h3>
                    <Select value={compCategory} onChange={(e) => setCompCategory(e.target.value)}>
                      <option value="AI_CAMERA_DISPUTE">AI Camera Attendance Dispute</option>
                      <option value="CONSENT_ISSUE">Consent / Withdrawal Issue</option>
                      <option value="DATA_ACCESS">Data Access / Correction Delay</option>
                      <option value="GENERAL">General Privacy Concern</option>
                    </Select>
                    <Input value={compSubject} onChange={(e) => setCompSubject(e.target.value)} placeholder="Subject" />
                    <Input value={compDesc} onChange={(e) => setCompDesc(e.target.value)} placeholder="Describe your concern…" />
                    <Button variant="primary" className="w-full" onClick={() => void submitComplaint()}>
                      Submit Grievance
                    </Button>
                  </Card>
                </div>

                {/* Requests History */}
                <Card className="overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100">
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">Privacy Requests History</h3>
                  </div>
                  {!myData?.requests.length ? (
                    <EmptyState icon={CheckCircle2} title="No requests yet" hint="Your correction and erasure requests will appear here." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="tbl">
                        <thead>
                          <tr>
                            <th>Type</th>
                            <th>Status</th>
                            <th>Retention / Resolution Note</th>
                            <th>Created</th>
                            {isAdmin && <th>Actions</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {myData.requests.map((r) => (
                            <tr key={r.id}>
                              <td className="font-bold text-night-900">{r.requestType}</td>
                              <td><Badge tone={r.status === "COMPLETED" ? "ok" : r.status === "REJECTED" ? "bad" : "brand"}>{r.status}</Badge></td>
                              <td className="text-[12px] text-slate-600 max-w-md">{r.resolutionNote || r.retentionCheckNote || "—"}</td>
                              <td className="text-[12px] text-slate-400">{new Date(r.createdAt).toLocaleDateString()}</td>
                              {isAdmin && (
                                <td className="space-x-2">
                                  {r.status === "SUBMITTED" && (
                                    <Button
                                      size="sm"
                                      onClick={() => void api.privacy.reviewRequest(token, r.id, "APPROVED", "Approved by Admin").then(() => loadAll())}
                                    >
                                      Approve
                                    </Button>
                                  )}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                {/* Complaints History */}
                <Card className="overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100">
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">Grievance Redressal History</h3>
                  </div>
                  {!myData?.complaints.length ? (
                    <EmptyState icon={MessageSquare} title="No grievances submitted" hint="Submitted privacy complaints and responses appear here." />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="tbl">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th>Subject</th>
                            <th>Status</th>
                            <th>Response</th>
                            {isAdmin && <th>Actions</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {myData.complaints.map((c) => (
                            <tr key={c.id}>
                              <td><Badge tone="slate">{c.category}</Badge></td>
                              <td className="font-bold text-night-900">{c.subject}</td>
                              <td><Badge tone={c.status === "RESOLVED" ? "ok" : "warn"}>{c.status}</Badge></td>
                              <td className="text-[12px] text-slate-600">{c.responseText || c.description}</td>
                              {isAdmin && (
                                <td>
                                  {c.status !== "RESOLVED" && (
                                    <Button
                                      size="sm"
                                      onClick={() => void api.privacy.respondComplaint(token, c.id, "RESOLVED", "Reviewed and resolved by Grievance Officer.").then(() => loadAll())}
                                    >
                                      Resolve
                                    </Button>
                                  )}
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </div>
            )}

            {/* TAB 5: ADMIN SECURITY, RETENTION & AUDIT */}
            {tab === "admin" && isAdmin && (
              <div className="space-y-6">
                {/* Breach / Security Incidents */}
                <Card className="p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-[16px] text-night-900">
                        Data Breach &amp; Security Incident Register
                      </h3>
                      <p className="text-[12px] text-slate-500">
                        Track security incidents, containment, and DPB / individual breach notifications.
                      </p>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-5 gap-2.5">
                    <Input value={incTitle} onChange={(e) => setIncTitle(e.target.value)} placeholder="Incident title" />
                    <Select value={incSeverity} onChange={(e) => setIncSeverity(e.target.value)}>
                      <option value="LOW">LOW</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="HIGH">HIGH</option>
                      <option value="CRITICAL">CRITICAL</option>
                    </Select>
                    <Input value={incCategories} onChange={(e) => setIncCategories(e.target.value)} placeholder="Affected categories" />
                    <Input type="number" value={incCount} onChange={(e) => setIncCount(e.target.value)} placeholder="Affected users" />
                    <Button variant="primary" onClick={() => void createIncident()}>Register Incident</Button>
                  </div>

                  {incidents.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="tbl">
                        <thead>
                          <tr>
                            <th>Title</th>
                            <th>Severity</th>
                            <th>Status</th>
                            <th>DPB Notified</th>
                            <th>Users Notified</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {incidents.map((i) => (
                            <tr key={i.id}>
                              <td className="font-bold text-night-900">{i.title}</td>
                              <td><Badge tone={i.severity === "CRITICAL" || i.severity === "HIGH" ? "bad" : "warn"}>{i.severity}</Badge></td>
                              <td><Badge tone="brand">{i.status}</Badge></td>
                              <td>{i.dpbNotified ? "Yes" : "No"}</td>
                              <td>{i.individualsNotified ? "Yes" : "No"}</td>
                              <td className="space-x-2">
                                {!i.dpbNotified && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => void api.privacy.updateIncident(token, i.id, { dpbNotified: true, individualsNotified: true, status: "CONTAINED" }).then(() => loadAll())}
                                  >
                                    Mark Notified
                                  </Button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>

                {/* Retention Policies */}
                <Card className="overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-[15.5px] text-night-900">Data Retention Policies</h3>
                      <p className="text-[12px] text-slate-400">Configurable per-category retention rules (0 days = institutional hold).</p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void api.privacy.runRetention(token).then((r) => {
                          toast.push("success", `Retention sweep completed (${r.cleanedRecords} cleaned).`);
                          return loadAll();
                        })
                      }
                    >
                      Run Retention Check
                    </Button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Retention (Days)</th>
                          <th>Legal / Operational Basis</th>
                          <th>Auto-Delete</th>
                        </tr>
                      </thead>
                      <tbody>
                        {retention.map((r) => (
                          <tr key={r.id}>
                            <td className="font-mono font-bold text-[12px]">{r.dataCategory}</td>
                            <td className="tnum font-bold">{r.retentionDays === 0 ? "Institutional Hold" : `${r.retentionDays} days`}</td>
                            <td className="text-[12px] text-slate-600">{r.legalBasis}</td>
                            <td><Badge tone={r.autoDeleteEnabled ? "ok" : "slate"}>{r.autoDeleteEnabled ? "Enabled" : "Manual"}</Badge></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>

                {/* Audit Logs */}
                <Card className="overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100">
                    <h3 className="font-display font-bold text-[15.5px] text-night-900">Privacy Audit Log</h3>
                  </div>
                  <div className="overflow-x-auto max-h-80">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Action</th>
                          <th>Actor Role</th>
                          <th>Details</th>
                          <th>Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {audits.map((a) => (
                          <tr key={a.id}>
                            <td className="font-mono font-bold text-[12px] text-blue-700">{a.action}</td>
                            <td><Badge tone="slate">{a.actorRole}</Badge></td>
                            <td className="text-[12px] text-slate-600">{a.details}</td>
                            <td className="text-[11.5px] text-slate-400">{new Date(a.createdAt).toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}
      </div>

      <Confirm
        open={erasureOpen}
        onClose={() => setErasureOpen(false)}
        onConfirm={() => void submitErasure()}
        title="Submit Data Erasure Request?"
        confirmLabel="Submit Erasure Request"
        message={
          <>
            <AlertTriangle className="w-4 h-4 inline mr-1 text-amber-500" />
            Optional biometric descriptors and alert logs can be removed. Mandatory institutional attendance records are checked against retention obligations before any deletion.
          </>
        }
      />
    </Layout>
  );
}

export default PrivacyCenterPage;
