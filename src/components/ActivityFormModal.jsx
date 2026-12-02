import { useState } from 'react'
import { createActivity, updateActivity } from '../services/meetingService.js'
import { MODE_LABEL } from '../utils/modes.js'
import { fromInputValue, toInputValue } from '../utils/datetime.js'
import Modal from './Modal.jsx'

const HINT = {
  synchronous: 'Contoh: kuliah via Zoom atau Google Meet pada jam yang sama.',
  asynchronous: 'Contoh: membaca materi, menonton video, atau mengerjakan latihan kapan saja sebelum tenggat.',
  face_to_face: 'Contoh: diskusi kelompok dan praktik di ruang kelas.',
}

export default function ActivityFormModal({ meetingId, nextOrder, initial = null, onSaved, onClose }) {
  const editing = Boolean(initial)
  const [values, setValues] = useState({
    mode: initial?.mode ?? 'synchronous',
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    startsAt: toInputValue(initial?.starts_at),
    duration: initial?.duration_minutes ?? '',
    location: initial?.location ?? '',
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }))
  const needsPlace = values.mode !== 'asynchronous'

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    const title = values.title.trim()
    if (title.length < 3 || title.length > 200) found.title = 'Judul harus 3 sampai 200 karakter.'
    if (values.startsAt && !fromInputValue(values.startsAt)) found.startsAt = 'Tanggal tidak valid.'
    if (values.duration !== '' && (!Number.isInteger(Number(values.duration)) || Number(values.duration) <= 0)) {
      found.duration = 'Durasi harus bilangan bulat lebih dari 0.'
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    const payload = { ...values, startsAt: fromInputValue(values.startsAt) }
    setBusy(true)
    setFormError('')
    try {
      if (editing) await updateActivity(initial.id, payload)
      else await createActivity(meetingId, payload, nextOrder)
      onSaved()
    } catch (error) {
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Ubah aktivitas' : 'Tambah aktivitas'}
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
            {editing ? 'Simpan perubahan' : 'Tambah aktivitas'}
          </button>
        </>
      }
    >
      {formError && <div className="alert alert-danger">{formError}</div>}

      <div className="mb-3">
        <label htmlFor="act-mode" className="form-label">
          Jenis aktivitas
        </label>
        <select id="act-mode" className="form-select" value={values.mode} onChange={set('mode')}>
          {Object.entries(MODE_LABEL).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <div className="form-text">{HINT[values.mode]}</div>
      </div>

      <div className="mb-3">
        <label htmlFor="act-title" className="form-label">
          Judul aktivitas
        </label>
        <input
          id="act-title"
          className={`form-control ${errors.title ? 'is-invalid' : ''}`}
          value={values.title}
          onChange={set('title')}
          maxLength={200}
          autoFocus
        />
        {errors.title && <div className="invalid-feedback">{errors.title}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="act-desc" className="form-label">
          Petunjuk kegiatan <span className="text-secondary">(opsional)</span>
        </label>
        <textarea id="act-desc" className="form-control" rows={3} value={values.description} onChange={set('description')} />
      </div>

      <div className="row g-3">
        <div className="col-sm-7">
          <label htmlFor="act-start" className="form-label">
            Waktu mulai <span className="text-secondary">(opsional)</span>
          </label>
          <input
            id="act-start"
            type="datetime-local"
            className={`form-control ${errors.startsAt ? 'is-invalid' : ''}`}
            value={values.startsAt}
            onChange={set('startsAt')}
          />
          {errors.startsAt && <div className="invalid-feedback">{errors.startsAt}</div>}
        </div>
        <div className="col-sm-5">
          <label htmlFor="act-duration" className="form-label">
            Durasi (menit)
          </label>
          <input
            id="act-duration"
            type="number"
            min="1"
            className={`form-control ${errors.duration ? 'is-invalid' : ''}`}
            value={values.duration}
            onChange={set('duration')}
          />
          {errors.duration && <div className="invalid-feedback">{errors.duration}</div>}
        </div>
      </div>

      {needsPlace && (
        <div className="mt-3">
          <label htmlFor="act-location" className="form-label">
            {values.mode === 'synchronous' ? 'Tautan pertemuan online' : 'Ruang atau lokasi'}{' '}
            <span className="text-secondary">(opsional)</span>
          </label>
          <input
            id="act-location"
            className="form-control"
            value={values.location}
            onChange={set('location')}
            placeholder={values.mode === 'synchronous' ? 'https://meet.google.com/...' : 'Ruang A-201'}
          />
        </div>
      )}
    </Modal>
  )
}
