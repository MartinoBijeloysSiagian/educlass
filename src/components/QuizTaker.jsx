import { useEffect, useMemo, useRef, useState } from 'react'
import { submitQuiz } from '../services/quizService.js'
import { formatCountdown } from '../utils/quizStatus.js'
import ConfirmModal from './ConfirmModal.jsx'

// Draf jawaban disimpan di browser agar tidak hilang jika halaman dimuat ulang saat mengerjakan.
const draftKey = (attemptId) => `educlass:quiz-draft:${attemptId}`

function loadDraft(attemptId, questions) {
  try {
    const parsed = JSON.parse(localStorage.getItem(draftKey(attemptId)) || '{}')
    const valid = {}
    for (const question of questions) {
      const picked = parsed[question.id]
      if (question.options.some((option) => option.id === picked)) valid[question.id] = picked
    }
    return valid
  } catch {
    return {}
  }
}

function saveDraft(attemptId, answers) {
  try {
    localStorage.setItem(draftKey(attemptId), JSON.stringify(answers))
  } catch {
    // penyimpanan browser tidak tersedia: abaikan, jawaban tetap ada di layar
  }
}

function clearDraft(attemptId) {
  try {
    localStorage.removeItem(draftKey(attemptId))
  } catch {
    // abaikan
  }
}

// Layar mengerjakan kuis. onSubmitted({ score, max }) dipanggil setelah server menilai.
export default function QuizTaker({ quiz, attempt, questions, onSubmitted }) {
  const [answers, setAnswers] = useState(() => loadDraft(attempt.id, questions))
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const sentRef = useRef(false)

  const deadline = useMemo(
    () => (quiz.duration_minutes ? new Date(attempt.started_at).getTime() + quiz.duration_minutes * 60000 : null),
    [quiz.duration_minutes, attempt.started_at],
  )
  const remaining = deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000))
  const answered = questions.filter((q) => answers[q.id]).length

  // Detak timer tiap detik
  useEffect(() => {
    if (deadline === null) return undefined
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [deadline])

  function choose(questionId, optionId) {
    setAnswers((current) => {
      const next = { ...current, [questionId]: optionId }
      saveDraft(attempt.id, next)
      return next
    })
  }

  async function send() {
    if (sentRef.current) return
    sentRef.current = true
    setSubmitting(true)
    setError('')
    try {
      const result = await submitQuiz(attempt.id, answers)
      clearDraft(attempt.id)
      onSubmitted(result)
    } catch (problem) {
      sentRef.current = false
      setSubmitting(false)
      setError(problem.message)
      throw problem
    }
  }

  // Waktu habis: kumpulkan otomatis dengan jawaban yang ada
  useEffect(() => {
    if (remaining === 0 && !sentRef.current) {
      setConfirming(false)
      send().catch(() => {})
    }
    // send memakai answers terbaru melalui closure render ini; hanya dipicu saat remaining menjadi 0
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining])

  const urgent = remaining !== null && remaining <= 60

  return (
    <>
      <div className="quiz-bar card shadow-sm mb-3">
        <div className="card-body py-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div>
            <div className="fw-semibold text-break">{quiz.title}</div>
            <div className="small text-secondary">
              Terjawab {answered} dari {questions.length} soal
            </div>
          </div>
          {remaining !== null && (
            <div className={`quiz-timer ${urgent ? 'is-urgent' : ''}`} role="timer" aria-live={urgent ? 'polite' : 'off'}>
              <i className="bi bi-hourglass-split me-2" />
              {formatCountdown(remaining)}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
          <div className="small mt-1">Jawaban Anda masih tersimpan di layar. Coba kumpulkan lagi.</div>
        </div>
      )}

      <div className="d-flex flex-column gap-3 mb-4">
        {questions.map((question, index) => (
          <fieldset className="card quiz-question" key={question.id} disabled={submitting}>
            <div className="card-body">
              <legend className="fs-6 fw-semibold float-none w-auto mb-3">
                <span className="text-secondary small d-block">
                  Soal {index + 1} · {question.points} poin
                </span>
                <span className="pre-line">{question.body}</span>
              </legend>
              <div className="d-flex flex-column gap-2">
                {question.options.map((option) => {
                  const selected = answers[question.id] === option.id
                  return (
                    <label key={option.id} className={`quiz-option ${selected ? 'is-selected' : ''}`}>
                      <input
                        type="radio"
                        className="form-check-input me-2"
                        name={`question-${question.id}`}
                        checked={selected}
                        onChange={() => choose(question.id, option.id)}
                      />
                      <span className="pre-line">{option.body}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          </fieldset>
        ))}
      </div>

      <div className="d-flex flex-wrap align-items-center gap-3">
        <button type="button" className="btn btn-primary" onClick={() => setConfirming(true)} disabled={submitting}>
          {submitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          Kumpulkan jawaban
        </button>
        {answered < questions.length && (
          <span className="small text-secondary">{questions.length - answered} soal belum dijawab</span>
        )}
      </div>

      {confirming && (
        <ConfirmModal
          title="Kumpulkan jawaban?"
          confirmLabel="Ya, kumpulkan"
          onClose={() => setConfirming(false)}
          onConfirm={async () => {
            await send()
            setConfirming(false)
          }}
        >
          <p className="mb-2">
            Anda menjawab <strong>{answered}</strong> dari <strong>{questions.length}</strong> soal.
          </p>
          {answered < questions.length && (
            <p className="mb-2 text-danger">Soal yang belum dijawab dihitung salah.</p>
          )}
          <p className="mb-0">Setelah dikumpulkan, jawaban tidak bisa diubah pada percobaan ini.</p>
        </ConfirmModal>
      )}
    </>
  )
}
