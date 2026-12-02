import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AssignmentFormModal from '../../components/AssignmentFormModal.jsx'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import { ErrorState, LoadingState } from '../../components/DashboardParts.jsx'
import GradeModal from '../../components/GradeModal.jsx'
import SubmissionPanel from '../../components/SubmissionPanel.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { deleteAssignment, fetchAssignmentDetail, fetchMyWork, fetchReview } from '../../services/assignmentService.js'
import { formatDateTime } from '../../utils/format.js'
import '../../styles/classes.css'
import '../../styles/materials.css'

function rowStatus(row) {
  if (row.grade) return { label: `Dinilai ${Number(row.grade.score)}/${Number(row.grade.max_score)}`, badge: 'text-bg-success' }
  if (row.submission) {
    return row.submission.is_late
      ? { label: 'Terlambat', badge: 'text-bg-warning' }
      : { label: 'Dikumpulkan', badge: 'text-bg-primary' }
  }
  return { label: 'Belum mengumpulkan', badge: 'text-bg-secondary' }
}

function AssignmentDetail({ classId, assignmentId }) {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const isLecturer = profile.role === 'dosen'
  const userId = user.id

  const task = useCallback(async () => {
    const detail = await fetchAssignmentDetail(classId, assignmentId)
    if (!detail) return null
    if (isLecturer) return { ...detail, review: await fetchReview(detail.assignment) }
    return { ...detail, work: await fetchMyWork(assignmentId, userId) }
  }, [classId, assignmentId, isLecturer, userId])
  const { loading, error, data, reload } = useAsync(task)

  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [gradingId, setGradingId] = useState(null)
  const [notice, setNotice] = useState('')

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!data) {
    return (
      <div className="alert alert-warning">
        <strong>Tugas tidak ditemukan.</strong> Tugas mungkin sudah dihapus, atau Anda tidak terdaftar di kelas ini.
        <div className="mt-2">
          <Link to="/kelas">Kembali ke daftar kelas</Link>
        </div>
      </div>
    )
  }

  const { assignment, meetings, review, work } = data
  const meeting = meetings.find((m) => m.id === assignment.meeting_id)
  const gradingRow = review?.find((row) => row.student.id === gradingId) || null
  const submitted = review ? review.filter((row) => row.submission).length : 0
  const graded = review ? review.filter((row) => row.grade).length : 0

  return (
    <>
      <Link to={`/kelas/${classId}`} className="small text-decoration-none">
        <i className="bi bi-arrow-left me-1" />
        {assignment.class?.name || 'Kembali ke kelas'}
      </Link>

      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mt-2 mb-3">
        <div className="min-w-0">
          <h1 className="h3 mb-1 class-card-title">{assignment.title}</h1>
          <div className="small text-secondary d-flex flex-wrap gap-3">
            <span>
              <i className="bi bi-calendar-event me-1" />
              {assignment.due_at ? `Tenggat ${formatDateTime(assignment.due_at)}` : 'Tanpa tenggat'}
            </span>
            <span>Nilai maksimal {Number(assignment.max_score)}</span>
            {meeting && (
              <Link to={`/kelas/${classId}/pertemuan/${meeting.id}`} className="text-decoration-none">
                Pertemuan {meeting.meeting_number}
              </Link>
            )}
            <span>{assignment.allow_late ? 'Boleh terlambat' : 'Tidak menerima terlambat'}</span>
          </div>
        </div>
        {isLecturer && (
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setEditing(true)}>
              <i className="bi bi-pencil me-1" />
              Ubah tugas
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => setDeleting(true)}>
              <i className="bi bi-trash me-1" />
              Hapus
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="alert alert-success alert-dismissible" role="status">
          {notice}
          <button type="button" className="btn-close" aria-label="Tutup" onClick={() => setNotice('')} />
        </div>
      )}

      {assignment.description && (
        <div className="card mb-3">
          <div className="card-body">
            <h2 className="h6">Petunjuk pengerjaan</h2>
            <div className="pre-line mb-0">{assignment.description}</div>
          </div>
        </div>
      )}

      {isLecturer ? (
        <div className="card">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <h2 className="h5 mb-0">Kiriman mahasiswa</h2>
              <div className="small text-secondary">
                {submitted} dari {review.length} terkumpul · {graded} dinilai
              </div>
            </div>
            {review.length === 0 ? (
              <div className="text-secondary small">Belum ada mahasiswa di kelas ini. Bagikan kode kelas agar mereka bergabung.</div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Mahasiswa</th>
                      <th>Status</th>
                      <th>Dikumpulkan</th>
                      <th className="text-end">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {review.map((row) => {
                      const status = rowStatus(row)
                      return (
                        <tr key={row.student.id}>
                          <td>
                            <div className="fw-semibold">{row.student.full_name || row.student.email}</div>
                            {row.student.nim_nip && <div className="small text-secondary">{row.student.nim_nip}</div>}
                          </td>
                          <td>
                            <span className={`badge ${status.badge}`}>{status.label}</span>
                          </td>
                          <td className="small text-secondary">{row.submission ? formatDateTime(row.submission.submitted_at) : '-'}</td>
                          <td className="text-end">
                            <button
                              type="button"
                              className={`btn btn-sm ${row.submission && !row.grade ? 'btn-primary' : 'btn-outline-primary'}`}
                              onClick={() => setGradingId(row.student.id)}
                            >
                              {row.grade ? 'Lihat / ubah nilai' : row.submission ? 'Periksa dan nilai' : 'Lihat'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <SubmissionPanel
          assignment={assignment}
          userId={userId}
          work={work}
          onChanged={(message) => {
            setNotice(message)
            reload()
          }}
        />
      )}

      {editing && (
        <AssignmentFormModal
          classId={classId}
          meetings={meetings}
          initial={assignment}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            setNotice('Perubahan tugas disimpan.')
            reload()
          }}
        />
      )}

      {deleting && (
        <ConfirmModal
          title="Hapus tugas?"
          confirmLabel="Ya, hapus tugas"
          danger
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await deleteAssignment(assignment)
            navigate(`/kelas/${classId}`, { replace: true })
          }}
        >
          <p className="mb-2">
            Tugas <strong>{assignment.title}</strong> akan dihapus.
          </p>
          <p className="mb-0 text-danger">Semua kiriman mahasiswa, file, dan nilai tugas ini ikut terhapus dan tidak dapat dikembalikan.</p>
        </ConfirmModal>
      )}

      {gradingRow && (
        <GradeModal
          assignment={assignment}
          row={gradingRow}
          onClose={() => setGradingId(null)}
          onSaved={(message) => {
            setGradingId(null)
            setNotice(message)
            reload()
          }}
        />
      )}
    </>
  )
}

// key: pindah tugas selalu memulai dari keadaan bersih
export default function AssignmentPage() {
  const { classId, assignmentId } = useParams()
  return <AssignmentDetail key={`${classId}/${assignmentId}`} classId={classId} assignmentId={assignmentId} />
}
