import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { homePathFor } from '../utils/roles.js'
import FullPageSpinner from './FullPageSpinner.jsx'

function ProfileProblem() {
  const { profileError, refreshProfile, signOut } = useAuth()
  return (
    <div className="container py-5 narrow">
      <div className="alert alert-warning">
        <h2 className="h5">Profil akun tidak dapat dibaca</h2>
        <p className="mb-2">
          Anda sudah masuk, tetapi data profil tidak ditemukan. Pastikan <code>schema.sql</code> sudah
          dijalankan di Supabase (Tahap 4), lalu coba lagi.
        </p>
        {profileError && <p className="small text-secondary mb-3">Detail: {profileError}</p>}
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-primary btn-sm" onClick={refreshProfile}>
            Coba lagi
          </button>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={signOut}>
            Keluar
          </button>
        </div>
      </div>
    </div>
  )
}

// Halaman di dalamnya hanya untuk pengguna yang sudah login
export function RequireAuth() {
  const { loading, user, profile } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageSpinner />
  if (!user) return <Navigate to="/masuk" replace state={{ from: location }} />
  if (!profile) return <ProfileProblem />
  return <Outlet />
}

// Halaman di dalamnya hanya untuk peran tertentu ('dosen' atau 'mahasiswa')
export function RequireRole({ role }) {
  const { profile } = useAuth()
  if (profile && profile.role !== role) {
    return <Navigate to={homePathFor(profile.role)} replace />
  }
  return <Outlet />
}

// Halaman login/registrasi: pengguna yang sudah masuk dialihkan ke dashboard
export function GuestOnly() {
  const { loading, user, profile } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageSpinner />
  if (user) {
    const from = location.state?.from?.pathname
    const fallback = profile ? homePathFor(profile.role) : '/dashboard'
    const target = from && from !== '/masuk' && from !== '/daftar' ? from : fallback
    return <Navigate to={target} replace />
  }
  return <Outlet />
}

// /dashboard -> dashboard sesuai peran
export function DashboardRedirect() {
  const { profile } = useAuth()
  return <Navigate to={homePathFor(profile.role)} replace />
}
