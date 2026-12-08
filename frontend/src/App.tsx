import { useEffect, type ReactNode } from "react";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, homeFor, useAuth } from "./lib/auth";
import { ToastProvider } from "./components/ui";
import { FullScreenLoader } from "./components/layout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";
import { ClassesPage, StudentsPage, SubjectsPage, TeachersPage } from "./pages/Manage";
import { MarkAttendance, TeacherDashboard } from "./pages/TeacherPages";
import StudentDashboard from "./pages/StudentDashboard";
import { HistoryPage, ProfilePage, ReportsPage } from "./pages/SharedPages";
import { NoticesPage } from "./pages/NoticesPage";
import { TimeTablePage } from "./pages/TimeTablePage";
import { SmartAttendancePage } from "./pages/SmartAttendancePage";
import { PrivacyCenterPage } from "./pages/PrivacyCenterPage";
import { PolicyPage } from "./pages/PrivacyPoliciesPage";
import type { Role } from "./lib/types";

function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (!ready) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />

            <Route path="/admin" element={<RequireRole role="ADMIN"><AdminDashboard /></RequireRole>} />
            <Route path="/admin/students" element={<RequireRole role="ADMIN"><StudentsPage /></RequireRole>} />
            <Route path="/admin/teachers" element={<RequireRole role="ADMIN"><TeachersPage /></RequireRole>} />
            <Route path="/admin/subjects" element={<RequireRole role="ADMIN"><SubjectsPage /></RequireRole>} />
            <Route path="/admin/classes" element={<RequireRole role="ADMIN"><ClassesPage /></RequireRole>} />
            <Route path="/admin/timetable" element={<RequireRole role="ADMIN"><TimeTablePage /></RequireRole>} />
            <Route path="/admin/smart-attendance" element={<RequireRole role="ADMIN"><SmartAttendancePage /></RequireRole>} />
            <Route path="/admin/notices" element={<RequireRole role="ADMIN"><NoticesPage /></RequireRole>} />
            <Route path="/admin/reports" element={<RequireRole role="ADMIN"><ReportsPage /></RequireRole>} />

            <Route path="/teacher" element={<RequireRole role="TEACHER"><TeacherDashboard /></RequireRole>} />
            <Route path="/teacher/attendance" element={<RequireRole role="TEACHER"><MarkAttendance /></RequireRole>} />
            <Route path="/teacher/history" element={<RequireRole role="TEACHER"><HistoryPage /></RequireRole>} />
            <Route path="/teacher/timetable" element={<RequireRole role="TEACHER"><TimeTablePage /></RequireRole>} />
            <Route path="/teacher/smart-attendance" element={<RequireRole role="TEACHER"><SmartAttendancePage /></RequireRole>} />
            <Route path="/teacher/notices" element={<RequireRole role="TEACHER"><NoticesPage /></RequireRole>} />
            <Route path="/teacher/reports" element={<RequireRole role="TEACHER"><ReportsPage /></RequireRole>} />
            <Route path="/teacher/profile" element={<RequireRole role="TEACHER"><ProfilePage /></RequireRole>} />

            <Route path="/student" element={<RequireRole role="STUDENT"><StudentDashboard /></RequireRole>} />
            <Route path="/student/timetable" element={<RequireRole role="STUDENT"><TimeTablePage /></RequireRole>} />
            <Route path="/student/history" element={<RequireRole role="STUDENT"><HistoryPage /></RequireRole>} />
            <Route path="/student/notices" element={<RequireRole role="STUDENT"><NoticesPage /></RequireRole>} />
            <Route path="/student/profile" element={<RequireRole role="STUDENT"><ProfilePage /></RequireRole>} />

            <Route path="/privacy-center" element={<RequireAuth><PrivacyCenterPage /></RequireAuth>} />
            <Route path="/privacy-policy" element={<PolicyPage kind="privacy" />} />
            <Route path="/data-processing-policy" element={<PolicyPage kind="processing" />} />
            <Route path="/data-retention-policy" element={<PolicyPage kind="retention" />} />
            <Route path="/ai-camera-privacy" element={<PolicyPage kind="camera" />} />
            <Route path="/terms-and-conditions" element={<PolicyPage kind="terms" />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
