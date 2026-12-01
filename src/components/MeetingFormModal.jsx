import { useState } from 'react'
import { createMeeting, updateMeeting } from '../services/classService.js'
import { fromInputValue, toInputValue } from '../utils/datetime.js'
import Modal from './Modal.jsx'

const NUMBERS = [1, 2, 3, 4]

// initial = pertemuan yang diedit (null untuk menambah); meetings = semua pertemuan kelas ini
export default function MeetingFormModal({ classId, meetings, initial = null, onSaved, onClose }) {
  const editing = Boolean(initial)
  const taken = new Set(meetings.filter((item) => item.id !== initial?.id).map((item) => item.meeting_number))
  const firstFree = NUMBERS.find((number) => !taken.has(number)) ?? 1

  const [values, setValues] = useState({
    meetingNumber: initial?.meeting_number ?? firstFree,
    title: initial?.title ?? '',
    objectives: initial?.learning_objectives ?? '',
    scheduledAt: toInputValue(initial?.scheduled_at),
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
    if (taken.has(Number(values.meetingNumber))) found.meetingNumber = 'Nomor pertemuan ini sudah dipakai.'
    if (values.scheduledAt && !fromInputValue(values.scheduledAt)) found.scheduledAt = 'Tanggal tidak valid.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const payload = {
      meetingNumber: Number(values.meetingNumber),
      title: values.title,
      objectives: values.objectives,
      scheduledAt: fromInputValue(values.scheduledAt),
    }
    setBusy(true)
    setFormError('')
    try {
      if (editing) await updateMeeting(initial.id, payload)
      else await createMeeting(classId, payload)
      onSaved()
    } catch (error) {
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Ubah pertemuan' : 'Tambah pertemuan'}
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
            {editing ? 'Simpan perubahan' : 'Tambah pertemuan'}
          </button>
        </>
      }
    >
      {formError && <div className="alert alert-danger">{formError}</div>}

      <div className="mb-3">
        <label htmlFor="meeting-number" className="form-label">
          Pertemuan ke-
        </label>
        <select
          id="meeting-number"
          className={`form-select ${errors.meetingNumber ? 'is-invalid' : ''}`}
          value={values.meetingNumber}
          onChange={set('meetingNumber')}
        >
          {NUMBERS.map((number) => (
            <option key={number} value={number} disabled={taken.has(number)}>
              {number}
              {taken.has(number) ? ' (sudah dipakai)' : ''}
            </option>
          ))}
        </select>
        {errors.meetingNumber && <div className="invalid-feedback">{errors.meetingNumber}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="meeting-title" className="form-label">
          Judul pertemuan
        </label>
        <input
          id="meeting-title"
          className={`form-control ${errors.title ? 'is-invalid' : ''}`}
          value={values.title}
          onChange={set('title')}
          maxLength={200}
          autoFocus
        />
        {errors.title && <div className="invalid-feedback">{errors.title}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="meeting-objectives" className="form-label">
          Tujuan pembelajaran <span className="text-secondary">(opsional)</span>
        </label>
        <textarea
          id="meeting-objectives"
          className="form-control"
          rows={3}
          value={values.objectives}
          onChange={set('objectives')}
        />
      </div>

      <div>
        <label htmlFor="meeting-date" className="form-label">
          Jadwal <span className="text-secondary">(opsional)</span>
        </label>
        <input
          id="meeting-date"
          type="datetime-local"
          className={`form-control ${errors.scheduledAt ? 'is-invalid' : ''}`}
          value={values.scheduledAt}
          onChange={set('scheduledAt')}
        />
        {errors.scheduledAt && <div className="invalid-feedback">{errors.scheduledAt}</div>}
      </div>
    </Modal>
  )
}
