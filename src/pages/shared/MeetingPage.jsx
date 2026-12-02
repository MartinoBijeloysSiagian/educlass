import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ActivityFormModal from '../../components/ActivityFormModal.jsx'
import AssignmentFormModal from '../../components/AssignmentFormModal.jsx'
import AssignmentList from '../../components/AssignmentList.jsx'
import ConfirmModal from '../../components/ConfirmModal.jsx'
import { EmptyState, ErrorState, LoadingState } from '../../components/DashboardParts.jsx'
import MaterialFormModal from '../../components/MaterialFormModal.jsx'
import MaterialList from '../../components/MaterialList.jsx'
import QuizFormModal from '../../components/QuizFormModal.jsx'
import QuizList from '../../components/QuizList.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { fetchClassAssignments } from '../../services/assignmentService.js'
import { fetchClassQuizzes } from '../../services/quizService.js'
import { deleteActivity, fetchMeetingDetail } from '../../services/meetingService.js'
import { fetchMyProgress, setProgress } from '../../services/materialService.js'
import { formatDateTime } from '../../utils/format.js'
import { MODE_BADGE, MODE_LABEL } from '../../utils/modes.js'
import '../../styles/classes.css'
import '../../styles/materials.css'

const isUrl = (text) => /^https?:\/\/\S+$/i.test(text || '')

