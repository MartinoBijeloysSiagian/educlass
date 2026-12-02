import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ClassFormModal from '../../components/ClassFormModal.jsx'
import ClassAssignments from '../../components/ClassAssignments.jsx'
import ClassQuizzes from '../../components/ClassQuizzes.jsx'
import ClassMaterials from '../../components/ClassMaterials.jsx'
import ClassMembers from '../../components/ClassMembers.jsx'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import { EmptyState, ErrorState, LoadingState } from '../../components/DashboardParts.jsx'
import MeetingFormModal from '../../components/MeetingFormModal.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { deleteClass, deleteMeeting, fetchClassDetail, regenerateClassCode } from '../../services/classService.js'
import { formatDateTime } from '../../utils/format.js'
import '../../styles/classes.css'

const MAX_MEETINGS = 4

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  }
}

function ClassDetail({ classId }) {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const isLecturer = profile.role === 'dosen'

  const task = useCallback(() => fetchClassDetail(classId), [classId])
  const { loading, error, data, reload } = useAsync(task)

  const [tab, setTab] = useState('meetings')
  const [editingClass, setEditingClass] = useState(false)
  const [deletingClass, setDeletingClass] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [meetingForm, setMeetingForm] = useState(null) // null | { item: pertemuan | null }
  const [meetingToDelete, setMeetingToDelete] = useState(null)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState('')

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!data) {
    return (
      <div className="alert alert-warning">
        <strong>Kelas tidak ditemukan.</strong> Kelas mungkin sudah dihapus, atau Anda tidak terdaftar di kelas ini.
        <div className="mt-2">
          <Link to="/kelas">Kembali ke daftar kelas</Link>
        </div>
      </div>
    )
  }

  const { cls, meetings } = data

  async function handleCopy() {
    const ok = await copyText(cls.join_code)
    setCopied(ok)
    if (ok) setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <Link to="/kelas" className="small text-decoration-none">
        <i className="bi bi-arrow-left me-1" />
        Semua kelas
      </Link>

      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mt-2 mb-3">
        <div className="min-w-0">
          <h1 className="h3 mb-1 class-card-title">{cls.name}</h1>
          <div className="d-flex flex-wrap align-items-center gap-2 text-secondary">
            {cls.semester && <span>Semester {cls.semester}</span>}
            {!isLecturer && (
              <span>
                <i className="bi bi-person-badge me-1" />
                {cls.lecturer?.full_name || 'Dosen'}
              </span>
            )}
            <span className={`badge ${cls.is_active ? 'text-bg-success' : 'text-bg-secondary'}`}>
              {cls.is_active ? 'Aktif' : 'Ditutup'}
            </span>
          </div>
        </div>
        {isLecturer && (
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setEditingClass(true)}>
              <i className="bi bi-pencil me-1" />
              Ubah kelas
            </button>
            <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => setDeletingClass(true)}>
              <i className="bi bi-trash me-1" />
              Hapus
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="alert alert-success alert-dismissible" role="status">
          {notice}
          <button type="button" className="btn-close" aria-label="Tutup" onClick={() => setNotice('')} />
        </div>
      )}

      {cls.description && <p className="pre-line">{cls.description}</p>}

      {isLecturer && (
        <div className="join-code-box p-3 mb-4 d-flex flex-wrap align-items-center gap-3">
          <div>
            <div className="small text-secondary">Kode kelas (bagikan ke mahasiswa)</div>
            <div className="join-code fs-3 lh-1 mt-1">{cls.join_code}</div>
          </div>
          <div className="ms-auto d-flex gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={handleCopy}>
              <i className={`bi ${copied ? 'bi-check2' : 'bi-clipboard'} me-1`} />
              {copied ? 'Tersalin' : 'Salin'}
            </button>
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setRegenerating(true)}>
              <i className="bi bi-arrow-repeat me-1" />
              Buat kode baru
            </button>
          </div>
        </div>
      )}

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'meetings' ? 'active' : ''}`}
            onClick={() => setTab('meetings')}
          >
            Pertemuan <span className="badge text-bg-light">{meetings.length}</span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'materials' ? 'active' : ''}`}
            onClick={() => setTab('materials')}
          >
            Materi
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'assignments' ? 'active' : ''}`}
            onClick={() => setTab('assignments')}
          >
            Tugas
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'quizzes' ? 'active' : ''}`}
            onClick={() => setTab('quizzes')}
          >
            Kuis
          </button>
        </li>
        {isLecturer && (
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === 'members' ? 'active' : ''}`}
              onClick={() => setTab('members')}
            >
              Mahasiswa
            </button>
          </li>
        )}
      </ul>

      {tab === 'meetings' && (
        <>
          {isLecturer && (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div className="text-secondary small">Disarankan 3 sampai 4 pertemuan (maksimal {MAX_MEETINGS}).</div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setMeetingForm({ item: null })}
                disabled={meetings.length >= MAX_MEETINGS}
              >
                <i className="bi bi-plus-lg me-1" />
                Tambah pertemuan
              </button>
            </div>
          )}

          {meetings.length === 0 ? (
            <div className="card">
              <div className="card-body">
                <EmptyState icon="bi-calendar-plus">
                  {isLecturer
                    ? 'Belum ada pertemuan. Klik "Tambah pertemuan" untuk menyusun jadwal kelas.'
                    : 'Dosen belum menambahkan pertemuan.'}
                </EmptyState>
              </div>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {meetings.map((meeting) => (
                <div className="card" key={meeting.id}>
                  <div className="card-body d-flex gap-3">
                    <div className="meeting-number" aria-hidden="true">
                      {meeting.meeting_number}
                    </div>
                    <div className="flex-grow-1 min-w-0">
                      <div className="text-secondary small">Pertemuan {meeting.meeting_number}</div>
                      <h2 className="h6 mb-1 class-card-title">
                        <Link to={`/kelas/${cls.id}/pertemuan/${meeting.id}`} className="text-decoration-none">
                          {meeting.title}
                        </Link>
                      </h2>
                      <div className="small text-secondary mb-2">
                        <i className="bi bi-clock me-1" />
                        {meeting.scheduled_at ? formatDateTime(meeting.scheduled_at) : 'Jadwal belum ditentukan'}
                      </div>
                      {meeting.learning_objectives && (
                        <div className="small pre-line">
                          <strong>Tujuan: </strong>
                          {meeting.learning_objectives}
                        </div>
                      )}
                      <Link
                        to={`/kelas/${cls.id}/pertemuan/${meeting.id}`}
                        className="btn btn-outline-primary btn-sm mt-3"
                      >
                        <i className="bi bi-signpost-split me-1" />
                        Alur dan materi
                      </Link>
                    </div>
                    {isLecturer && (
                      <div className="d-flex flex-column flex-sm-row gap-1 align-self-start">
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => setMeetingForm({ item: meeting })}
                          aria-label={`Ubah pertemuan ${meeting.meeting_number}`}
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setMeetingToDelete(meeting)}
                          aria-label={`Hapus pertemuan ${meeting.meeting_number}`}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'materials' && <ClassMaterials classId={cls.id} />}

      {tab === 'assignments' && <ClassAssignments classId={cls.id} />}

      {tab === 'quizzes' && <ClassQuizzes classId={cls.id} />}

      {tab === 'members' && isLecturer && <ClassMembers classId={cls.id} joinCode={cls.join_code} />}

      {editingClass && (
        <ClassFormModal
          initial={cls}
          onClose={() => setEditingClass(false)}
          onSaved={() => {
            setEditingClass(false)
            setNotice('Perubahan kelas disimpan.')
            reload()
          }}
        />
      )}

      {deletingClass && (
        <ConfirmModal
          title="Hapus kelas?"
          confirmLabel="Ya, hapus kelas"
          danger
          onClose={() => setDeletingClass(false)}
          onConfirm={async () => {
            await deleteClass(cls.id)
            navigate('/kelas', { replace: true })
          }}
        >
          <p className="mb-2">
            Kelas <strong>{cls.name}</strong> akan dihapus.
          </p>
          <p className="mb-0 text-danger">
            Semua pertemuan, materi, tugas, kuis, forum, dan nilai di kelas ini ikut terhapus dan tidak dapat
            dikembalikan.
          </p>
        </ConfirmModal>
      )}

      {regenerating && (
        <ConfirmModal
          title="Buat kode kelas baru?"
          confirmLabel="Ya, buat kode baru"
          onClose={() => setRegenerating(false)}
          onConfirm={async () => {
            await regenerateClassCode(cls.id)
            setRegenerating(false)
            setNotice('Kode kelas diganti. Kode lama tidak berlaku lagi.')
            reload()
          }}
        >
          <p className="mb-0">
            Kode lama <span className="join-code">{cls.join_code}</span> tidak bisa dipakai lagi untuk bergabung.
            Mahasiswa yang sudah bergabung tidak terpengaruh.
          </p>
        </ConfirmModal>
      )}

      {meetingForm && (
        <MeetingFormModal
          classId={cls.id}
          meetings={meetings}
          initial={meetingForm.item}
          onClose={() => setMeetingForm(null)}
          onSaved={() => {
            setNotice(meetingForm.item ? 'Pertemuan diperbarui.' : 'Pertemuan ditambahkan.')
            setMeetingForm(null)
            reload()
          }}
        />
      )}

      {meetingToDelete && (
        <ConfirmModal
          title="Hapus pertemuan?"
          confirmLabel="Ya, hapus pertemuan"
          danger
          onClose={() => setMeetingToDelete(null)}
          onConfirm={async () => {
            await deleteMeeting(meetingToDelete.id)
            setMeetingToDelete(null)
            setNotice('Pertemuan dihapus.')
            reload()
          }}
        >
          <p className="mb-2">
            Pertemuan {meetingToDelete.meeting_number}: <strong>{meetingToDelete.title}</strong> akan dihapus.
          </p>
          <p className="mb-0 text-danger">
            Aktivitas pertemuan ikut terhapus. Materi, tugas, kuis, dan forum tetap ada di kelas, tetapi tidak lagi
            terkait pertemuan ini.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}

// key={classId}: pindah kelas selalu memulai dari keadaan bersih
export default function ClassDetailPage() {
  const { classId } = useParams()
  return <ClassDetail key={classId} classId={classId} />
}
