import { useState } from 'react'
import {
  ACCEPT_ATTR,
  createFileMaterial,
  createLinkMaterial,
  updateMaterial,
  validateFile,
} from '../services/materialService.js'
import Modal from './Modal.jsx'

// initial = materi yang diedit (null untuk menambah). meetings = pilihan pertemuan [{id, meeting_number, title}]
export default function MaterialFormModal({ classId, meetings, defaultMeetingId = '', initial = null, onSaved, onClose }) {
  const editing = Boolean(initial)
  const [source, setSource] = useState('file') // file | link | video
  const [values, setValues] = useState({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    meetingId: initial ? initial.meeting_id ?? '' : defaultMeetingId,
    url: '',
  })
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const set = (field) => (event) => setValues((current) => ({ ...current, [field]: event.target.value }))

  function handleFile(event) {
    const picked = event.target.files?.[0] ?? null
    setFile(picked)
    if (picked && !values.title.trim()) {
      setValues((current) => ({ ...current, title: picked.name.replace(/\.[^.]+$/, '') }))
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    const title = values.title.trim()
    if (title.length < 3 || title.length > 200) found.title = 'Judul harus 3 sampai 200 karakter.'
    if (!editing) {
      if (source === 'file') {
        const problem = validateFile(file)
        if (problem) found.file = problem
      } else if (!/^https?:\/\/\S+$/i.test(values.url.trim())) {
        found.url = 'Tautan harus diawali http:// atau https://.'
      }
    }
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    setFormError('')
    try {
      if (editing) {
        await updateMaterial(initial.id, { title: values.title, description: values.description, meetingId: values.meetingId })
      } else if (source === 'file') {
        await createFileMaterial({ classId, meetingId: values.meetingId, title: values.title, description: values.description, file })
      } else {
        await createLinkMaterial({
          classId,
          meetingId: values.meetingId,
          title: values.title,
          description: values.description,
          url: values.url,
          isVideo: source === 'video',
        })
      }
      onSaved()
    } catch (error) {
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Ubah materi' : 'Tambah materi'}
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
            {editing ? 'Simpan perubahan' : busy ? 'Mengunggah...' : 'Tambah materi'}
          </button>
        </>
      }
    >
      {formError && <div className="alert alert-danger">{formError}</div>}

      {!editing && (
        <div className="mb-3">
          <div className="form-label">Jenis materi</div>
          <div className="btn-group w-100" role="group" aria-label="Jenis materi">
            {[
              ['file', 'bi-file-earmark-arrow-up', 'Unggah file'],
              ['video', 'bi-youtube', 'Video (tautan)'],
              ['link', 'bi-link-45deg', 'Tautan lain'],
            ].map(([key, icon, label]) => (
              <button
                key={key}
                type="button"
                className={`btn btn-sm ${source === key ? 'btn-primary' : 'btn-outline-primary'}`}
                onClick={() => setSource(key)}
                disabled={busy}
              >
                <i className={`bi ${icon} me-1`} />
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {!editing && source === 'file' && (
        <div className="mb-3">
          <label htmlFor="material-file" className="form-label">
            File
          </label>
          <input
            id="material-file"
            type="file"
            accept={ACCEPT_ATTR}
            className={`form-control ${errors.file ? 'is-invalid' : ''}`}
            onChange={handleFile}
          />
          {errors.file && <div className="invalid-feedback">{errors.file}</div>}
          <div className="form-text">PDF, MP4/WebM, gambar, Word, atau PowerPoint. Maksimal 50 MB.</div>
        </div>
      )}

      {!editing && source !== 'file' && (
        <div className="mb-3">
          <label htmlFor="material-url" className="form-label">
            {source === 'video' ? 'Tautan video (YouTube atau lainnya)' : 'Tautan'}
          </label>
          <input
            id="material-url"
            type="url"
            className={`form-control ${errors.url ? 'is-invalid' : ''}`}
            value={values.url}
            onChange={set('url')}
            placeholder="https://"
          />
          {errors.url && <div className="invalid-feedback">{errors.url}</div>}
        </div>
      )}

      <div className="mb-3">
        <label htmlFor="material-title" className="form-label">
          Judul materi
        </label>
        <input
          id="material-title"
          className={`form-control ${errors.title ? 'is-invalid' : ''}`}
          value={values.title}
          onChange={set('title')}
          maxLength={200}
        />
        {errors.title && <div className="invalid-feedback">{errors.title}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="material-desc" className="form-label">
          Keterangan <span className="text-secondary">(opsional)</span>
        </label>
        <textarea id="material-desc" className="form-control" rows={2} value={values.description} onChange={set('description')} />
      </div>

      <div>
        <label htmlFor="material-meeting" className="form-label">
          Pertemuan
        </label>
        <select id="material-meeting" className="form-select" value={values.meetingId} onChange={set('meetingId')}>
          <option value="">Materi umum kelas (tanpa pertemuan)</option>
          {meetings.map((meeting) => (
            <option key={meeting.id} value={meeting.id}>
              Pertemuan {meeting.meeting_number}: {meeting.title}
            </option>
          ))}
        </select>
      </div>
    </Modal>
  )
}
