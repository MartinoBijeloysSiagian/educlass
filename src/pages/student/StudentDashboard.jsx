import { useAuth } from '../../context/AuthContext.jsx'
import { useCount } from '../../hooks/useCount.js'

export default function StudentDashboard() {
  const { profile } = useAuth()
  const memberships = useCount('class_members')

  return (
    <>
      <h1 className="h3 mb-1">Halo, {profile.full_name || 'Mahasiswa'}</h1>
      <p className="text-secondary">Dashboard Mahasiswa</p>

      <div className="row g-3 mb-4">
        <div className="col-12 col-md-6 col-xl-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div className="text-secondary small">Kelas yang diikuti</div>
              {memberships.loading && <div className="spinner-border spinner-border-sm mt-2" />}
              {memberships.error && <div className="text-danger small mt-2">{memberships.error}</div>}
              {!memberships.loading && !memberships.error && (
                <div className="display-6">{memberships.count}</div>
              )}
            </div>
          </div>
        </div>
        <div className="col-12 col-md-6 col-xl-4">
          <div className="card stat-card h-100">
            <div className="card-body">
              <div className="text-secondary small">Akun</div>
              <div className="fw-semibold text-break">{profile.email}</div>
              {profile.nim_nip && <div className="small text-secondary">NIM: {profile.nim_nip}</div>}
              <span className="badge text-bg-secondary mt-1">Mahasiswa</span>
            </div>
          </div>
        </div>
      </div>

      <div className="alert alert-info mb-0">
        <i className="bi bi-info-circle me-2" />
        Bergabung ke kelas dengan kode kelas dan dashboard lengkap dibuat pada Tahap 6 dan 7.
      </div>
    </>
  )
}
