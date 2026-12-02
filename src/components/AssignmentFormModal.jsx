import { useState } from 'react'
import { createAssignment, updateAssignment } from '../services/assignmentService.js'
import { fromInputValue, toInputValue } from '../utils/datetime.js'
import Modal from './Modal.jsx'

// initial = tugas yang diedit (null untuk menambah). meetings = [{id, meeting_number, title}]
export default function AssignmentFormModal({ classId, meetings, defaultMeetingId = '', initial = null, onSaved, onClose }) {
  const editing = Boolean(initial)
  const [values, setValues] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    meetingId: initial ? initial.meeting_id ?? '' : defaultMeetingId,
    dueAt: toInputValue(initial?.due_at),
    maxScore: initial ? String(Number(initial.max_score)) : '100',
    allowLate: initial?.allow_late ?? true,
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
    if (values.dueAt && !fromInputValue(values.dueAt)) found.dueAt = 'Tanggal tidak valid.'
    const max = Number(values.maxScore)
    if (!Number.isFinite(max) || max <= 0 || max > 9999) found.maxScore = 'Nilai maksimal harus lebih dari 0 dan paling besar 9999.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const payload = { ...values, dueAt: fromInputValue(values.dueAt) }
    setBusy(true)
    setFormError('')
    try {
      if (editing) await updateAssignment(initial.id, payload)
      else await createAssignment(classId, payload)
      onSaved()
    } catch (error) {
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Ubah tugas' : 'Tambah tugas'}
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
            {editing ? 'Simpan perubahan' : 'Tambah tugas'}
          </button>
        </>
      }
    >
      {formError && <div className="alert alert-danger">{formError}</div>}

      <div className="mb-3">
        <label htmlFor="asg-title" className="form-label">
          Judul tugas
        </label>
        <input
          id="asg-title"
          className={`form-control ${errors.title ? 'is-invalid' : ''}`}
          value={values.title}
          onChange={set('title')}
          maxLength={200}
          autoFocus
        />
        {errors.title && <div className="invalid-feedback">{errors.title}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="asg-desc" className="form-label">
          Petunjuk pengerjaan <span className="text-secondary">(opsional)</span>
        </label>
        <textarea id="asg-desc" className="form-control" rows={4} value={values.description} onChange={set('description')} />
      </div>

      <div className="mb-3">
        <label htmlFor="asg-meeting" className="form-label">
          Pertemuan
        </label>
        <select id="asg-meeting" className="form-select" value={values.meetingId} onChange={set('meetingId')}>
          <option value="">Tugas umum kelas (tanpa pertemuan)</option>
          {meetings.map((meeting) => (
            <option key={meeting.id} value={meeting.id}>
              Pertemuan {meeting.meeting_number}: {meeting.title}
            </option>
          ))}
        </select>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-sm-7">
          <label htmlFor="asg-due" className="form-label">
            Tenggat <span className="text-secondary">(opsional)</span>
          </label>
          <input
            id="asg-due"
            type="datetime-local"
            className={`form-control ${errors.dueAt ? 'is-invalid' : ''}`}
            value={values.dueAt}
            onChange={set('dueAt')}
          />
          {errors.dueAt && <div className="invalid-feedback">{errors.dueAt}</div>}
        </div>
        <div className="col-sm-5">
          <label htmlFor="asg-max" className="form-label">
            Nilai maksimal
          </label>
          <input
            id="asg-max"
            type="number"
            min="1"
            step="0.01"
            className={`form-control ${errors.maxScore ? 'is-invalid' : ''}`}
            value={values.maxScore}
            onChange={set('maxScore')}
          />
          {errors.maxScore && <div className="invalid-feedback">{errors.maxScore}</div>}
        </div>
      </div>

      <div className="form-check">
        <input
          id="asg-late"
          type="checkbox"
          className="form-check-input"
          checked={values.allowLate}
          onChange={(event) => setValues((current) => ({ ...current, allowLate: event.target.checked }))}
        />
        <label htmlFor="asg-late" className="form-check-label">
          Terima pengumpulan setelah tenggat (ditandai terlambat)
        </label>
        <div className="form-text">Jika dimatikan, server menolak pengumpulan setelah tenggat.</div>
      </div>
    </Modal>
  )
}
