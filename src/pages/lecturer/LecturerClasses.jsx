import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ClassFormModal from '../../components/ClassFormModal.jsx'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import { EmptyState, ErrorState, LoadingState } from '../../components/DashboardParts.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { deleteClass, fetchLecturerClasses } from '../../services/classService.js'
import '../../styles/classes.css'

export default function LecturerClasses() {
  const navigate = useNavigate()
  const { loading, error, data, reload } = useAsync(fetchLecturerClasses)
  const [form, setForm] = useState(null) // null | { item: kelas | null }
  const [toDelete, setToDelete] = useState(null)
  const [notice, setNotice] = useState('')

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h1 className="h3 mb-1">Kelas saya</h1>
          <div className="text-secondary">Buat kelas, bagikan kode kelas, dan kelola mahasiswa.</div>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setForm({ item: null })}>
          <i className="bi bi-plus-lg me-1" />
          Buat kelas
        </button>
      </div>

      {notice && (
        <div className="alert alert-success alert-dismissible" role="status">
          {notice}
          <button type="button" className="btn-close" aria-label="Tutup" onClick={() => setNotice('')} />
        </div>
      )}

      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && data.length === 0 && (
        <div className="card">
          <div className="card-body">
            <EmptyState icon="bi-journal-plus">Anda belum punya kelas. Klik &quot;Buat kelas&quot; untuk memulai.</EmptyState>
          </div>
        </div>
      )}

      {data && data.length > 0 && (
        <div className="row g-3">
          {data.map((item) => (
            <div className="col-12 col-md-6 col-xl-4" key={item.id}>
              <div className="card class-card h-100">
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <h2 className="h5 class-card-title mb-0">{item.name}</h2>
                    <span className={`badge ${item.is_active ? 'text-bg-success' : 'text-bg-secondary'}`}>
                      {item.is_active ? 'Aktif' : 'Ditutup'}
                    </span>
                  </div>
                  <div className="text-secondary small mb-3">{item.semester ? `Semester ${item.semester}` : 'Semester belum diisi'}</div>

                  <div className="d-flex gap-3 small text-secondary mb-3">
                    <span>
                      <i className="bi bi-people me-1" />
                      {item.memberCount} mahasiswa
                    </span>
                    <span>
                      <i className="bi bi-calendar-event me-1" />
                      {item.meetingCount} pertemuan
                    </span>
                  </div>

                  <div className="join-code-box px-3 py-2 mb-3 d-flex align-items-center justify-content-between">
                    <span className="small text-secondary">Kode kelas</span>
                    <span className="join-code">{item.join_code}</span>
                  </div>

                  <div className="mt-auto d-flex flex-wrap gap-2">
                    <Link className="btn btn-primary btn-sm" to={`/kelas/${item.id}`}>
                      Buka kelas
                    </Link>
                    <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setForm({ item })}>
                      <i className="bi bi-pencil me-1" />
                      Ubah
                    </button>
                    <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => setToDelete(item)}>
                      <i className="bi bi-trash me-1" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {form && (
        <ClassFormModal
          initial={form.item}
          onClose={() => setForm(null)}
          onSaved={(saved) => {
            if (form.item) {
              setForm(null)
              setNotice('Perubahan kelas disimpan.')
              reload()
            } else {
              navigate(`/kelas/${saved.id}`)
            }
          }}
        />
      )}

      {toDelete && (
        <ConfirmModal
          title="Hapus kelas?"
          confirmLabel="Ya, hapus kelas"
          danger
          onClose={() => setToDelete(null)}
          onConfirm={async () => {
            await deleteClass(toDelete.id)
            setToDelete(null)
            setNotice('Kelas dihapus.')
            reload()
          }}
        >
          <p className="mb-2">
            Kelas <strong>{toDelete.name}</strong> akan dihapus.
          </p>
          <p className="mb-0 text-danger">
            Semua pertemuan, materi, tugas, kuis, forum, dan nilai di kelas ini ikut terhapus dan tidak dapat
            dikembalikan.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}
