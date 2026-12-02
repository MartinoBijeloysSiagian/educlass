import { useState } from 'react'
import { removeGrade, saveGrade, submissionUrl } from '../services/assignmentService.js'
import { formatDateTime } from '../utils/format.js'
import Modal from './Modal.jsx'

// row = { student, submission, grade } dari fetchReview
export default function GradeModal({ assignment, row, onSaved, onClose }) {
  const { student, submission, grade } = row
  const max = Number(assignment.max_score)
  const [score, setScore] = useState(grade ? String(Number(grade.score)) : '')
  const [feedback, setFeedback] = useState(grade?.feedback ?? '')
  const [error, setError] = useState('')
  const [scoreError, setScoreError] = useState('')
  const [busy, setBusy] = useState(false)

  async function download() {
    setError('')
    try {
      window.location.href = await submissionUrl(submission.file_path, submission.file_name)
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const value = Number(score)
    if (score.trim() === '' || !Number.isFinite(value) || value < 0 || value > max) {
      setScoreError(`Nilai harus antara 0 dan ${max}.`)
      return
    }
    setScoreError('')
    setBusy(true)
    setError('')
    try {
      await saveGrade({ assignment, studentId: student.id, score: value, feedback })
      onSaved(grade ? 'Nilai diperbarui.' : 'Nilai disimpan.')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  async function handleRemove() {
    setBusy(true)
    setError('')
    try {
      await removeGrade(assignment.id, student.id)
      onSaved('Nilai dihapus. Mahasiswa dapat memperbarui pengumpulannya lagi.')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={`Periksa: ${student.full_name || student.email}`}
      onClose={onClose}
      onSubmit={handleSubmit}
      busy={busy}
      footer={
        <>
          {grade && (
            <button type="button" className="btn btn-outline-danger me-auto" onClick={handleRemove} disabled={busy}>
              Hapus nilai
            </button>
          )}
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={busy}>
            Tutup
          </button>
          {submission && (
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
              Simpan nilai
            </button>
          )}
        </>
      }
    >
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="small text-secondary mb-3">
        {student.nim_nip ? `NIM ${student.nim_nip} · ` : ''}
        {student.email}
      </div>

      {!submission ? (
        <div className="alert alert-secondary mb-0">Mahasiswa ini belum mengumpulkan tugas, jadi belum bisa dinilai.</div>
      ) : (
        <>
          <div className="small text-secondary mb-2">
            Dikumpulkan {formatDateTime(submission.submitted_at)}
            {submission.is_late && <span className="badge text-bg-warning ms-2">Terlambat</span>}
          </div>

          {submission.content ? (
            <div className="border rounded p-3 mb-3 pre-line">{submission.content}</div>
          ) : (
            <div className="text-secondary small mb-3">Tidak ada jawaban teks.</div>
          )}

          {submission.file_path && (
            <button type="button" className="btn btn-outline-primary btn-sm mb-3" onClick={download}>
              <i className="bi bi-download me-1" />
              {submission.file_name || 'Unduh file'}
            </button>
          )}

          <div className="mb-3">
            <label htmlFor="grade-score" className="form-label">
              Nilai (0 sampai {max})
            </label>
            <input
              id="grade-score"
              type="number"
              min="0"
              max={max}
              step="0.01"
              className={`form-control ${scoreError ? 'is-invalid' : ''}`}
              value={score}
              onChange={(event) => setScore(event.target.value)}
              autoFocus
            />
            {scoreError && <div className="invalid-feedback">{scoreError}</div>}
          </div>

          <div>
            <label htmlFor="grade-feedback" className="form-label">
              Komentar <span className="text-secondary">(opsional)</span>
            </label>
            <textarea id="grade-feedback" className="form-control" rows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} />
            <div className="form-text">Setelah dinilai, kiriman mahasiswa terkunci kecuali nilainya Anda hapus.</div>
          </div>
        </>
      )}
    </Modal>
  )
}
