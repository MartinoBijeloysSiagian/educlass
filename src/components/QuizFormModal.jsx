import { useState } from 'react'
import { createQuiz, updateQuiz } from '../services/quizService.js'
import { fromInputValue, toInputValue } from '../utils/datetime.js'
import Modal from './Modal.jsx'

// initial = kuis yang diedit (null untuk menambah). meetings = [{id, meeting_number, title}].
// onSaved(quizId) dipanggil setelah berhasil.
export default function QuizFormModal({ classId, meetings, defaultMeetingId = '', initial = null, onSaved, onClose }) {
  const editing = Boolean(initial)
  const [values, setValues] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    meetingId: initial ? initial.meeting_id ?? '' : defaultMeetingId,
    durationMinutes: initial?.duration_minutes ? String(initial.duration_minutes) : '',
    maxAttempts: initial ? String(initial.max_attempts) : '1',
    openAt: toInputValue(initial?.open_at),
    closeAt: toInputValue(initial?.close_at),
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }))

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    const title = values.title.trim()
    if (title.length < 3 || title.length > 200) found.title = 'Judul harus 3 sampai 200 karakter.'

    const duration = values.durationMinutes.trim()
    if (duration !== '' && !(Number.isInteger(Number(duration)) && Number(duration) >= 1 && Number(duration) <= 600)) {
      found.durationMinutes = 'Durasi harus bilangan bulat 1 sampai 600 menit, atau dikosongkan.'
    }
    const attempts = Number(values.maxAttempts)
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10) {
      found.maxAttempts = 'Batas percobaan harus 1 sampai 10.'
    }
    const openAt = fromInputValue(values.openAt)
    const closeAt = fromInputValue(values.closeAt)
    if (values.openAt && !openAt) found.openAt = 'Tanggal tidak valid.'
    if (values.closeAt && !closeAt) found.closeAt = 'Tanggal tidak valid.'
    if (openAt && closeAt && new Date(closeAt) <= new Date(openAt)) {
      found.closeAt = 'Waktu tutup harus setelah waktu buka.'
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const payload = { ...values, openAt, closeAt }
    setBusy(true)
    setFormError('')
    try {
      if (editing) {
        await updateQuiz(initial.id, payload)
        onSaved(initial.id)
      } else {
        onSaved(await createQuiz(classId, payload))
      }
    } catch (error) {
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Ubah kuis' : 'Tambah kuis'}
      onClose={onClose}
      onSubmit={handleSubmit}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {editing ? 'Simpan perubahan' : 'Buat kuis'}
          </button>
        </>
      }
    >
      {formError && <div className="alert alert-danger">{formError}</div>}
      {!editing && (
        <div className="alert alert-info small">
          Kuis baru berstatus <strong>draf</strong>. Tambahkan soal di halaman kuis, lalu publikasikan agar mahasiswa bisa
          mengerjakannya.
        </div>
      )}

      <div className="mb-3">
        <label htmlFor="quiz-title" className="form-label">
          Judul kuis
        </label>
        <input
          id="quiz-title"
          className={`form-control ${errors.title ? 'is-invalid' : ''}`}
          value={values.title}
          onChange={set('title')}
          maxLength={200}
          autoFocus
        />
        {errors.title && <div className="invalid-feedback">{errors.title}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="quiz-desc" className="form-label">
          Petunjuk <span className="text-secondary">(opsional)</span>
        </label>
        <textarea id="quiz-desc" className="form-control" rows={3} value={values.description} onChange={set('description')} />
      </div>

      <div className="mb-3">
        <label htmlFor="quiz-meeting" className="form-label">
          Pertemuan
        </label>
        <select id="quiz-meeting" className="form-select" value={values.meetingId} onChange={set('meetingId')}>
          <option value="">Kuis umum kelas (tanpa pertemuan)</option>
          {meetings.map((meeting) => (
            <option key={meeting.id} value={meeting.id}>
              Pertemuan {meeting.meeting_number}: {meeting.title}
            </option>
          ))}
        </select>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-sm-6">
          <label htmlFor="quiz-duration" className="form-label">
            Durasi (menit) <span className="text-secondary">(opsional)</span>
          </label>
          <input
            id="quiz-duration"
            type="number"
            min="1"
            max="600"
            step="1"
            className={`form-control ${errors.durationMinutes ? 'is-invalid' : ''}`}
            value={values.durationMinutes}
            onChange={set('durationMinutes')}
            placeholder="Tanpa batas waktu"
          />
          {errors.durationMinutes && <div className="invalid-feedback">{errors.durationMinutes}</div>}
        </div>
        <div className="col-sm-6">
          <label htmlFor="quiz-attempts" className="form-label">
            Batas percobaan
          </label>
          <input
            id="quiz-attempts"
            type="number"
            min="1"
            max="10"
            step="1"
            className={`form-control ${errors.maxAttempts ? 'is-invalid' : ''}`}
            value={values.maxAttempts}
            onChange={set('maxAttempts')}
          />
          {errors.maxAttempts ? (
            <div className="invalid-feedback">{errors.maxAttempts}</div>
          ) : (
            <div className="form-text">Nilai terbaik yang dipakai.</div>
          )}
        </div>
      </div>

      <div className="row g-3">
        <div className="col-sm-6">
          <label htmlFor="quiz-open" className="form-label">
            Dibuka <span className="text-secondary">(opsional)</span>
          </label>
          <input
            id="quiz-open"
            type="datetime-local"
            className={`form-control ${errors.openAt ? 'is-invalid' : ''}`}
            value={values.openAt}
            onChange={set('openAt')}
          />
          {errors.openAt && <div className="invalid-feedback">{errors.openAt}</div>}
        </div>
        <div className="col-sm-6">
          <label htmlFor="quiz-close" className="form-label">
            Ditutup <span className="text-secondary">(opsional)</span>
          </label>
          <input
            id="quiz-close"
            type="datetime-local"
            className={`form-control ${errors.closeAt ? 'is-invalid' : ''}`}
            value={values.closeAt}
            onChange={set('closeAt')}
          />
          {errors.closeAt && <div className="invalid-feedback">{errors.closeAt}</div>}
        </div>
      </div>
    </Modal>
  )
}
