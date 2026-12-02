import { Link } from 'react-router-dom'
import { formatDateTime } from '../utils/format.js'
import { quizWindow, studentQuizState } from '../utils/quizStatus.js'

// items dari fetchClassQuizzes. Dosen melihat status publikasi dan jumlah pengerja, mahasiswa melihat statusnya.
export default function QuizList({ classId, items, memberCount, isLecturer, meetingNames = {} }) {
  return (
    <div className="d-flex flex-column gap-3">
      {items.map((item) => {
        const state = isLecturer ? null : studentQuizState(item, item.mine.attempts, item.mine.grade)
        const window = quizWindow(item)
        return (
          <div className="card" key={item.id}>
            <div className="card-body d-flex flex-wrap gap-3 align-items-start">
              <div className="material-icon" aria-hidden="true">
                <i className="bi bi-patch-question" />
              </div>
              <div className="flex-grow-1 min-w-0">
                <h3 className="h6 mb-1 class-card-title">
                  <Link to={`/kelas/${classId}/kuis/${item.id}`} className="text-decoration-none">
                    {item.title}
                  </Link>
                </h3>
                <div className="small text-secondary">
                  <span className="me-3">
                    <i className="bi bi-hourglass-split me-1" />
                    {item.duration_minutes ? `${item.duration_minutes} menit` : 'Tanpa batas waktu'}
                  </span>
                  <span className="me-3">
                    {item.max_attempts} {item.max_attempts > 1 ? 'percobaan' : 'percobaan'}
                  </span>
                  {item.close_at && (
                    <span className="me-3">
                      <i className="bi bi-calendar-event me-1" />
                      Ditutup {formatDateTime(item.close_at)}
                    </span>
                  )}
                  {item.meeting_id && meetingNames[item.meeting_id] && <span>{meetingNames[item.meeting_id]}</span>}
                </div>
              </div>
              <div className="text-end">
                {isLecturer ? (
                  <div className="small">
                    <span className={`badge ${window.badge} mb-1`}>{window.label}</span>
                    <div className="fw-semibold">
                      {item.stats.students} dari {memberCount} mengerjakan
                    </div>
                    <div className="text-secondary">{item.questionCount} soal</div>
                  </div>
                ) : (
                  <span className={`badge ${state.status.badge}`}>{state.status.label}</span>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
