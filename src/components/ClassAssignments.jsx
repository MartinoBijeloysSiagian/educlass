import { useCallback, useState } from 'react'
import AssignmentFormModal from './AssignmentFormModal.jsx'
import AssignmentList from './AssignmentList.jsx'
import { EmptyState, ErrorState, LoadingState } from './DashboardParts.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useAsync } from '../hooks/useAsync.js'
import { fetchClassAssignments } from '../services/assignmentService.js'
import { fetchClassMeetings } from '../services/meetingService.js'

// Tab "Tugas" di detail kelas
export default function ClassAssignments({ classId }) {
  const { user, profile } = useAuth()
  const isLecturer = profile.role === 'dosen'
  const userId = user.id

  const task = useCallback(async () => {
    const [list, meetings] = await Promise.all([fetchClassAssignments(classId, userId, isLecturer), fetchClassMeetings(classId)])
    return { ...list, meetings }
  }, [classId, userId, isLecturer])
  const { loading, error, data, reload } = useAsync(task)

  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const { items, memberCount, meetings } = data
  const meetingNames = Object.fromEntries(meetings.map((m) => [m.id, `Pertemuan ${m.meeting_number}`]))

  return (
    <>
      {notice && (
        <div className="alert alert-success alert-dismissible" role="status">
          {notice}
          <button type="button" className="btn-close" aria-label="Tutup" onClick={() => setNotice('')} />
        </div>
      )}

      {isLecturer && (
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div className="text-secondary small">Klik judul tugas untuk memeriksa kiriman dan memberi nilai.</div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
            <i className="bi bi-plus-lg me-1" />
            Tambah tugas
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState icon="bi-journal-text">
              {isLecturer ? 'Belum ada tugas. Klik "Tambah tugas" untuk membuatnya.' : 'Dosen belum membuat tugas.'}
            </EmptyState>
          </div>
        </div>
      ) : (
        <AssignmentList classId={classId} items={items} memberCount={memberCount} isLecturer={isLecturer} meetingNames={meetingNames} />
      )}

      {adding && (
        <AssignmentFormModal
          classId={classId}
          meetings={meetings}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            setNotice('Tugas ditambahkan.')
            reload()
          }}
        />
      )}
    </>
  )
}
