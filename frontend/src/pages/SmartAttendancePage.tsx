import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as faceapi from "@vladmandic/face-api";
import {
  BellRing,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  ScanFace,
  Settings2,
  ShieldAlert,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Layout } from "../components/layout";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHead,
  SearchInput,
  Select,
  Spinner,
  useToast,
  cn,
} from "../components/ui";
import {
  type AlertChannel,
  type ClassRow,
  type ParentAlertLogItem,
  type SmartAttendanceConfig,
  type SmartAttendanceStatus,
  type StudentFaceItem,
  todayISO,
} from "../lib/types";

type TabKey = "camera" | "enroll" | "alerts";

function euclideanDistance(a: number[], b: number[]): number {
  let sum = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const diff = a[i]! - b[i]!;
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

export function SmartAttendancePage() {
  const { token } = useAuth();
  const toast = useToast();

  const [tab, setTab] = useState<TabKey>("camera");
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [selectedSlot, setSelectedSlot] = useState<number>(1);

  const [status, setStatus] = useState<SmartAttendanceStatus | null>(null);
  const [faces, setFaces] = useState<StudentFaceItem[]>([]);
  const [alerts, setAlerts] = useState<ParentAlertLogItem[]>([]);
  const [config, setConfig] = useState<SmartAttendanceConfig | null>(null);

  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  // Face-API & Webcam state
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [liveMatches, setLiveMatches] = useState<{ name: string; confidence: number }[]>([]);

  // Enrollment state
  const [enrollSearch, setEnrollSearch] = useState("");
  const [enrollStudentId, setEnrollStudentId] = useState<string>("");
  const [enrolling, setEnrolling] = useState(false);
  const [simStudentId, setSimStudentId] = useState<string>("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const recordedThisSlotRef = useRef<Set<string>>(new Set());

  // Load classes once
  useEffect(() => {
    api.classes
      .list(token)
      .then((res) => {
        setClasses(res);
        const aiml = res.find((c) => c.id === "c_aiml_e" || c.name.includes("AIML"));
        if (aiml) setSelectedClassId(aiml.id);
        else if (res.length > 0) setSelectedClassId(res[0]!.id);
      })
      .catch((err) => {
        toast.push("error", err instanceof Error ? err.message : "Failed to load classes.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const loadData = useCallback(async () => {
    if (!selectedClassId) return;
    setLoading(true);
    try {
      const [statusRes, facesRes, alertsRes] = await Promise.all([
        api.smartAttendance.getStatus(token, selectedClassId, selectedDate),
        api.smartAttendance.getFaces(token, selectedClassId),
        api.smartAttendance.getAlerts(token, selectedClassId, selectedDate),
      ]);
      setStatus(statusRes);
      setConfig(statusRes.config);
      setFaces(facesRes);
      setAlerts(alertsRes);
      if (statusRes.activeSlotIndex) {
        setSelectedSlot(statusRes.activeSlotIndex);
      }
      if (!enrollStudentId && facesRes.length > 0) {
        setEnrollStudentId(facesRes[0]!.studentId);
      }
      if (!simStudentId && facesRes.length > 0) {
        setSimStudentId(facesRes[0]!.studentId);
      }
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Failed to load smart attendance data.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, selectedClassId, selectedDate]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Reset per-slot debounce cache when slot/date/class changes
  useEffect(() => {
    recordedThisSlotRef.current.clear();
  }, [selectedClassId, selectedDate, selectedSlot]);

  const ensureModels = useCallback(async () => {
    if (modelsLoaded || modelsLoading) return true;
    setModelsLoading(true);
    try {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
        faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
      ]);
      setModelsLoaded(true);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load AI face models.";
      setCameraError(msg);
      toast.push("error", msg);
      return false;
    } finally {
      setModelsLoading(false);
    }
  }, [modelsLoaded, modelsLoading, toast]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setLiveMatches([]);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    const ok = await ensureModels();
    if (!ok) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? `Camera access error: ${err.message}`
          : "Unable to access webcam. Please check browser permissions.";
      setCameraError(msg);
      toast.push("error", msg);
    }
  }, [ensureModels, toast]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const enrolledFaces = useMemo(
    () => faces.filter((f) => f.faceEnrolled && f.descriptor && f.descriptor.length > 0),
    [faces],
  );

  // Live face recognition loop when cameraActive && tab === "camera"
  useEffect(() => {
    if (!cameraActive || !modelsLoaded || tab !== "camera") return;

    let cancelled = false;
    const timer = window.setInterval(async () => {
      if (cancelled || !videoRef.current || !canvasRef.current) return;
      const video = videoRef.current;
      if (video.readyState < 2) return;

      const detections = await faceapi
        .detectAllFaces(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
        .withFaceLandmarks(true)
        .withFaceDescriptors();

      if (cancelled) return;
      const canvas = canvasRef.current;
      const dims = { width: video.videoWidth || 640, height: video.videoHeight || 480 };
      faceapi.matchDimensions(canvas, dims);
      const resized = faceapi.resizeResults(detections, dims);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      const matchedNow: { name: string; confidence: number }[] = [];
      const toRecord: { studentId: string; confidence: number }[] = [];

      for (const det of resized) {
        const desc = Array.from(det.descriptor);
        let bestStudent: StudentFaceItem | null = null;
        let bestDist = 0.55; // strict threshold

        for (const candidate of enrolledFaces) {
          if (!candidate.descriptor) continue;
          const dist = euclideanDistance(desc, candidate.descriptor);
          if (dist < bestDist) {
            bestDist = dist;
            bestStudent = candidate;
          }
        }

        const confidence = bestStudent ? Math.max(0.5, Math.min(0.99, 1 - bestDist)) : 0;
        const label = bestStudent
          ? `${bestStudent.name} (${Math.round(confidence * 100)}%)`
          : "Unknown Face";

        const box = det.detection.box;
        if (ctx) {
          ctx.strokeStyle = bestStudent ? "#16a34a" : "#f59e0b";
          ctx.lineWidth = 2.5;
          ctx.strokeRect(box.x, box.y, box.width, box.height);
          ctx.fillStyle = bestStudent ? "rgba(22, 163, 74, 0.85)" : "rgba(245, 158, 11, 0.85)";
          ctx.fillRect(box.x, Math.max(0, box.y - 24), Math.max(box.width, 160), 22);
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 12px sans-serif";
          ctx.fillText(label, box.x + 6, Math.max(15, box.y - 8));
        }

        if (bestStudent) {
          matchedNow.push({ name: bestStudent.name, confidence });
          if (!recordedThisSlotRef.current.has(bestStudent.studentId)) {
            recordedThisSlotRef.current.add(bestStudent.studentId);
            toRecord.push({ studentId: bestStudent.studentId, confidence });
          }
        }
      }

      setLiveMatches(matchedNow);

      if (toRecord.length > 0 && selectedClassId) {
        try {
          await api.smartAttendance.recordDetections(token, {
            classId: selectedClassId,
            date: selectedDate,
            slotIndex: selectedSlot,
            detections: toRecord,
          });
          toast.push(
            "success",
            `AI Camera detected ${toRecord.length} student(s) and marked them PRESENT.`,
          );
          void loadData();
        } catch (err) {
          toRecord.forEach((d) => recordedThisSlotRef.current.delete(d.studentId));
          console.error(err);
        }
      }
    }, 1100);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [cameraActive, modelsLoaded, tab, enrolledFaces, selectedClassId, selectedDate, selectedSlot, token, toast, loadData]);

  const handleEnrollFromWebcam = async () => {
    if (!enrollStudentId) {
      toast.push("error", "Select a student first.");
      return;
    }
    if (!videoRef.current || !cameraActive) {
      toast.push("error", "Start the camera first, or upload a student photo.");
      return;
    }
    setEnrolling(true);
    try {
      const det = await faceapi
        .detectSingleFace(
          videoRef.current,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }),
        )
        .withFaceLandmarks(true)
        .withFaceDescriptor();

      if (!det) {
        toast.push("error", "No face detected in frame. Look directly at the camera and try again.");
        return;
      }
      await api.smartAttendance.enrollFace(token, enrollStudentId, Array.from(det.descriptor));
      toast.push("success", "Student face descriptor enrolled successfully.");
      await loadData();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Failed to enroll face.");
    } finally {
      setEnrolling(false);
    }
  };

  const handleEnrollFromPhoto = async (file: File | null) => {
    if (!file || !enrollStudentId) return;
    setEnrolling(true);
    try {
      const ok = await ensureModels();
      if (!ok) return;
      const imgUrl = URL.createObjectURL(file);
      const img = await faceapi.fetchImage(imgUrl);
      URL.revokeObjectURL(imgUrl);
      const det = await faceapi
        .detectSingleFace(
          img,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.4 }),
        )
        .withFaceLandmarks(true)
        .withFaceDescriptor();
      if (!det) {
        toast.push("error", "Could not detect a clear face in that photo.");
        return;
      }
      await api.smartAttendance.enrollFace(token, enrollStudentId, Array.from(det.descriptor));
      toast.push("success", "Face enrolled from uploaded photo.");
      await loadData();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Photo enrollment failed.");
    } finally {
      setEnrolling(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const handleSimulateDetection = async () => {
    if (!simStudentId || !selectedClassId) return;
    try {
      await api.smartAttendance.recordDetections(token, {
        classId: selectedClassId,
        date: selectedDate,
        slotIndex: selectedSlot,
        detections: [{ studentId: simStudentId, confidence: 0.96 }],
      });
      toast.push("success", "Simulated AI camera detection recorded.");
      await loadData();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Failed to record detection.");
    }
  };

  const handleEvaluateAndNotify = async () => {
    if (!selectedClassId) return;
    setEvaluating(true);
    try {
      const res = await api.smartAttendance.evaluate(token, {
        classId: selectedClassId,
        date: selectedDate,
        slotIndex: selectedSlot,
        forceResend: false,
      });
      toast.push(
        "success",
        `Slot ${res.slotIndex} checked: ${res.absentCount} undetected, ${res.noticesCreated} notices created, ${res.alertsTriggered} parent alerts sent.`,
      );
      await loadData();
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Failed to evaluate attendance.");
    } finally {
      setEvaluating(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!config) return;
    setSavingConfig(true);
    try {
      const updated = await api.smartAttendance.updateConfig(token, {
        enabled: config.enabled,
        graceMinutesAfterStart: config.graceMinutesAfterStart,
        defaultAlertChannel: config.defaultAlertChannel,
        autoMarkAbsent: config.autoMarkAbsent,
        autoCreateNotice: config.autoCreateNotice,
        timezone: config.timezone,
      });
      setConfig(updated);
      toast.push("success", "Smart AI Attendance & Parent Alert settings saved.");
    } catch (err) {
      toast.push("error", err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSavingConfig(false);
    }
  };

  const filteredFaces = useMemo(() => {
    if (!enrollSearch.trim()) return faces;
    const q = enrollSearch.toLowerCase();
    return faces.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.enrollmentNo.toLowerCase().includes(q) ||
        (f.parentPhone ?? "").includes(q),
    );
  }, [faces, enrollSearch]);

  return (
    <Layout
      title="AI Smart Attendance & Parent Alerts"
      sub="Automated facial recognition, absence detection, notices, and parent SMS/Voice calls"
    >
      <div className="space-y-6 pb-10">
        <PageHead
          title="AI Camera Attendance & Notice System"
          sub="Detects students via live camera during scheduled timetable slots and automatically sends notices + SMS/calls to parents if undetected."
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {classes.length > 0 && (
              <div className="w-52">
                <Select value={selectedClassId} onChange={(e) => setSelectedClassId(e.target.value)}>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.branch})
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-40"
            />
            <Button variant="outline" icon={RefreshCw} onClick={() => void loadData()}>
              Refresh
            </Button>
          </div>
        </PageHead>

        {/* Top KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 flex items-center gap-3.5">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-brand-50 text-brand-600 shrink-0">
              <Users className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[11.5px] font-bold text-slate-400 uppercase tracking-wider">Enrolled Faces</p>
              <p className="font-display font-extrabold text-[20px] text-night-900 tnum">
                {status?.enrolledFaces ?? 0} / {status?.totalStudents ?? 0}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-ok-50 text-ok-600 shrink-0">
              <UserCheck className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[11.5px] font-bold text-slate-400 uppercase tracking-wider">Detected (Active Slot)</p>
              <p className="font-display font-extrabold text-[20px] text-night-900 tnum">
                {status?.detectedInActiveSlot ?? 0}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-amber-50 text-amber-600 shrink-0">
              <BellRing className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[11.5px] font-bold text-slate-400 uppercase tracking-wider">Parent Alerts Today</p>
              <p className="font-display font-extrabold text-[20px] text-night-900 tnum">
                {alerts.length}
              </p>
            </div>
          </Card>

          <Card className="p-4 flex items-center gap-3.5">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-slate-100 text-night-900 shrink-0">
              <Clock className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[11.5px] font-bold text-slate-400 uppercase tracking-wider">Twilio Gateway</p>
              <Badge tone={config?.twilioConfigured ? "ok" : "warn"}>
                {config?.twilioConfigured ? "LIVE SMS & CALL" : "SIMULATION MODE"}
              </Badge>
            </div>
          </Card>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 p-1 bg-white rounded-xl border border-slate-200/90 w-fit">
          {[
            { id: "camera" as const, label: "Live AI Camera", icon: Camera },
            { id: "enroll" as const, label: "Face Enrollment", icon: ScanFace },
            { id: "alerts" as const, label: "Parent Alerts & Rules", icon: Settings2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "px-4 py-2 rounded-lg text-[13px] font-bold inline-flex items-center gap-2 transition-all cursor-pointer",
                  active
                    ? "bg-night-900 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100 hover:text-night-900",
                )}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {loading && !status ? (
          <Card className="py-20 flex flex-col items-center justify-center gap-3">
            <Spinner className="w-8 h-8 text-brand-600" />
            <p className="text-[13px] text-slate-500 font-semibold">Loading Smart Attendance Console…</p>
          </Card>
        ) : (
          <>
            {/* TAB 1: LIVE AI CAMERA */}
            {tab === "camera" && (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <Card className="xl:col-span-2 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-[16px] text-night-900">
                        Classroom AI Camera Feed
                      </h3>
                      <p className="text-[12px] text-slate-500">
                        Matches live faces against {enrolledFaces.length} enrolled student descriptor(s).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {!cameraActive ? (
                        <Button
                          variant="primary"
                          icon={Camera}
                          loading={modelsLoading}
                          onClick={startCamera}
                        >
                          Start AI Camera
                        </Button>
                      ) : (
                        <Button variant="outline" icon={CameraOff} onClick={stopCamera}>
                          Stop Camera
                        </Button>
                      )}
                      <Button
                        variant="primary"
                        icon={ShieldAlert}
                        loading={evaluating}
                        onClick={handleEvaluateAndNotify}
                      >
                        Check Undetected & Notify Parents
                      </Button>
                    </div>
                  </div>

                  {cameraError && (
                    <div className="rounded-xl bg-bad-50 border border-bad-200 px-4 py-3 text-[12.5px] font-semibold text-bad-700">
                      {cameraError}
                    </div>
                  )}

                  <div className="relative rounded-2xl overflow-hidden bg-night-950 aspect-video flex items-center justify-center border border-slate-800">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className={cn("w-full h-full object-cover", !cameraActive && "hidden")}
                    />
                    <canvas
                      ref={canvasRef}
                      className={cn(
                        "absolute inset-0 w-full h-full pointer-events-none",
                        !cameraActive && "hidden",
                      )}
                    />
                    {!cameraActive && (
                      <div className="text-center px-6 py-10 text-slate-300 space-y-2">
                        <ScanFace className="w-12 h-12 mx-auto text-brand-400 opacity-80" />
                        <p className="font-display font-bold text-[15px] text-white">
                          Camera Offline
                        </p>
                        <p className="text-[12.5px] text-slate-400 max-w-md mx-auto">
                          Click <strong>Start AI Camera</strong> to run real-time facial recognition, or use the quick detection simulator below.
                        </p>
                      </div>
                    )}
                    {cameraActive && (
                      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-ok-600/90 px-3 py-1 text-[11px] font-bold text-white">
                          <span className="w-2 h-2 rounded-full bg-white animate-pulse" /> AI SCANNING
                        </span>
                        {liveMatches.map((m, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 rounded-full bg-night-900/85 px-2.5 py-1 text-[11px] font-bold text-ok-300 border border-ok-500/40"
                          >
                            {m.name} ({Math.round(m.confidence * 100)}%)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Simulator for testing without webcam */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[12px]">
                      <p className="font-bold text-night-900">Quick Detection Simulator (No Webcam Needed)</p>
                      <p className="text-slate-500">Mark a student as detected by AI camera for Slot {selectedSlot}.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select
                        value={simStudentId}
                        onChange={(e) => setSimStudentId(e.target.value)}
                        className="w-56"
                      >
                        {faces.map((f) => (
                          <option key={f.studentId} value={f.studentId}>
                            {f.enrollmentNo} · {f.name}
                          </option>
                        ))}
                      </Select>
                      <Button variant="outline" icon={CheckCircle2} onClick={handleSimulateDetection}>
                        Simulate Detect
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* Right Panel: Today's Timetable Slots & Recent Detections */}
                <div className="space-y-6">
                  <Card className="p-5 space-y-3">
                    <h3 className="font-display font-bold text-[15px] text-night-900">
                      Timetable Slots ({status?.dayOfWeek})
                    </h3>
                    <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                      {!status?.todaySlots?.length ? (
                        <p className="text-[12.5px] text-slate-400 py-4 text-center">
                          No timetable slots scheduled for {status?.dayOfWeek}.
                        </p>
                      ) : (
                        status.todaySlots
                          .filter((s) => !s.isBreak)
                          .map((slot) => {
                            const selected = selectedSlot === slot.slotIndex;
                            return (
                              <button
                                key={slot.slotIndex}
                                type="button"
                                onClick={() => setSelectedSlot(slot.slotIndex)}
                                className={cn(
                                  "w-full text-left rounded-xl p-3 border transition-all cursor-pointer",
                                  selected
                                    ? "bg-brand-50 border-brand-400"
                                    : "bg-white border-slate-200 hover:border-slate-300",
                                )}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[12.5px] text-night-900">
                                    Lect {String(slot.slotIndex).padStart(2, "0")} · {slot.subjectName || slot.subjectCode}
                                  </span>
                                  <Badge tone={slot.activeNow ? "ok" : "slate"}>
                                    {slot.detectedCount} detected
                                  </Badge>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-0.5">
                                  {slot.timeSlot} {slot.teacherName ? `· ${slot.teacherName}` : ""}
                                </p>
                              </button>
                            );
                          })
                      )}
                    </div>
                  </Card>

                  <Card className="p-5 space-y-3">
                    <h3 className="font-display font-bold text-[15px] text-night-900">
                      Recent Camera Detections
                    </h3>
                    {!status?.recentDetections?.length ? (
                      <p className="text-[12.5px] text-slate-400 py-6 text-center">
                        No detections recorded yet for {selectedDate}.
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {status.recentDetections.map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 border border-slate-100"
                          >
                            <div className="min-w-0">
                              <p className="text-[12.5px] font-bold text-night-900 truncate">
                                {d.studentName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Slot {d.slotIndex} ({d.timeSlot}) · {Math.round(d.confidence * 100)}% match
                              </p>
                            </div>
                            <Badge tone="ok">PRESENT</Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </div>
              </div>
            )}

            {/* TAB 2: FACE ENROLLMENT */}
            {tab === "enroll" && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="p-5 space-y-4">
                  <h3 className="font-display font-bold text-[16px] text-night-900">
                    Enroll Student Face
                  </h3>
                  <div>
                    <label className="block text-[12px] font-bold text-slate-600 mb-1.5">
                      Select Student
                    </label>
                    <Select
                      value={enrollStudentId}
                      onChange={(e) => setEnrollStudentId(e.target.value)}
                    >
                      {faces.map((f) => (
                        <option key={f.studentId} value={f.studentId}>
                          {f.enrollmentNo} · {f.name} {f.faceEnrolled ? "✓" : ""}
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="relative rounded-xl overflow-hidden bg-night-950 aspect-video flex items-center justify-center border border-slate-800">
                    <video
                      ref={videoRef}
                      muted
                      playsInline
                      className={cn("w-full h-full object-cover", !cameraActive && "hidden")}
                    />
                    {!cameraActive && (
                      <p className="text-[12px] text-slate-400 px-4 text-center">
                        Start webcam or upload a clear front-facing photo below.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {!cameraActive ? (
                      <Button variant="outline" icon={Camera} loading={modelsLoading} onClick={startCamera}>
                        Start Webcam
                      </Button>
                    ) : (
                      <Button variant="primary" icon={ScanFace} loading={enrolling} onClick={handleEnrollFromWebcam}>
                        Capture & Enroll Face
                      </Button>
                    )}
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handleEnrollFromPhoto(e.target.files?.[0] ?? null)}
                    />
                    <Button
                      variant="outline"
                      icon={Upload}
                      loading={enrolling}
                      onClick={() => photoInputRef.current?.click()}
                    >
                      Upload Photo
                    </Button>
                  </div>
                </Card>

                <Card className="lg:col-span-2 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-[15.5px] text-night-900">
                        Student Face & Parent Contact Directory
                      </h3>
                      <p className="text-[12px] text-slate-400">
                        Manage parent phone numbers in Students page for live SMS/Voice alerts.
                      </p>
                    </div>
                    <div className="w-full sm:w-64">
                      <SearchInput
                        value={enrollSearch}
                        onChange={setEnrollSearch}
                        placeholder="Search student or phone…"
                      />
                    </div>
                  </div>
                  <div className="overflow-x-auto max-h-[520px]">
                    <table className="tbl">
                      <thead>
                        <tr>
                          <th>Enrollment</th>
                          <th>Student</th>
                          <th>Face Status</th>
                          <th>Parent Contact</th>
                          <th>Alert Mode</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredFaces.map((f) => (
                          <tr key={f.studentId}>
                            <td className="font-mono text-[12px] font-bold text-brand-700">{f.enrollmentNo}</td>
                            <td className="font-bold text-night-900">{f.name}</td>
                            <td>
                              <Badge tone={f.faceEnrolled ? "ok" : "warn"}>
                                {f.faceEnrolled ? "Enrolled" : "Pending"}
                              </Badge>
                            </td>
                            <td className="text-[12.5px]">
                              {f.parentPhone ? (
                                <span>
                                  {f.parentName ? `${f.parentName} · ` : ""}
                                  <span className="font-mono">{f.parentPhone}</span>
                                </span>
                              ) : (
                                <span className="text-slate-400">Uses student phone</span>
                              )}
                            </td>
                            <td>
                              <Badge tone="slate">{f.parentAlertChannel}</Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {/* TAB 3: PARENT ALERTS & RULES */}
            {tab === "alerts" && (
              <div className="space-y-6">
                {config && (
                  <Card className="p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="font-display font-bold text-[16px] text-night-900">
                          Automated Monitoring & Notification Rules
                        </h3>
                        <p className="text-[12px] text-slate-500">
                          {config.twilioConfigured
                            ? "Twilio credentials detected — live SMS and Voice Calls are active."
                            : "Simulation Mode active — set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER on the backend to send real SMS/Calls."}
                        </p>
                      </div>
                      <Button variant="primary" loading={savingConfig} onClick={handleSaveConfig}>
                        Save Rules
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
                      <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.enabled}
                          onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                        />
                        <span className="text-[12.5px] font-bold text-night-900">Auto-Monitor</span>
                      </label>

                      <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.autoMarkAbsent}
                          onChange={(e) => setConfig({ ...config, autoMarkAbsent: e.target.checked })}
                        />
                        <span className="text-[12.5px] font-bold text-night-900">Auto Mark Absent</span>
                      </label>

                      <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.autoCreateNotice}
                          onChange={(e) => setConfig({ ...config, autoCreateNotice: e.target.checked })}
                        />
                        <span className="text-[12.5px] font-bold text-night-900">Auto Create Notice</span>
                      </label>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Grace Window (mins)
                        </label>
                        <Input
                          type="number"
                          min={1}
                          max={60}
                          value={config.graceMinutesAfterStart}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              graceMinutesAfterStart: Number(e.target.value) || 15,
                            })
                          }
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Default Channel
                        </label>
                        <Select
                          value={config.defaultAlertChannel}
                          onChange={(e) =>
                            setConfig({
                              ...config,
                              defaultAlertChannel: e.target.value as AlertChannel,
                            })
                          }
                        >
                          <option value="BOTH">SMS + Voice Call</option>
                          <option value="SMS">SMS Only</option>
                          <option value="CALL">Voice Call Only</option>
                          <option value="NONE">Disabled</option>
                        </Select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Timezone
                        </label>
                        <Input
                          value={config.timezone}
                          onChange={(e) => setConfig({ ...config, timezone: e.target.value })}
                        />
                      </div>
                    </div>
                  </Card>
                )}

                <Card className="overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-[15.5px] text-night-900">
                        Parent SMS & Voice Call Dispatch Log
                      </h3>
                      <p className="text-[12px] text-slate-400">
                        All automated parent alerts triggered when a student is undetected by the AI camera.
                      </p>
                    </div>
                  </div>
                  {alerts.length === 0 ? (
                    <EmptyState
                      icon={BellRing}
                      title="No Parent Alerts Dispatched"
                      hint="Run an absence check from the Live AI Camera tab to see SMS, Voice Call, and Notice alerts here."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="tbl">
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Class / Slot</th>
                            <th>Channel</th>
                            <th>Recipient</th>
                            <th>Status</th>
                            <th>Message</th>
                          </tr>
                        </thead>
                        <tbody>
                          {alerts.map((a) => (
                            <tr key={a.id}>
                              <td>
                                <p className="font-bold text-night-900">{a.studentName}</p>
                                <p className="text-[11px] font-mono text-slate-400">{a.enrollmentNo}</p>
                              </td>
                              <td className="text-[12px]">
                                <p className="font-semibold text-night-900">{a.subjectName || a.subjectCode}</p>
                                <p className="text-slate-400">
                                  Slot {a.slotIndex} · {a.timeSlot}
                                </p>
                              </td>
                              <td>
                                <Badge tone={a.channel === "CALL" ? "brand" : "slate"}>
                                  <span className="inline-flex items-center gap-1">
                                    {a.channel === "CALL" ? (
                                      <PhoneCall className="w-3 h-3" />
                                    ) : (
                                      <MessageSquare className="w-3 h-3" />
                                    )}
                                    {a.channel}
                                  </span>
                                </Badge>
                              </td>
                              <td className="font-mono text-[12px]">{a.recipientPhone}</td>
                              <td>
                                <Badge
                                  tone={
                                    a.status === "SENT"
                                      ? "ok"
                                      : a.status === "SIMULATED"
                                        ? "warn"
                                        : "bad"
                                  }
                                >
                                  {a.status}
                                </Badge>
                              </td>
                              <td className="text-[12px] text-slate-600 max-w-md">{a.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}

export default SmartAttendancePage;
