import { Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import { DashboardRedirect, GuestOnly, RequireAuth, RequireRole } from './components/RouteGuards.jsx'
import AppLayout from './layouts/AppLayout.jsx'
import PublicLayout from './layouts/PublicLayout.jsx'
import LoginPage from './pages/auth/LoginPage.jsx'
import RegisterPage from './pages/auth/RegisterPage.jsx'
import LecturerDashboard from './pages/lecturer/LecturerDashboard.jsx'
import StudentDashboard from './pages/student/StudentDashboard.jsx'
import ClassDetailPage from './pages/shared/ClassDetailPage.jsx'
import ClassesPage from './pages/shared/ClassesPage.jsx'
import ConnectionPage from './pages/shared/ConnectionPage.jsx'
import AssignmentPage from './pages/shared/AssignmentPage.jsx'
import MeetingPage from './pages/shared/MeetingPage.jsx'
import QuizPage from './pages/shared/QuizPage.jsx'
import LandingPage from './pages/shared/LandingPage.jsx'
import NotFoundPage from './pages/shared/NotFoundPage.jsx'
import ProfilePage from './pages/shared/ProfilePage.jsx'

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Halaman publik */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/cek-koneksi" element={<ConnectionPage />} />
          <Route element={<GuestOnly />}>
            <Route path="/masuk" element={<LoginPage />} />
            <Route path="/daftar" element={<RegisterPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Halaman setelah login */}
        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardRedirect />} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="/kelas" element={<ClassesPage />} />
            <Route path="/kelas/:classId" element={<ClassDetailPage />} />
            <Route path="/kelas/:classId/pertemuan/:meetingId" element={<MeetingPage />} />
            <Route path="/kelas/:classId/tugas/:assignmentId" element={<AssignmentPage />} />
            <Route path="/kelas/:classId/kuis/:quizId" element={<QuizPage />} />
            <Route element={<RequireRole role="dosen" />}>
              <Route path="/dosen" element={<LecturerDashboard />} />
            </Route>
            <Route element={<RequireRole role="mahasiswa" />}>
              <Route path="/mahasiswa" element={<StudentDashboard />} />
            </Route>
          </Route>
        </Route>
      </Routes>
    </AuthProvider>
  )
}
