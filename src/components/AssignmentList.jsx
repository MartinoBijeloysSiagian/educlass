import { Link } from 'react-router-dom'
import { formatDateTime } from '../utils/format.js'
import { studentStatus } from '../utils/assignmentStatus.js'

// items dari fetchClassAssignments. Dosen melihat jumlah terkumpul, mahasiswa melihat statusnya.
export default function AssignmentList({ classId, items, memberCount, isLecturer, meetingNames = {} }) {
  return (
    <div className="d-flex flex-column gap-3">
      {items.map((item) => {
        const status = isLecturer ? null : studentStatus(item, item.mine)
        return (
          <div className="card" key={item.id}>
            <div className="card-body d-flex flex-wrap gap-3 align-items-start">
              <div className="material-icon" aria-hidden="true">
                <i className="bi bi-journal-text" />
              </div>
              <div className="flex-grow-1 min-w-0">
                <h3 className="h6 mb-1 class-card-title">
                  <Link to={`/kelas/${classId}/tugas/${item.id}`} className="text-decoration-none">
                    {item.title}
                  </Link>
                </h3>
                <div className="small text-secondary">
                  <span className="me-3">
                    <i className="bi bi-calendar-event me-1" />
                    {item.due_at ? `Tenggat ${formatDateTime(item.due_at)}` : 'Tanpa tenggat'}
                  </span>
                  <span className="me-3">Nilai maks. {Number(item.max_score)}</span>
                  {item.meeting_id && meetingNames[item.meeting_id] && <span>{meetingNames[item.meeting_id]}</span>}
                </div>
              </div>
              <div className="text-end">
                {isLecturer ? (
                  <div className="small">
                    <div className="fw-semibold">
                      {item.stats.submitted} dari {memberCount} terkumpul
                    </div>
                    <div className="text-secondary">{item.stats.graded} dinilai</div>
                  </div>
                ) : (
                  <span className={`badge ${status.badge}`}>{status.label}</span>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
