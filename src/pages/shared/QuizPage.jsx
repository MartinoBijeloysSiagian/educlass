import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import { ErrorState, LoadingState } from '../../components/DashboardParts.jsx'
import QuestionManager from '../../components/QuestionManager.jsx'
import QuizFormModal from '../../components/QuizFormModal.jsx'
import QuizResults from '../../components/QuizResults.jsx'
import StudentQuizPanel from '../../components/StudentQuizPanel.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import {
  deleteQuiz,
  fetchMyQuiz,
  fetchQuizDetail,
  fetchQuizEditor,
  fetchQuizResults,
  findQuizProblem,
  setQuizPublished,
} from '../../services/quizService.js'
import { formatDateTime } from '../../utils/format.js'
import { quizWindow } from '../../utils/quizStatus.js'
import '../../styles/classes.css'
import '../../styles/materials.css'
import '../../styles/quiz.css'

function QuizDetail({ classId, quizId }) {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const isLecturer = profile.role === 'dosen'
  const userId = user.id

  const task = useCallback(async () => {
    const detail = await fetchQuizDetail(classId, quizId)
    if (!detail) return null
    if (isLecturer) {
      const [editor, results] = await Promise.all([fetchQuizEditor(quizId), fetchQuizResults(detail.quiz)])
      return { ...detail, editor, results }
    }
    return { ...detail, mine: await fetchMyQuiz(quizId, userId) }
  }, [classId, quizId, isLecturer, userId])
  const { loading, error, data, reload } = useAsync(task)

  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!data) {
    return (
      <div className="alert alert-warning">
        <strong>Kuis tidak ditemukan.</strong> Kuis mungkin sudah dihapus, belum dipublikasikan, atau Anda tidak terdaftar di
        kelas ini.
        <div className="mt-2">
          <Link to="/kelas">Kembali ke daftar kelas</Link>
        </div>
      </div>
    )
  }

  const { quiz, meetings, editor, results, mine } = data
  const meeting = meetings.find((m) => m.id === quiz.meeting_id)
  const window = quizWindow(quiz)
  const problem = isLecturer ? findQuizProblem(editor.questions) : ''

  async function handleTogglePublish() {
    setPublishing(true)
    setActionError('')
    setNotice('')
    try {
      await setQuizPublished(quiz.id, !quiz.is_published)
      setNotice(quiz.is_published ? 'Kuis ditarik dari publikasi. Mahasiswa tidak lagi melihatnya.' : 'Kuis dipublikasikan.')
      reload()
    } catch (err) {
      setActionError(err.message)
    } finally {
      setPublishing(false)
    }
  }

  return (
    <>
      <Link to={`/kelas/${classId}`} className="small text-decoration-none">
        <i className="bi bi-arrow-left me-1" />
        {quiz.class?.name || 'Kembali ke kelas'}
      </Link>

      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mt-2 mb-3">
        <div className="min-w-0">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <h1 className="h3 mb-1 class-card-title">{quiz.title}</h1>
            {isLecturer && <span className={`badge ${window.badge}`}>{window.label}</span>}
          </div>
          <div className="small text-secondary d-flex flex-wrap gap-3">
            <span>
              <i className="bi bi-hourglass-split me-1" />
              {quiz.duration_minutes ? `${quiz.duration_minutes} menit` : 'Tanpa batas waktu'}
            </span>
            <span>{quiz.max_attempts} percobaan</span>
            {quiz.open_at && <span>Dibuka {formatDateTime(quiz.open_at)}</span>}
            {quiz.close_at && <span>Ditutup {formatDateTime(quiz.close_at)}</span>}
            {meeting && (
              <Link to={`/kelas/${classId}/pertemuan/${meeting.id}`} className="text-decoration-none">
                Pertemuan {meeting.meeting_number}
              </Link>
            )}
          </div>
        </div>
        {isLecturer && (
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className={`btn btn-sm ${quiz.is_published ? 'btn-outline-secondary' : 'btn-success'}`}
              onClick={handleTogglePublish}
              disabled={publishing || (!quiz.is_published && Boolean(problem))}
              title={!quiz.is_published && problem ? problem : undefined}
            >
              {publishing && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
              <i className={`bi ${quiz.is_published ? 'bi-eye-slash' : 'bi-send'} me-1`} />
              {quiz.is_published ? 'Tarik publikasi' : 'Publikasikan'}
            </button>
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setEditing(true)}>
              <i className="bi bi-pencil me-1" />
              Ubah kuis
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
      {actionError && (
        <div className="alert alert-danger alert-dismissible" role="alert">
          {actionError}
          <button type="button" className="btn-close" aria-label="Tutup" onClick={() => setActionError('')} />
        </div>
      )}

      {quiz.description && (
        <div className="card mb-3">
          <div className="card-body">
            <h2 className="h6">Petunjuk</h2>
            <div className="pre-line mb-0">{quiz.description}</div>
          </div>
        </div>
      )}

      {isLecturer ? (
        <>
          {!quiz.is_published && (
            <div className={`alert ${problem ? 'alert-warning' : 'alert-info'} small`}>
              <i className="bi bi-info-circle me-1" />
              {problem
                ? `Kuis masih draf dan belum bisa dipublikasikan. ${problem}`
                : 'Kuis masih draf dan belum terlihat oleh mahasiswa. Klik "Publikasikan" bila soal sudah siap.'}
            </div>
          )}

          <section className="mb-4" aria-labelledby="questions-heading">
            <h2 className="h5 mb-2" id="questions-heading">
              Soal
            </h2>
            <QuestionManager
              quizId={quiz.id}
              questions={editor.questions}
              attemptCount={editor.attemptCount}
              onChanged={(message) => {
                setNotice(message)
                reload()
              }}
            />
          </section>

          <section aria-labelledby="results-heading">
            <h2 className="h5 mb-2" id="results-heading">
              Hasil mahasiswa
            </h2>
            <QuizResults rows={results} maxAttempts={quiz.max_attempts} />
          </section>
        </>
      ) : (
        <StudentQuizPanel
          quiz={quiz}
          mine={mine}
          onChanged={() => {
            setNotice('')
            reload()
          }}
        />
      )}

      {editing && (
        <QuizFormModal
          classId={classId}
          meetings={meetings}
          initial={quiz}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false)
            setNotice('Perubahan kuis disimpan.')
            reload()
          }}
        />
      )}

      {deleting && (
        <ConfirmModal
          title="Hapus kuis?"
          confirmLabel="Ya, hapus kuis"
          danger
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await deleteQuiz(quiz.id)
            navigate(`/kelas/${classId}`, { replace: true })
          }}
        >
          <p className="mb-2">
            Kuis <strong>{quiz.title}</strong> akan dihapus.
          </p>
          <p className="mb-0 text-danger">
            Semua soal, kunci jawaban, percobaan mahasiswa, dan nilai kuis ini ikut terhapus dan tidak dapat dikembalikan.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}

// key: pindah kuis selalu memulai dari keadaan bersih
export default function QuizPage() {
  const { classId, quizId } = useParams()
  return <QuizDetail key={`${classId}/${quizId}`} classId={classId} quizId={quizId} />
}
