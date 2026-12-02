import { useState } from 'react'
import { beginQuiz, fetchAttemptReview } from '../services/quizService.js'
import { formatDateTime } from '../utils/format.js'
import { percentOf, quizWindow, studentQuizState } from '../utils/quizStatus.js'
import QuizTaker from './QuizTaker.jsx'

const ATTEMPT_STATUS = {
  in_progress: { label: 'Sedang dikerjakan', badge: 'text-bg-warning' },
  submitted: { label: 'Selesai', badge: 'text-bg-success' },
}

// Bagian mahasiswa di halaman kuis: ringkasan, mulai/lanjut mengerjakan, hasil, dan pembahasan
export default function StudentQuizPanel({ quiz, mine, onChanged }) {
  const [mode, setMode] = useState('overview') // overview | taking | result
  const [session, setSession] = useState(null) // { attempt, questions }
  const [result, setResult] = useState(null) // { score, max }
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')
  const [review, setReview] = useState(null) // null | { loading, error, items }

  const state = studentQuizState(quiz, mine.attempts, mine.grade)
  const window = quizWindow(quiz)

  async function handleStart() {
    setStarting(true)
    setError('')
    try {
      setSession(await beginQuiz(quiz.id))
      setMode('taking')
    } catch (problem) {
      setError(problem.message)
      onChanged() // percobaan lama mungkin baru ditutup server; muat ulang ringkasan
    } finally {
      setStarting(false)
    }
  }

  async function handleReview() {
    const attempt = state.lastSubmitted
    if (!attempt) return
    setReview({ loading: true, error: '', items: [] })
    try {
      setReview({ loading: false, error: '', items: await fetchAttemptReview(attempt.id, quiz.id) })
    } catch (problem) {
      setReview({ loading: false, error: problem.message, items: [] })
    }
  }

  if (mode === 'taking' && session) {
    return (
      <QuizTaker
        quiz={quiz}
        attempt={session.attempt}
        questions={session.questions}
        onSubmitted={(outcome) => {
          setResult(outcome)
          setSession(null)
          setMode('result')
          onChanged()
        }}
      />
    )
  }

  if (mode === 'result' && result) {
    const percent = percentOf(result.score, result.max)
    return (
      <div className="card">
        <div className="card-body text-center py-5">
          <i className="bi bi-check-circle-fill text-success fs-1" />
          <h2 className="h4 mt-3">Jawaban terkumpul</h2>
          <div className="display-5 fw-semibold">
            {result.score}
            <span className="text-secondary fs-4"> / {result.max}</span>
          </div>
          <div className="text-secondary mb-4">{percent}% benar</div>
          <button type="button" className="btn btn-primary" onClick={() => setMode('overview')}>
            Kembali ke ringkasan kuis
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="card mb-3">
        <div className="card-body">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <h2 className="h5 mb-0">Ringkasan</h2>
            <span className={`badge ${state.status.badge}`}>{state.status.label}</span>
          </div>

          <dl className="row mb-3 small">
            <dt className="col-sm-4 text-secondary fw-normal">Durasi</dt>
            <dd className="col-sm-8">{quiz.duration_minutes ? `${quiz.duration_minutes} menit` : 'Tanpa batas waktu'}</dd>
            <dt className="col-sm-4 text-secondary fw-normal">Dibuka</dt>
            <dd className="col-sm-8">{quiz.open_at ? formatDateTime(quiz.open_at) : 'Sudah dibuka'}</dd>
            <dt className="col-sm-4 text-secondary fw-normal">Ditutup</dt>
            <dd className="col-sm-8">{quiz.close_at ? formatDateTime(quiz.close_at) : 'Tanpa batas penutupan'}</dd>
            <dt className="col-sm-4 text-secondary fw-normal">Percobaan</dt>
            <dd className="col-sm-8">
              {mine.attempts.length} dari {quiz.max_attempts} dipakai
              {quiz.max_attempts > 1 && ' · nilai terbaik yang dipakai'}
            </dd>
            {state.best && (
              <>
                <dt className="col-sm-4 text-secondary fw-normal">Nilai terbaik</dt>
                <dd className="col-sm-8 fw-semibold">
                  {Number(state.best.score)}/{Number(state.best.max_score)} ({state.bestPercent}%)
                </dd>
              </>
            )}
          </dl>

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          {state.canStart ? (
            <button type="button" className="btn btn-primary" onClick={handleStart} disabled={starting}>
              {starting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
              <i className="bi bi-play-fill me-1" />
              {state.resume ? 'Lanjutkan kuis' : 'Mulai kuis'}
            </button>
          ) : (
            <div className="text-secondary">
              <i className="bi bi-lock me-1" />
              {state.reason || `Kuis ${window.label.toLowerCase()}.`}
            </div>
          )}
          {state.canStart && quiz.duration_minutes && !state.resume && (
            <div className="form-text mt-2">
              Waktu {quiz.duration_minutes} menit mulai berjalan saat Anda menekan tombol dan tidak bisa dijeda.
            </div>
          )}
        </div>
      </div>

      {mine.attempts.length > 0 && (
        <div className="card mb-3">
          <div className="card-body">
            <h2 className="h6">Riwayat percobaan</h2>
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Mulai</th>
                    <th>Status</th>
                    <th className="text-end">Nilai</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.attempts.map((attempt, index) => {
                    const status = ATTEMPT_STATUS[attempt.status]
                    return (
                      <tr key={attempt.id}>
                        <td>{index + 1}</td>
                        <td className="small">{formatDateTime(attempt.started_at)}</td>
                        <td>
                          <span className={`badge ${status.badge}`}>{status.label}</span>
                        </td>
                        <td className="text-end">
                          {attempt.status === 'submitted' ? `${Number(attempt.score)}/${Number(attempt.max_score)}` : '-'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {state.reviewAllowed && (
        <div className="card">
          <div className="card-body">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div>
                <h2 className="h6 mb-0">Pembahasan</h2>
                <div className="small text-secondary">Jawaban Anda pada percobaan terakhir, ditandai benar atau salah.</div>
              </div>
              {!review && (
                <button type="button" className="btn btn-outline-primary btn-sm" onClick={handleReview}>
                  Lihat pembahasan
                </button>
              )}
            </div>

            {review?.loading && <div className="text-secondary small mt-3">Memuat...</div>}
            {review?.error && <div className="alert alert-danger mt-3 mb-0">{review.error}</div>}
            {review && !review.loading && !review.error && (
              <div className="d-flex flex-column gap-3 mt-3">
                {review.items.map((item, index) => {
                  const picked = item.answer?.selected_option_id
                  const correct = Boolean(item.answer?.is_correct)
                  return (
                    <div key={item.id} className={`quiz-review ${correct ? 'is-correct' : 'is-wrong'}`}>
                      <div className="d-flex justify-content-between gap-2">
                        <div className="fw-semibold pre-line">
                          {index + 1}. {item.body}
                        </div>
                        <span className={`badge ${correct ? 'text-bg-success' : 'text-bg-danger'}`}>
                          {correct ? 'Benar' : 'Salah'}
                        </span>
                      </div>
                      <ul className="list-unstyled small mb-0 mt-2">
                        {item.options.map((option) => (
                          <li key={option.id} className={option.id === picked ? 'fw-semibold' : 'text-secondary'}>
                            <i className={`bi ${option.id === picked ? 'bi-record-circle-fill' : 'bi-circle'} me-2`} aria-hidden="true" />
                            {option.body}
                            {option.id === picked && <span className="ms-2">(jawaban Anda)</span>}
                          </li>
                        ))}
                      </ul>
                      {!picked && <div className="small text-secondary mt-1">Tidak dijawab.</div>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
