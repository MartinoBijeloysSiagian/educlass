import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState } from './DashboardParts.jsx'
import QuizFormModal from './QuizFormModal.jsx'
import QuizList from './QuizList.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useAsync } from '../hooks/useAsync.js'
import { fetchClassMeetings } from '../services/meetingService.js'
import { fetchClassQuizzes } from '../services/quizService.js'

// Tab "Kuis" di detail kelas
export default function ClassQuizzes({ classId }) {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const isLecturer = profile.role === 'dosen'
  const userId = user.id

  const task = useCallback(async () => {
    const [list, meetings] = await Promise.all([fetchClassQuizzes(classId, userId, isLecturer), fetchClassMeetings(classId)])
    return { ...list, meetings }
  }, [classId, userId, isLecturer])
  const { loading, error, data, reload } = useAsync(task)

  const [adding, setAdding] = useState(false)

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const { items, memberCount, meetings } = data
  const meetingNames = Object.fromEntries(meetings.map((m) => [m.id, `Pertemuan ${m.meeting_number}`]))

  return (
    <>
      {isLecturer && (
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div className="text-secondary small">Klik judul kuis untuk menyusun soal, mempublikasikan, dan melihat hasil.</div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
            <i className="bi bi-plus-lg me-1" />
            Tambah kuis
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <EmptyState icon="bi-patch-question">
              {isLecturer ? 'Belum ada kuis. Klik "Tambah kuis" untuk membuatnya.' : 'Dosen belum mempublikasikan kuis.'}
            </EmptyState>
          </div>
        </div>
      ) : (
        <QuizList classId={classId} items={items} memberCount={memberCount} isLecturer={isLecturer} meetingNames={meetingNames} />
      )}

      {adding && (
        <QuizFormModal
          classId={classId}
          meetings={meetings}
          onClose={() => setAdding(false)}
          onSaved={(quizId) => navigate(`/kelas/${classId}/kuis/${quizId}`)}
        />
      )}
    </>
  )
}
