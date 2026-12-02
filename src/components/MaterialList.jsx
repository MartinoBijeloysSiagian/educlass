import { useEffect, useState } from 'react'
import { deleteMaterial, formatBytes, setProgress, signedUrl, youtubeId } from '../services/materialService.js'
import ConfirmModal from './ConfirmModal.jsx'
import MaterialFormModal from './MaterialFormModal.jsx'
import Modal from './Modal.jsx'
import '../styles/materials.css'

const ICON = {
  pdf: 'bi-file-earmark-pdf',
  video: 'bi-play-circle',
  image: 'bi-image',
  document: 'bi-file-earmark-text',
  link: 'bi-link-45deg',
}
const KIND_LABEL = { pdf: 'PDF', video: 'Video', image: 'Gambar', document: 'Dokumen', link: 'Tautan' }

// Bisa dilihat langsung di halaman: PDF, gambar, video file, dan video YouTube
function canPreview(material) {
  if (material.file_path) return ['pdf', 'image', 'video'].includes(material.kind)
  return Boolean(material.external_url && youtubeId(material.external_url))
}

function PreviewModal({ material, onClose }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const ytId = material.external_url ? youtubeId(material.external_url) : null

  useEffect(() => {
    let active = true
    let objectUrl = null
    if (material.file_path) {
      signedUrl(material.file_path)
        .then(async (value) => {
          if (material.kind !== 'pdf') return value
          // PDF dimuat sebagai blob agar tetap tampil di dalam halaman
          const response = await fetch(value)
          if (!response.ok) throw new Error('File tidak dapat dimuat.')
          const blob = await response.blob()
          objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))
          return objectUrl
        })
        .then((value) => active && setUrl(value))
        .catch((err) => active && setError(err.message))
    }
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [material])

  let body = null
  if (error) body = <div className="alert alert-danger mb-0">{error}</div>
  else if (ytId) {
    body = (
      <iframe
        className="preview-video"
        title={material.title}
        src={`https://www.youtube-nocookie.com/embed/${ytId}`}
        allow="accelerometer; encrypted-media; picture-in-picture"
        allowFullScreen
      />
    )
  } else if (!url) {
    body = (
      <div className="text-secondary py-4 text-center">
        <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
        Menyiapkan file...
      </div>
    )
  } else if (material.kind === 'pdf') body = <iframe className="preview-frame" title={material.title} src={url} />
  else if (material.kind === 'image') body = <img className="preview-media" alt={material.title} src={url} />
  else if (material.kind === 'video') body = <video className="preview-media" controls src={url} />

  return (
    <Modal title={material.title} onClose={onClose}>
      {body}
      {material.kind === 'pdf' && material.file_path && (
        <div className="small text-secondary mt-2">Jika PDF tidak tampil, tutup jendela ini lalu klik Unduh.</div>
      )}
    </Modal>
  )
}

function MaterialRow({ material, isLecturer, done, canTrack, onToggleDone, onEdit, onDelete, onPreview, meetingLabel }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isFile = Boolean(material.file_path)

  async function download() {
    setBusy(true)
    setError('')
    try {
      window.location.href = await signedUrl(material.file_path, material.file_name || material.title)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card">
      <div className="card-body d-flex gap-3">
        <div className="material-icon" aria-hidden="true">
          <i className={`bi ${ICON[material.kind] || ICON.document}`} />
        </div>
        <div className="flex-grow-1 min-w-0">
          <h3 className="h6 mb-1 class-card-title">{material.title}</h3>
          <div className="small text-secondary mb-1">
            <span className="badge text-bg-light me-1">{KIND_LABEL[material.kind] || 'Materi'}</span>
            {isFile && material.file_size !== null && <span className="me-2">{formatBytes(material.file_size)}</span>}
            {meetingLabel && <span>{meetingLabel}</span>}
          </div>
          {material.description && <div className="small pre-line mb-2">{material.description}</div>}
          {error && <div className="small text-danger mb-2">{error}</div>}
          <div className="d-flex flex-wrap gap-2">
            {canPreview(material) && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onPreview(material)}>
                <i className={`bi ${material.kind === 'video' ? 'bi-play-fill' : 'bi-eye'} me-1`} />
                {material.kind === 'video' ? 'Tonton' : 'Buka'}
              </button>
            )}
            {isFile && (
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={download} disabled={busy}>
                <i className="bi bi-download me-1" />
                Unduh
              </button>
            )}
            {!isFile && material.external_url && !canPreview(material) && (
              <a className="btn btn-primary btn-sm" href={material.external_url} target="_blank" rel="noopener noreferrer">
                <i className="bi bi-box-arrow-up-right me-1" />
                Buka tautan
              </a>
            )}
            {canTrack && (
              <button
                type="button"
                className={`btn btn-sm ${done ? 'btn-success' : 'btn-outline-success'}`}
                onClick={() => onToggleDone(material.id, !done)}
                aria-pressed={done}
              >
                <i className={`bi ${done ? 'bi-check-circle-fill' : 'bi-circle'} me-1`} />
                {done ? 'Selesai' : 'Tandai selesai'}
              </button>
            )}
          </div>
        </div>
        {isLecturer && (
          <div className="d-flex flex-column flex-sm-row gap-1 align-self-start">
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => onEdit(material)} aria-label={`Ubah ${material.title}`}>
              <i className="bi bi-pencil" />
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => onDelete(material)} aria-label={`Hapus ${material.title}`}>
              <i className="bi bi-trash" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// materials = daftar materi. progress = Set id materi selesai (mahasiswa) atau null (dosen).
export default function MaterialList({ classId, materials, meetings, isLecturer, userId, progress, onChanged, showMeeting = false }) {
  const [previewing, setPreviewing] = useState(null)
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [trackError, setTrackError] = useState('')
  const meetingName = Object.fromEntries(meetings.map((m) => [m.id, `Pertemuan ${m.meeting_number}`]))

  async function toggleDone(id, done) {
    setTrackError('')
    try {
      await setProgress({ userId, kind: 'material', id, done })
      onChanged()
    } catch (err) {
      setTrackError(err.message)
    }
  }

  return (
    <>
      {trackError && <div className="alert alert-danger">{trackError}</div>}
      <div className="d-flex flex-column gap-3">
        {materials.map((material) => (
          <MaterialRow
            key={material.id}
            material={material}
            isLecturer={isLecturer}
            canTrack={!isLecturer && progress !== null}
            done={progress ? progress.has(material.id) : false}
            onToggleDone={toggleDone}
            onPreview={setPreviewing}
            onEdit={setEditing}
            onDelete={setDeleting}
            meetingLabel={showMeeting ? meetingName[material.meeting_id] || 'Materi umum' : ''}
          />
        ))}
      </div>

      {previewing && <PreviewModal material={previewing} onClose={() => setPreviewing(null)} />}

      {editing && (
        <MaterialFormModal
          classId={classId}
          meetings={meetings}
          initial={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            onChanged('Materi diperbarui.')
          }}
        />
      )}

      {deleting && (
        <ConfirmModal
          title="Hapus materi?"
          confirmLabel="Ya, hapus materi"
          danger
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteMaterial(deleting)
            setDeleting(null)
            onChanged('Materi dihapus.')
          }}
        >
          <p className="mb-0">
            Materi <strong>{deleting.title}</strong> akan dihapus
            {deleting.file_path ? ' beserta filenya' : ''}. Tindakan ini tidak dapat dikembalikan.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}
