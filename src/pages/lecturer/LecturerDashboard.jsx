import { useAuth } from '../../context/AuthContext.jsx'
import { useCount } from '../../hooks/useCount.js'

export default function LecturerDashboard() {
  const { profile } = useAuth()
  const classes = useCount('classes')

  return (
    <>
      <h1 className="h3 mb-1">Halo, {profile.full_name || 'Dosen'}</h1>
      <p className="text-secondary">Dashboard Dosen</p>

      <div className="row g-3 mb-4">
        <div className="col-12 col-md-6 col-xl-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div className="text-secondary small">Kelas yang Anda ajar</div>
              {classes.loading && <div className="spinner-border spinner-border-sm mt-2" />}
              {classes.error && <div className="text-danger small mt-2">{classes.error}</div>}
              {!classes.loading && !classes.error && <div className="display-6">{classes.count}</div>}
            </div>
          </div>
        </div>
        <div className="col-12 col-md-6 col-xl-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div className="text-secondary small">Akun</div>
              <div className="fw-semibold text-break">{profile.email}</div>
              <span className="badge text-bg-primary mt-1">Dosen</span>
            </div>
          </div>
        </div>
      </div>

      <div className="alert alert-info mb-0">
        <i className="bi bi-info-circle me-2" />
        Statistik lengkap dan manajemen kelas dibuat pada Tahap 6 dan 7.
      </div>
    </>
  )
}
