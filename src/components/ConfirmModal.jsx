import { useState } from 'react'
import Modal from './Modal.jsx'

// Dialog konfirmasi untuk tindakan yang tidak bisa dibatalkan.
// onConfirm boleh async; jika melempar error, pesannya tampil di dialog.
export default function ConfirmModal({
  title,
  children,
  confirmLabel = 'Ya, lanjutkan',
  danger = false,
  onConfirm,
  onClose,
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleConfirm() {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(err.message || 'Terjadi kesalahan.')
      setBusy(false)
    }
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-outline-secondary" onClick={onClose} disabled={busy}>
            Batal
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={handleConfirm}
            disabled={busy}
          >
            {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      {error && <div className="alert alert-danger">{error}</div>}
      {children}
    </Modal>
  )
}
