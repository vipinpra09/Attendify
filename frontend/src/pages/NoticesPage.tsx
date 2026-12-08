import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Paperclip,
  Plus,
  School,
  Send,
  Trash2,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Layout } from "../components/layout";
import {
  Badge,
  Button,
  Card,
  Confirm,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHead,
  SearchInput,
  Select,
  Spinner,
  useToast,
  cn,
} from "../components/ui";
import {
  fmtDate,
  initials,
  type ClassRow,
  type Notice,
  type NoticePayload,
  type NoticeTargetType,
  type StudentRow,
} from "../lib/types";

export function NoticesPage() {
  const { token, user } = useAuth();
  const toast = useToast();

  const isAdmin = user?.role === "ADMIN";
  const isTeacher = user?.role === "TEACHER";
  const isStudent = user?.role === "STUDENT";
  const canSendNotice = isAdmin || isTeacher;

  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);

  // Filter & Search state
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"ALL" | "URGENT" | "MINE" | "DIRECT" | "CLASS">("ALL");

  // Modal form state
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "URGENT">("NORMAL");
  const [targetType, setTargetType] = useState<NoticeTargetType>("ALL");
  const [targetClassId, setTargetClassId] = useState("");
  const [targetStudentId, setTargetStudentId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [attachment, setAttachment] = useState<{ name: string; type: string; size: number; data: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Delete confirm state
  const [noticeToDelete, setNoticeToDelete] = useState<Notice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchNotices = async () => {
    setLoading(true);
    try {
      const data = await api.notices.list(token);
      setNotices(data);
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to load notices.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchNotices();

    if (canSendNotice) {
      api.classes.list(token).then(setClasses).catch(() => undefined);
      api.students.list(token).then(setStudents).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return toast.push("warning", "Please provide a notice title.");
    if (!content.trim()) return toast.push("warning", "Please provide notice content.");

    if (targetType === "CLASS" && !targetClassId) {
      return toast.push("warning", "Please select a target class.");
    }
    if (targetType === "STUDENT" && !targetStudentId) {
      return toast.push("warning", "Please select a target student.");
    }

    setSubmitting(true);
    try {
      const payload: NoticePayload = {
        title: title.trim(),
        content: content.trim(),
        targetType,
        targetClassId: targetType === "CLASS" ? targetClassId : undefined,
        targetStudentId: targetType === "STUDENT" ? targetStudentId : undefined,
        priority,
        attachmentName: attachment?.name ?? null,
        attachmentType: attachment?.type ?? null,
        attachmentSize: attachment?.size ?? null,
        attachmentData: attachment?.data ?? null,
      };

      await api.notices.create(token, payload);
      toast.push("success", "Notice posted successfully!");
      setModalOpen(false);
      resetForm();
      await fetchNotices();
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to send notice.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!noticeToDelete) return;
    setDeleting(true);
    try {
      await api.notices.remove(token, noticeToDelete.id);
      toast.push("success", "Notice deleted.");
      setNoticeToDelete(null);
      setNotices((prev) => prev.filter((n) => n.id !== noticeToDelete.id));
    } catch (e) {
      toast.push("error", e instanceof Error ? e.message : "Failed to delete notice.");
    } finally {
      setDeleting(false);
    }
  };

  const resetForm = () => {
    setTitle("");
    setContent("");
    setPriority("NORMAL");
    setTargetType("ALL");
    setTargetClassId(classes[0]?.id ?? "");
    setTargetStudentId("");
    setStudentSearch("");
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.push("error", "Attachment must be 5 MB or smaller.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".exe") || lower.endsWith(".js") || lower.endsWith(".html") || lower.endsWith(".htm") || lower.endsWith(".svg")) {
      toast.push("error", "Unsupported file type. Allowed: PDF, images, TXT, CSV, Word, Excel, PowerPoint.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setAttachment({
          name: file.name,
          type: file.type || "application/octet-stream",
          size: file.size,
          data: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return students;
    const q = studentSearch.toLowerCase();
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.enrollmentNo.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q),
    );
  }, [students, studentSearch]);

  const filteredNotices = useMemo(() => {
    return notices.filter((n) => {
      if (query.trim()) {
        const q = query.toLowerCase();
        const matchesTitle = n.title.toLowerCase().includes(q);
        const matchesContent = n.content.toLowerCase().includes(q);
        const matchesAuthor = n.postedByName.toLowerCase().includes(q);
        const matchesClass = n.targetClassName?.toLowerCase().includes(q);
        const matchesStudent = n.targetStudentName?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesContent && !matchesAuthor && !matchesClass && !matchesStudent) {
          return false;
        }
      }

      if (activeTab === "URGENT") return n.priority === "URGENT";
      if (activeTab === "MINE") return n.postedById === user?.id;
      if (activeTab === "DIRECT") return n.targetType === "STUDENT";
      if (activeTab === "CLASS") return n.targetType === "CLASS";
      return true;
    });
  }, [notices, query, activeTab, user]);

  return (
    <Layout
      title="Notice Board"
      sub="Official campus notices, class announcements, and personal updates"
    >
      <PageHead
        title="Notice Board"
        sub={
          isStudent
            ? "Campus broadcasts, your class notices, and individual advisories"
            : "Publish and manage campus announcements and student-specific notices"
        }
      >
        {canSendNotice && (
          <Button
            icon={Plus}
            onClick={() => {
              resetForm();
              setModalOpen(true);
            }}
          >
            Send Notice
          </Button>
        )}
      </PageHead>

      {/* Tabs and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-slate-200/90 overflow-x-auto">
          <button
            onClick={() => setActiveTab("ALL")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-[12.5px] font-bold transition-all whitespace-nowrap cursor-pointer",
              activeTab === "ALL"
                ? "bg-night-900 text-white shadow-xs"
                : "text-slate-600 hover:text-night-900 hover:bg-slate-100",
            )}
          >
            All ({notices.length})
          </button>
          <button
            onClick={() => setActiveTab("URGENT")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-bold transition-all whitespace-nowrap cursor-pointer",
              activeTab === "URGENT"
                ? "bg-bad-600 text-white shadow-xs"
                : "text-slate-600 hover:text-bad-600 hover:bg-bad-50",
            )}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            Urgent ({notices.filter((n) => n.priority === "URGENT").length})
          </button>
          {isStudent && (
            <button
              onClick={() => setActiveTab("DIRECT")}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-bold transition-all whitespace-nowrap cursor-pointer",
                activeTab === "DIRECT"
                  ? "bg-brand-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-brand-600 hover:bg-brand-50",
              )}
            >
              <UserCheck className="w-3.5 h-3.5" />
              Direct to Me ({notices.filter((n) => n.targetType === "STUDENT").length})
            </button>
          )}
          {canSendNotice && (
            <>
              <button
                onClick={() => setActiveTab("MINE")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-[12.5px] font-bold transition-all whitespace-nowrap cursor-pointer",
                  activeTab === "MINE"
                    ? "bg-brand-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-brand-600 hover:bg-brand-50",
                )}
              >
                Sent by Me ({notices.filter((n) => n.postedById === user?.id).length})
              </button>
              <button
                onClick={() => setActiveTab("DIRECT")}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-[12.5px] font-bold transition-all whitespace-nowrap cursor-pointer",
                  activeTab === "DIRECT"
                    ? "bg-night-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-night-900 hover:bg-slate-100",
                )}
              >
                Student-Specific ({notices.filter((n) => n.targetType === "STUDENT").length})
              </button>
            </>
          )}
          <button
            onClick={() => setActiveTab("CLASS")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-[12.5px] font-bold transition-all whitespace-nowrap cursor-pointer",
              activeTab === "CLASS"
                ? "bg-night-900 text-white shadow-xs"
                : "text-slate-600 hover:text-night-900 hover:bg-slate-100",
            )}
          >
            Class ({notices.filter((n) => n.targetType === "CLASS").length})
          </button>
        </div>

        <div className="w-full sm:w-72">
          <SearchInput
            placeholder="Search by title, author, class…"
            value={query}
            onChange={setQuery}
          />
        </div>
      </div>

      {/* Notices List */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <Spinner className="w-8 h-8 text-brand-600" />
        </div>
      ) : filteredNotices.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bell}
            title={query ? "No matching notices" : "No notices available"}
            hint={
              query
                ? "Try adjusting your search or tab filters."
                : canSendNotice
                ? "Click 'Send Notice' to publish your first announcement or advisory."
                : "Check back later for college and class announcements."
            }
            action={
              canSendNotice && !query ? (
                <Button
                  icon={Plus}
                  onClick={() => {
                    resetForm();
                    setModalOpen(true);
                  }}
                >
                  Send Notice
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="space-y-3.5">
          {filteredNotices.map((n, i) => {
            const isAuthor = n.postedById === user?.id;
            const canDelete = isAdmin || isAuthor;
            const isDirectToStudent =
              isStudent && n.targetType === "STUDENT" && n.targetStudentId === user?.personId;

            return (
              <Card
                key={n.id}
                className={cn(
                  "p-5 border-l-4 transition-all duration-200 hover:shadow-[0_12px_30px_-14px_rgba(15,20,46,0.18)] anim-fade-up",
                  isDirectToStudent
                    ? "border-l-ok-500 border-ok-200 bg-ok-50/20"
                    : n.priority === "URGENT"
                    ? "border-l-bad-500 border-bad-200 bg-bad-50/15"
                    : n.targetType === "CLASS"
                    ? "border-l-brand-500"
                    : "border-l-night-700",
                )}
              >
                <div className="flex items-start justify-between gap-4" style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {n.priority === "URGENT" ? (
                        <Badge tone="bad">
                          <AlertTriangle className="w-3 h-3" />
                          URGENT
                        </Badge>
                      ) : (
                        <Badge tone="brand">ANNOUNCEMENT</Badge>
                      )}

                      {n.targetType === "ALL" && (
                        <Badge tone="slate">
                          <Globe className="w-3 h-3 text-slate-500" />
                          All Students & Staff
                        </Badge>
                      )}
                      {n.targetType === "CLASS" && (
                        <Badge tone="ok">
                          <School className="w-3 h-3 text-ok-600" />
                          Class: {n.targetClassName ?? "Specific Class"}
                        </Badge>
                      )}
                      {n.targetType === "STUDENT" && (
                        <Badge tone="brand">
                          <User className="w-3 h-3 text-brand-600" />
                          To Student: {n.targetStudentName} ({n.targetStudentEnrollment})
                        </Badge>
                      )}

                      {isDirectToStudent && (
                        <Badge tone="ok" className="bg-ok-100 text-ok-800 font-extrabold">
                          Direct to You
                        </Badge>
                      )}
                    </div>

                    <h3 className="font-display font-bold text-[17px] text-night-900 leading-snug">
                      {n.title}
                    </h3>

                    <p className="text-[14px] text-slate-600 leading-relaxed whitespace-pre-line">
                      {n.content}
                    </p>

                    {n.attachmentName && n.attachmentData && (
                      <div className="pt-2 space-y-2">
                        {n.attachmentType?.startsWith("image/") && (
                          <img
                            src={n.attachmentData}
                            alt={n.attachmentName}
                            className="max-h-56 rounded-xl border border-slate-200 object-contain bg-slate-50"
                          />
                        )}
                        <a
                          href={n.attachmentData}
                          download={n.attachmentName}
                          className="inline-flex items-center gap-2 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 px-3 py-2 text-[12.5px] font-bold text-night-900 transition-colors"
                        >
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="truncate max-w-[240px]">{n.attachmentName}</span>
                          {n.attachmentSize != null && (
                            <span className="text-[11px] font-semibold text-slate-400">
                              ({(n.attachmentSize / 1024).toFixed(0)} KB)
                            </span>
                          )}
                          <Download className="w-3.5 h-3.5 text-slate-500 ml-1" />
                        </a>
                      </div>
                    )}
                  </div>

                  {canDelete && (
                    <button
                      onClick={() => setNoticeToDelete(n)}
                      className="text-slate-400 hover:text-bad-600 p-2 rounded-lg hover:bg-bad-50 transition-colors shrink-0 cursor-pointer"
                      title="Delete Notice"
                      aria-label="Delete Notice"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-[12px] text-slate-500 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid place-items-center w-6.5 h-6.5 rounded-md bg-brand-50 text-brand-700 text-[10.5px] font-bold">
                      {initials(n.postedByName)}
                    </span>
                    <span className="font-bold text-slate-700">{n.postedByName}</span>
                    <Badge tone="slate" className="text-[10px] py-0 uppercase">{n.postedByRole}</Badge>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-400 font-semibold">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{fmtDate(n.createdAt ? n.createdAt.slice(0, 10) : "")}</span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Send Notice Modal */}
      {canSendNotice && (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Send Notice"
          subtitle="Broadcast to all students, a specific class, or an individual student"
          size="lg"
        >
          <form onSubmit={handleCreate} className="space-y-4">
            <Field label="Notice Title" required>
              <Input
                placeholder="e.g. Mid-Term Examination Schedule or Assignment Due Date"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                required
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Target Audience" required>
                <Select
                  value={targetType}
                  onChange={(e) => {
                    const next = e.target.value as NoticeTargetType;
                    setTargetType(next);
                    if (next === "CLASS" && !targetClassId && classes.length > 0) {
                      setTargetClassId(classes[0]!.id);
                    }
                  }}
                >
                  <option value="ALL">All Students & Staff</option>
                  <option value="CLASS">Specific Class</option>
                  <option value="STUDENT">Specific Student</option>
                </Select>
              </Field>

              <Field label="Priority">
                <Select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as "NORMAL" | "URGENT")}
                >
                  <option value="NORMAL">Normal Announcement</option>
                  <option value="URGENT">Urgent Alert</option>
                </Select>
              </Field>
            </div>

            {targetType === "CLASS" && (
              <Field label="Select Class" required>
                <Select
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(e.target.value)}
                  required
                >
                  <option value="">-- Choose Class --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.branch} Sem {c.semester} - Section {c.section})
                    </option>
                  ))}
                </Select>
              </Field>
            )}

            {targetType === "STUDENT" && (
              <div className="space-y-2.5 p-3.5 rounded-xl border border-brand-200 bg-brand-50/35">
                <p className="text-[11.5px] font-bold text-brand-900 uppercase tracking-wider">
                  Target Specific Student *
                </p>
                <SearchInput
                  placeholder="Search by student name or roll number…"
                  value={studentSearch}
                  onChange={setStudentSearch}
                />
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <p className="py-5 text-center text-[12.5px] text-slate-400 font-medium">No students matching search</p>
                  ) : (
                    filteredStudents.map((s) => {
                      const selected = targetStudentId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setTargetStudentId(s.id)}
                          className={cn(
                            "w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer",
                            selected ? "bg-brand-50 text-brand-900" : "hover:bg-slate-50",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-slate-800 truncate">{s.name}</p>
                            <p className="text-[11px] font-mono text-slate-400">{s.enrollmentNo} · {s.className}</p>
                          </div>
                          {selected && <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
                {targetStudentId && (
                  <p className="text-[12px] text-ok-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Selected:{" "}
                    {students.find((s) => s.id === targetStudentId)?.name} (
                    {students.find((s) => s.id === targetStudentId)?.enrollmentNo})
                  </p>
                )}
              </div>
            )}

            <Field label="Notice Message" required>
              <textarea
                className="w-full rounded-xl border border-slate-200/95 p-3.5 text-[14px] text-slate-800 focus:outline-none focus:ring-3 focus:ring-brand-100 focus:border-brand-500 resize-none h-32 leading-relaxed"
                placeholder="Write the full notice details here…"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                required
              />
            </Field>

            <Field label="Attachment (Optional)" hint="PDF, PNG, JPG, WEBP, TXT, CSV, DOC/XLS/PPT · max 5 MB">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="grid place-items-center w-9 h-9 rounded-lg bg-blue-50 text-blue-600 shrink-0">
                    <Paperclip className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-night-900 truncate">
                      {attachment ? attachment.name : "No file attached"}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {attachment ? `${(attachment.size / 1024).toFixed(1)} KB` : "Attach circular, PDF, or image"}
                    </p>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.doc,.docx,.xls,.xlsx,.pptx"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
                <div className="flex items-center gap-2 shrink-0">
                  {attachment && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttachment(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-bad-600 hover:bg-bad-50 transition-colors cursor-pointer"
                      title="Remove attachment"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                    {attachment ? "Change" : "Attach File"}
                  </Button>
                </div>
              </div>
            </Field>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" loading={submitting} icon={Send}>
                Send Notice
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete confirmation */}
      <Confirm
        open={Boolean(noticeToDelete)}
        onClose={() => setNoticeToDelete(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Notice"
        message={
          noticeToDelete
            ? `Are you sure you want to delete "${noticeToDelete.title}"? This cannot be undone.`
            : ""
        }
      />
    </Layout>
  );
}
