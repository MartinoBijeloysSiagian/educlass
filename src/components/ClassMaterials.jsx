import { useCallback, useState } from 'react'
import { EmptyState, ErrorState, LoadingState } from './DashboardParts.jsx'
import MaterialFormModal from './MaterialFormModal.jsx'
import MaterialList from './MaterialList.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useAsync } from '../hooks/useAsync.js'
import { fetchClassMeetings } from '../services/meetingService.js'
import { fetchClassMaterials, fetchMyProgress } from '../services/materialService.js'

// Tab "Materi" di detail kelas: semua materi kelas (umum dan per pertemuan)
export default function ClassMaterials({ classId }) {
  const { user, profile } = useAuth()
  const isLecturer = profile.role === 'dosen'
  const userId = user.id

  const task = useCallback(async () => {
    const [materials, meetings, progress] = await Promise.all([
      fetchClassMaterials(classId),
      fetchClassMeetings(classId),
      isLecturer ? Promise.resolve(null) : fetchMyProgress(userId, classId),
    ])
    return { materials, meetings, progress: progress ? progress.materials : null }
  }, [classId, isLecturer, userId])
  const { loading, error, data, reload } = useAsync(task)

  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState('')

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const { materials, meetings, progress } = data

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
          <div className="text-secondary small">PDF, video, gambar, dokumen, atau tautan. Unggahan maksimal 50 MB.</div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
            <i className="bi bi-plus-lg me-1" />
            Tambah materi
          </button>
        </div>
      )}

      {materials.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState icon="bi-folder2-open">
              {isLecturer ? 'Belum ada materi. Klik "Tambah materi" untuk mengunggah.' : 'Dosen belum menambahkan materi.'}
            </EmptyState>
          </div>
        </div>
      ) : (
        <MaterialList
          classId={classId}
          materials={materials}
          meetings={meetings}
          isLecturer={isLecturer}
          userId={userId}
          progress={progress}
          showMeeting
          onChanged={(message) => {
            if (typeof message === 'string') setNotice(message)
            reload()
          }}
        />
      )}

      {adding && (
        <MaterialFormModal
          classId={classId}
          meetings={meetings}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false)
            setNotice('Materi ditambahkan.')
            reload()
          }}
        />
      )}
    </>
  )
}