function MeetingDetail({ classId, meetingId }) {
  const { user, profile } = useAuth()
  const isLecturer = profile.role === 'dosen'
  const userId = user.id

  const task = useCallback(async () => {
    const detail = await fetchMeetingDetail(classId, meetingId)
    if (!detail) return null
    const progress = isLecturer ? null : await fetchMyProgress(userId, classId)
    const list = await fetchClassAssignments(classId, userId, isLecturer)
    const quizList = await fetchClassQuizzes(classId, userId, isLecturer)
    return {
      ...detail,
      progress,
      assignments: list.items.filter((item) => item.meeting_id === meetingId),
      memberCount: list.memberCount,
      quizzes: quizList.items.filter((item) => item.meeting_id === meetingId),
      quizMemberCount: quizList.memberCount,
    }
  }, [classId, meetingId, isLecturer, userId])
  const { loading, error, data, reload } = useAsync(task)

  const [activityForm, setActivityForm] = useState(null) // null | { item }
  const [activityToDelete, setActivityToDelete] = useState(null)
  const [materialForm, setMaterialForm] = useState(false)
  const [assignmentForm, setAssignmentForm] = useState(false)
  const [quizForm, setQuizForm] = useState(false)
  const [notice, setNotice] = useState('')
  const [trackError, setTrackError] = useState('')

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!data) {
    return (
      <div className="alert alert-warning">
        <strong>Pertemuan tidak ditemukan.</strong> Pertemuan mungkin sudah dihapus, atau Anda tidak terdaftar di kelas ini.
        <div className="mt-2">
          <Link to="/kelas">Kembali ke daftar kelas</Link>
        </div>
      </div>
    )
  }

  const { meeting, activities, materials, progress, assignments, memberCount, quizzes, quizMemberCount } = data
  const meetingOption = [{ id: meeting.id, meeting_number: meeting.meeting_number, title: meeting.title }]
  const nextOrder = activities.reduce((max, item) => Math.max(max, item.sort_order), 0) + 1

  const doneActivities = progress ? progress.activities : null
  const doneMaterials = progress ? progress.materials : null
  const total = activities.length + materials.length
  const done = progress
    ? activities.filter((a) => doneActivities.has(a.id)).length + materials.filter((m) => doneMaterials.has(m.id)).length
    : 0
  const percent = total > 0 ? Math.round((done / total) * 100) : 0

  const modeCount = Object.keys(MODE_LABEL).map((mode) => ({
    mode,
    count: activities.filter((a) => a.mode === mode).length,
  }))

  async function toggleActivity(id, value) {
    setTrackError('')
    try {
      await setProgress({ userId, kind: 'activity', id, done: value })
      reload()
    } catch (err) {
      setTrackError(err.message)
    }
  }

  function afterChange(message) {
    if (typeof message === 'string') setNotice(message)
    reload()
  }

  return (
    <>
      <Link to={`/kelas/${classId}`} className="small text-decoration-none">
        <i className="bi bi-arrow-left me-1" />
        {meeting.class?.name || 'Kembali ke kelas'}
      </Link>

      <div className="d-flex gap-3 align-items-start mt-2 mb-3">
        <div className="meeting-number" aria-hidden="true">
          {meeting.meeting_number}
        </div>
        <div className="min-w-0">
          <div className="text-secondary small">Pertemuan {meeting.meeting_number}</div>
          <h1 className="h3 mb-1 class-card-title">{meeting.title}</h1>
          <div className="text-secondary small">
            <i className="bi bi-clock me-1" />
            {meeting.scheduled_at ? formatDateTime(meeting.scheduled_at) : 'Jadwal belum ditentukan'}
          </div>
        </div>
      </div>

      {notice && (
        <div className="alert alert-success alert-dismissible" role="status">
          {notice}
          <button type="button" className="btn-close" aria-label="Tutup" onClick={() => setNotice('')} />
        </div>
      )}
      {trackError && <div className="alert alert-danger">{trackError}</div>}

      {meeting.learning_objectives && (
        <div className="card mb-3">
          <div className="card-body">
            <h2 className="h6">Tujuan pembelajaran</h2>
            <div className="pre-line mb-0">{meeting.learning_objectives}</div>
          </div>
        </div>
      )}

      {!isLecturer && total > 0 && (
        <div className="card mb-3">
          <div className="card-body">
            <div className="d-flex justify-content-between small mb-1">
              <span className="fw-semibold">Progres pertemuan ini</span>
              <span className="text-secondary">
                {done} dari {total} selesai
              </span>
            </div>
            <div className="progress" role="progressbar" aria-valuenow={percent} aria-valuemin="0" aria-valuemax="100">
              <div className="progress-bar" style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
      )}

      <section className="mb-4" aria-labelledby="flow-heading">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <h2 className="h5 mb-0" id="flow-heading">
            Alur pembelajaran
          </h2>
          {isLecturer && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setActivityForm({ item: null })}>
              <i className="bi bi-plus-lg me-1" />
              Tambah aktivitas
            </button>
          )}
        </div>

        <div className="d-flex flex-wrap gap-2 mb-3">
          {modeCount.map(({ mode, count }) => (
            <span key={mode} className={`badge ${MODE_BADGE[mode]}`}>
              {MODE_LABEL[mode]}: {count}
            </span>
          ))}
        </div>

        {activities.length === 0 ? (
          <div className="card">
            <div className="card-body">
              <EmptyState icon="bi-signpost-split">
                {isLecturer
                  ? 'Belum ada aktivitas. Tambahkan kegiatan online synchronous, asynchronous, dan tatap muka untuk pertemuan ini.'
                  : 'Dosen belum menyusun alur pembelajaran untuk pertemuan ini.'}
              </EmptyState>
            </div>
          </div>
        ) : (
          <ol className="flow-list">
            {activities.map((activity) => {
              const finished = doneActivities ? doneActivities.has(activity.id) : false
              return (
                <li key={activity.id} className={`flow-item ${finished ? 'is-done' : ''}`}>
                  <div className="d-flex gap-2 align-items-start">
                    <div className="flex-grow-1 min-w-0">
                      <span className={`badge ${MODE_BADGE[activity.mode]} mb-1`}>{MODE_LABEL[activity.mode]}</span>
                      <h3 className="h6 mb-1 class-card-title">{activity.title}</h3>
                      <div className="small text-secondary mb-1">
                        {activity.starts_at && (
                          <span className="me-3">
                            <i className="bi bi-clock me-1" />
                            {formatDateTime(activity.starts_at)}
                          </span>
                        )}
                        {activity.duration_minutes && (
                          <span className="me-3">
                            <i className="bi bi-hourglass-split me-1" />
                            {activity.duration_minutes} menit
                          </span>
                        )}
                        {activity.location && !isUrl(activity.location) && (
                          <span>
                            <i className="bi bi-geo-alt me-1" />
                            {activity.location}
                          </span>
                        )}
                      </div>
                      {activity.description && <div className="small pre-line mb-2">{activity.description}</div>}
                      <div className="d-flex flex-wrap gap-2">
                        {isUrl(activity.location) && (
                          <a className="btn btn-primary btn-sm" href={activity.location} target="_blank" rel="noopener noreferrer">
                            <i className="bi bi-camera-video me-1" />
                            Buka tautan pertemuan
                          </a>
                        )}
                        {!isLecturer && (
                          <button
                            type="button"
                            className={`btn btn-sm ${finished ? 'btn-success' : 'btn-outline-success'}`}
                            onClick={() => toggleActivity(activity.id, !finished)}
                            aria-pressed={finished}
                          >
                            <i className={`bi ${finished ? 'bi-check-circle-fill' : 'bi-circle'} me-1`} />
                            {finished ? 'Selesai' : 'Tandai selesai'}
                          </button>
                        )}
                      </div>
                    </div>
                    {isLecturer && (
                      <div className="d-flex flex-column flex-sm-row gap-1">
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => setActivityForm({ item: activity })}
                          aria-label={`Ubah ${activity.title}`}
                        >
                          <i className="bi bi-pencil" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => setActivityToDelete(activity)}
                          aria-label={`Hapus ${activity.title}`}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <section className="mb-4" aria-labelledby="materials-heading">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <h2 className="h5 mb-0" id="materials-heading">
            Materi pertemuan
          </h2>
          {isLecturer && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setMaterialForm(true)}>
              <i className="bi bi-plus-lg me-1" />
              Tambah materi
            </button>
          )}
        </div>
        {materials.length === 0 ? (
          <div className="card">
            <div className="card-body">
              <EmptyState icon="bi-folder2-open">
                {isLecturer ? 'Belum ada materi. Klik "Tambah materi" untuk mengunggah.' : 'Belum ada materi untuk pertemuan ini.'}
              </EmptyState>
            </div>
          </div>
        ) : (
          <MaterialList
            classId={classId}
            materials={materials}
            meetings={meetingOption}
            isLecturer={isLecturer}
            userId={userId}
            progress={doneMaterials}
            onChanged={afterChange}
          />
        )}
      </section>

      <section className="mb-4" aria-labelledby="assignments-heading">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <h2 className="h5 mb-0" id="assignments-heading">
            Tugas pertemuan
          </h2>
          {isLecturer && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setAssignmentForm(true)}>
              <i className="bi bi-plus-lg me-1" />
              Tambah tugas
            </button>
          )}
        </div>
        {assignments.length === 0 ? (
          <div className="card">
            <div className="card-body">
              <EmptyState icon="bi-journal-text">
                {isLecturer ? 'Belum ada tugas. Klik "Tambah tugas" untuk membuatnya.' : 'Belum ada tugas untuk pertemuan ini.'}
              </EmptyState>
            </div>
          </div>
        ) : (
          <AssignmentList classId={classId} items={assignments} memberCount={memberCount} isLecturer={isLecturer} />
        )}
      </section>

      <section aria-labelledby="quizzes-heading">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <h2 className="h5 mb-0" id="quizzes-heading">
            Kuis pertemuan
          </h2>
          {isLecturer && (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setQuizForm(true)}>
              <i className="bi bi-plus-lg me-1" />
              Tambah kuis
            </button>
          )}
        </div>
        {quizzes.length === 0 ? (
          <div className="card">
            <div className="card-body">
              <EmptyState icon="bi-patch-question">
                {isLecturer ? 'Belum ada kuis. Klik "Tambah kuis" untuk membuatnya.' : 'Belum ada kuis untuk pertemuan ini.'}
              </EmptyState>
            </div>
          </div>
        ) : (
          <QuizList classId={classId} items={quizzes} memberCount={quizMemberCount} isLecturer={isLecturer} />
        )}
      </section>

      {activityForm && (
        <ActivityFormModal
          meetingId={meeting.id}
          nextOrder={nextOrder}
          initial={activityForm.item}
          onClose={() => setActivityForm(null)}
          onSaved={() => {
            setNotice(activityForm.item ? 'Aktivitas diperbarui.' : 'Aktivitas ditambahkan.')
            setActivityForm(null)
            reload()
          }}
        />
      )}

      {activityToDelete && (
        <ConfirmModal
          title="Hapus aktivitas?"
          confirmLabel="Ya, hapus aktivitas"
          danger
          onClose={() => setActivityToDelete(null)}
          onConfirm={async () => {
            await deleteActivity(activityToDelete.id)
            setActivityToDelete(null)
            setNotice('Aktivitas dihapus.')
            reload()
          }}
        >
          <p className="mb-0">
            Aktivitas <strong>{activityToDelete.title}</strong> akan dihapus, termasuk tanda selesai dari mahasiswa.
          </p>
        </ConfirmModal>
      )}

      {materialForm && (
        <MaterialFormModal
          classId={classId}
          meetings={meetingOption}
          defaultMeetingId={meeting.id}
          onClose={() => setMaterialForm(false)}
          onSaved={() => {
            setMaterialForm(false)
            setNotice('Materi ditambahkan.')
            reload()
          }}
        />
      )}
      {quizForm && (
        <QuizFormModal
          classId={classId}
          meetings={meetingOption}
          defaultMeetingId={meeting.id}
          onClose={() => setQuizForm(false)}
          onSaved={() => {
            setQuizForm(false)
            setNotice('Kuis dibuat sebagai draf. Buka kuis dari daftar untuk menyusun soal.')
            reload()
          }}
        />
      )}
      {assignmentForm && (
        <AssignmentFormModal
          classId={classId}
          meetings={meetingOption}
          defaultMeetingId={meeting.id}
          onClose={() => setAssignmentForm(false)}
          onSaved={() => {
            setAssignmentForm(false)
            setNotice('Tugas ditambahkan.')
            reload()
          }}
        />
      )}
    </>
  )
}

// key: pindah pertemuan selalu memulai dari keadaan bersih
export default function MeetingPage() {
  const { classId, meetingId } = useParams()
  return <MeetingDetail key={`${classId}/${meetingId}`} classId={classId} meetingId={meetingId} />
}
