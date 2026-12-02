import { useRef, useState } from 'react'
import { MAX_OPTIONS, MIN_OPTIONS, saveQuestion } from '../services/quizService.js'
import Modal from './Modal.jsx'

// initial = soal yang diedit ({ id, body, points, options, correctOptionId }), null untuk soal baru
export default function QuestionFormModal({ quizId, initial = null, nextOrder, onSaved, onClose }) {
  const editing = Boolean(initial)
  const counter = useRef(0)
  const newKey = () => {
    counter.current += 1
    return `k${counter.current}`
  }

  const [body, setBody] = useState(initial?.body ?? '')
  const [points, setPoints] = useState(initial ? String(initial.points) : '1')
  // Tiap pilihan punya key lokal yang stabil; id hanya ada untuk pilihan yang sudah tersimpan
  const [options, setOptions] = useState(() => {
    if (initial) return initial.options.map((o) => ({ key: `e-${o.id}`, id: o.id, body: o.body }))
    return Array.from({ length: 4 }, () => ({ key: newKey(), id: null, body: '' }))
  })
  const [correctKey, setCorrectKey] = useState(() => {
    if (!initial || !initial.correctOptionId) return ''
    return `e-${initial.correctOptionId}`
  })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const setOptionBody = (key, value) =>
    setOptions((current) => current.map((o) => (o.key === key ? { ...o, body: value } : o)))

  function addOption() {
    if (options.length >= MAX_OPTIONS) return
    setOptions((current) => [...current, { key: newKey(), id: null, body: '' }])
  }

  function removeOption(key) {
    if (options.length <= MIN_OPTIONS) return
    setOptions((current) => current.filter((o) => o.key !== key))
    if (correctKey === key) setCorrectKey('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = {}
    if (body.trim().length === 0) found.body = 'Pertanyaan tidak boleh kosong.'
    const point = Number(points)
    if (!Number.isFinite(point) || point <= 0 || point > 100) found.points = 'Poin harus lebih dari 0 dan paling besar 100.'
    if (options.some((o) => o.body.trim() === '')) found.options = 'Semua pilihan jawaban harus diisi. Hapus pilihan yang tidak dipakai.'
    const correctIndex = options.findIndex((o) => o.key === correctKey)
    if (correctIndex < 0) found.correct = 'Pilih satu jawaban yang benar.'
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    setFormError('')
    try {
      await saveQuestion({
        quizId,
        question: initial,
        body,
        points,
        options: options.map((o) => ({ id: o.id, body: o.body })),
        correctIndex,
        nextOrder,
      })
      onSaved()
    } catch (error) {
      setFormError(error.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title={editing ? 'Ubah soal' : 'Tambah soal'}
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
            {editing ? 'Simpan perubahan' : 'Tambah soal'}
          </button>
        </>
      }
    >
      {formError && <div className="alert alert-danger">{formError}</div>}

      <div className="mb-3">
        <label htmlFor="q-body" className="form-label">
          Pertanyaan
        </label>
        <textarea
          id="q-body"
          className={`form-control ${errors.body ? 'is-invalid' : ''}`}
          rows={3}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          autoFocus
        />
        {errors.body && <div className="invalid-feedback">{errors.body}</div>}
      </div>

      <div className="mb-3" style={{ maxWidth: '10rem' }}>
        <label htmlFor="q-points" className="form-label">
          Poin
        </label>
        <input
          id="q-points"
          type="number"
          min="0.5"
          max="100"
          step="0.5"
          className={`form-control ${errors.points ? 'is-invalid' : ''}`}
          value={points}
          onChange={(event) => setPoints(event.target.value)}
        />
        {errors.points && <div className="invalid-feedback">{errors.points}</div>}
      </div>

      <fieldset className="mb-2">
        <legend className="form-label fs-6">Pilihan jawaban (pilih yang benar)</legend>
        {options.map((option, index) => (
          <div key={option.key} className="input-group mb-2">
            <div className="input-group-text">
              <input
                type="radio"
                name="q-correct"
                className="form-check-input mt-0"
                checked={correctKey === option.key}
                onChange={() => setCorrectKey(option.key)}
                aria-label={`Jawaban benar: pilihan ${index + 1}`}
              />
            </div>
            <input
              className="form-control"
              value={option.body}
              onChange={(event) => setOptionBody(option.key, event.target.value)}
              placeholder={`Pilihan ${index + 1}`}
              aria-label={`Teks pilihan ${index + 1}`}
            />
            <button
              type="button"
              className="btn btn-outline-danger"
              onClick={() => removeOption(option.key)}
              disabled={options.length <= MIN_OPTIONS}
              aria-label={`Hapus pilihan ${index + 1}`}
            >
              <i className="bi bi-x-lg" />
            </button>
          </div>
        ))}
        {errors.options && <div className="text-danger small mb-2">{errors.options}</div>}
        {errors.correct && <div className="text-danger small mb-2">{errors.correct}</div>}
        <button
          type="button"
          className="btn btn-outline-primary btn-sm"
          onClick={addOption}
          disabled={options.length >= MAX_OPTIONS}
        >
          <i className="bi bi-plus-lg me-1" />
          Tambah pilihan
        </button>
        <span className="text-secondary small ms-2">
          {options.length} dari maksimal {MAX_OPTIONS}
        </span>
      </fieldset>
    </Modal>
  )
}
