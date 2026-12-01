import { useState } from 'react'
import { useAuth } from '../context/AuthContext.jsx'
import { createClass, updateClass } from '../services/classService.js'
import Modal from './Modal.jsx'

function validate({ name, description, semester }) {
  const errors = {}
  const trimmed = name.trim()
  if (trimmed.length < 3 || trimmed.length > 150) errors.name = 'Nama kelas harus 3 sampai 150 karakter.'
  if (description.length > 2000) errors.description = 'Deskripsi maksimal 2000 karakter.'
  if (semester.trim().length > 40) errors.semester = 'Semester maksimal 40 karakter.'
  return errors
}

// initial = kelas yang diedit (null untuk membuat kelas baru)
export default function ClassFormModal({ initial = null, onSaved, onClose }) {
  const { user } = useAuth()
  const editing = Boolean(initial)
  const [values, setValues] = useState({
    name: initial?.name ?? '',
    semester: initial?.semester ?? '',
    description: initial?.description ?? '',
    isActive: initial?.is_active ?? true,
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const set = (field) => (event) =>
    setValues((current) => ({
      ...current,
      [field]: event.target.type === 'checkbox' ? event.target.checked : event.target.value,
    }))

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    setFormError('')
    try {
      if (editing) {
        await updateClass(initial.id, values)
        onSaved({ id: initial.id })
      } else {
        const created = await createClass({ lecturerId: user.id, ...values })
        onSaved(created)
      }
    } catch (error) {
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Ubah kelas' : 'Buat kelas baru'}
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
            {editing ? 'Simpan perubahan' : 'Buat kelas'}
          </button>
        </>
      }
    >
      {formError && <div className="alert alert-danger">{formError}</div>}

      <div className="mb-3">
        <label htmlFor="class-name" className="form-label">
          Nama kelas
        </label>
        <input
          id="class-name"
          className={`form-control ${errors.name ? 'is-invalid' : ''}`}
          value={values.name}
          onChange={set('name')}
          maxLength={150}
          autoFocus
        />
        {errors.name && <div className="invalid-feedback">{errors.name}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="class-semester" className="form-label">
          Semester <span className="text-secondary">(opsional)</span>
        </label>
        <input
          id="class-semester"
          className={`form-control ${errors.semester ? 'is-invalid' : ''}`}
          value={values.semester}
          onChange={set('semester')}
          placeholder="Contoh: 2026/1"
          maxLength={40}
        />
        {errors.semester && <div className="invalid-feedback">{errors.semester}</div>}
      </div>

      <div className="mb-3">
        <label htmlFor="class-description" className="form-label">
          Deskripsi <span className="text-secondary">(opsional)</span>
        </label>
        <textarea
          id="class-description"
          className={`form-control ${errors.description ? 'is-invalid' : ''}`}
          rows={4}
          value={values.description}
          onChange={set('description')}
          maxLength={2000}
        />
        {errors.description && <div className="invalid-feedback">{errors.description}</div>}
      </div>

      {editing && (
        <div className="form-check form-switch">
          <input
            id="class-active"
            className="form-check-input"
            type="checkbox"
            role="switch"
            checked={values.isActive}
            onChange={set('isActive')}
          />
          <label htmlFor="class-active" className="form-check-label">
            Kelas aktif
          </label>
          <div className="form-text">Jika dimatikan, mahasiswa baru tidak bisa bergabung dengan kode kelas.</div>
        </div>
      )}
    </Modal>
  )
}
