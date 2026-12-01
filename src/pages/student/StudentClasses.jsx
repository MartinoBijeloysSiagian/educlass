import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from '../../components/DashboardParts.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { fetchStudentClasses, joinClass } from '../../services/classService.js'
import '../../styles/classes.css'

const CODE_PATTERN = /^[A-Z0-9]{4,12}$/

export default function StudentClasses() {
  const navigate = useNavigate()
  const { loading, error, data, reload } = useAsync(fetchStudentClasses)
  const [code, setCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState('')

  async function handleJoin(event) {
    event.preventDefault()
    const normalized = code.replace(/\s+/g, '').toUpperCase()
    if (!CODE_PATTERN.test(normalized)) {
      setJoinError('Kode kelas terdiri dari 4 sampai 12 huruf atau angka.')
      return
    }
    setJoining(true)
    setJoinError('')
    try {
      const classId = await joinClass(normalized)
      navigate(`/kelas/${classId}`)
    } catch (err) {
      setJoinError(err.message)
      setJoining(false)
    }
  }

  return (
    <>
      <div className="mb-4">
        <h1 className="h3 mb-1">Kelas saya</h1>
        <div className="text-secondary">Kelas yang Anda ikuti.</div>
      </div>

      <div className="card mb-4">
        <div className="card-body">
          <h2 className="h6 mb-3">
            <i className="bi bi-key me-2 text-primary" />
            Gabung dengan kode kelas
          </h2>
          <form className="row g-2" onSubmit={handleJoin} noValidate>
            <div className="col-12 col-sm">
              <label htmlFor="join-code" className="visually-hidden">
                Kode kelas
              </label>
              <input
                id="join-code"
                className={`form-control join-code ${joinError ? 'is-invalid' : ''}`}
                placeholder="Masukkan kode dari dosen"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                maxLength={12}
                autoComplete="off"
              />
              {joinError && <div className="invalid-feedback">{joinError}</div>}
            </div>
            <div className="col-12 col-sm-auto">
              <button type="submit" className="btn btn-primary w-100" disabled={joining}>
                {joining && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
                Gabung
              </button>
            </div>
          </form>
        </div>
      </div>

      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && data.length === 0 && (
        <div className="card">
          <div className="card-body">
            <EmptyState icon="bi-journal">Anda belum mengikuti kelas. Masukkan kode kelas dari dosen di atas.</EmptyState>
          </div>
        </div>
      )}

      {data && data.length > 0 && (
        <div className="row g-3">
          {data.map((item) => (
            <div className="col-12 col-md-6 col-xl-4" key={item.id}>
              <div className="card class-card h-100">
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <h2 className="h5 class-card-title mb-0">{item.name}</h2>
                    {!item.is_active && <span className="badge text-bg-secondary">Ditutup</span>}
                  </div>
                  <div className="text-secondary small mb-3">{item.semester ? `Semester ${item.semester}` : 'Semester belum diisi'}</div>
                  <div className="small mb-1">
                    <i className="bi bi-person-badge me-1 text-secondary" />
                    {item.lecturerName}
                  </div>
                  <div className="small text-secondary mb-3">
                    <i className="bi bi-calendar-event me-1" />
                    {item.meetingCount} pertemuan
                  </div>
                  <div className="mt-auto">
                    <Link className="btn btn-primary btn-sm" to={`/kelas/${item.id}`}>
                      Buka kelas
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
