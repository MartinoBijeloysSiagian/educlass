import { useState } from 'react'
import {
  SUBMISSION_ACCEPT,
  submissionUrl,
  submitAssignment,
  validateSubmissionFile,
} from '../services/assignmentService.js'
import { isClosed, studentStatus } from '../utils/assignmentStatus.js'
import { formatDateTime } from '../utils/format.js'

// Bagian mahasiswa di halaman tugas: status, form pengumpulan, dan nilai
export default function SubmissionPanel({ assignment, userId, work, onChanged }) {
  const { submission, grade } = work
  const status = studentStatus(assignment, work)
  const locked = Boolean(grade)
  const closed = isClosed(assignment)

  const [content, setContent] = useState(submission?.content ?? '')
  const [file, setFile] = useState(null)
  const [fileKey, setFileKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fileError, setFileError] = useState('')

  async function openCurrentFile() {
    setFileError('')
    try {
      window.location.href = await submissionUrl(submission.file_path, submission.file_name)
    } catch (err) {
      setFileError(err.message)
    }
  }

  function handleFile(event) {
    const picked = event.target.files?.[0] ?? null
    const problem = validateSubmissionFile(picked)
    if (problem) {
      setError(problem)
      setFile(null)
      setFileKey((key) => key + 1)
      return
    }
    setError('')
    setFile(picked)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await submitAssignment({ assignment, userId, existing: submission, content, file })
      setFile(null)
      setFileKey((key) => key + 1)
      onChanged(submission ? 'Pengumpulan diperbarui.' : 'Tugas berhasil dikumpulkan.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="card-body">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h2 className="h5 mb-0">Pengumpulan Anda</h2>
          <span className={`badge ${status.badge}`}>{status.label}</span>
        </div>

        {submission && (
          <div className="small text-secondary mb-3">
            Dikumpulkan {formatDateTime(submission.submitted_at)}
            {submission.is_late && ' (terlambat)'}
          </div>
        )}

        {grade && (
          <div className="alert alert-success">
            <div className="fw-semibold">
              Nilai: {Number(grade.score)} dari {Number(grade.max_score)}
            </div>
            {grade.feedback && <div className="pre-line mt-1 mb-0">{grade.feedback}</div>}
            <div className="small mt-2">Tugas sudah dinilai sehingga tidak bisa diubah lagi.</div>
          </div>
        )}

        {error && <div className="alert alert-danger">{error}</div>}
        {fileError && <div className="alert alert-danger">{fileError}</div>}

        {locked ? (
          <>
            {submission?.content && (
              <div className="mb-3">
                <div className="small text-secondary">Jawaban Anda</div>
                <div className="pre-line">{submission.content}</div>
              </div>
            )}
            {submission?.file_path && (
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={openCurrentFile}>
                <i className="bi bi-download me-1" />
                {submission.file_name || 'Unduh file'}
              </button>
            )}
          </>
        ) : closed ? (
          <div className="alert alert-warning mb-0">
            Batas waktu sudah lewat dan tugas ini tidak menerima pengumpulan terlambat.
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label htmlFor="sub-content" className="form-label">
                Jawaban teks <span className="text-secondary">(opsional jika mengunggah file)</span>
              </label>
              <textarea
                id="sub-content"
                className="form-control"
                rows={6}
                value={content}
                onChange={(event) => setContent(event.target.value)}
              />
            </div>

            <div className="mb-3">
              <label htmlFor="sub-file" className="form-label">
                File <span className="text-secondary">(opsional)</span>
              </label>
              <input key={fileKey} id="sub-file" type="file" className="form-control" accept={SUBMISSION_ACCEPT} onChange={handleFile} />
              <div className="form-text">PDF, ZIP, gambar, TXT, Word, atau PowerPoint. Maksimal 10 MB.</div>
              {submission?.file_path && (
                <div className="small mt-2">
                  File saat ini:{' '}
                  <button type="button" className="btn btn-link btn-sm p-0 align-baseline" onClick={openCurrentFile}>
                    {submission.file_name || 'Unduh'}
                  </button>
                  {file ? ' (akan diganti file baru)' : ' (tetap dipakai jika Anda tidak memilih file baru)'}
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
              {submission ? 'Perbarui pengumpulan' : 'Kumpulkan tugas'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
