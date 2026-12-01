import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState, Panel, StatCard } from '../../components/DashboardParts.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { fetchStudentDashboard } from '../../services/dashboardService.js'
import { formatDateTime, formatPercent, formatScore, timeAgo } from '../../utils/format.js'
import { MODE_BADGE, MODE_LABEL } from '../../utils/modes.js'

export default function StudentDashboard() {
  const { profile } = useAuth()
  const { loading, error, data, reload } = useAsync(fetchStudentDashboard)

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h1 className="h3 mb-1">Halo, {profile.full_name || 'Mahasiswa'}</h1>
          <div className="text-secondary">Ringkasan pembelajaran Anda.</div>
        </div>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={reload} disabled={loading}>
          <i className="bi bi-arrow-clockwise me-1" />
          Muat ulang
        </button>
      </div>

      {loading && !data && <LoadingState />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-xl-3">
              <StatCard icon="bi-journal-bookmark" label="Kelas diikuti" value={data.classes.length} />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="bi-clipboard-x"
                label="Tugas belum dikerjakan"
                value={data.pendingAssignments.length}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard
                icon="bi-patch-check"
                label="Rata-rata nilai kuis"
                value={formatPercent(data.quizAverage)}
                hint={data.quizGrades.length > 0 ? `${data.quizGrades.length} kuis` : undefined}
              />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard icon="bi-graph-up-arrow" label="Progres belajar" value={formatPercent(data.overallProgress)} />
            </div>
          </div>

          <div className="row g-3 mb-3">
            <div className="col-12 col-lg-6">
              <Panel title="Jadwal pembelajaran" icon="bi-calendar-event">
                {data.schedule.length === 0 ? (
                  <EmptyState icon="bi-calendar-x">Belum ada jadwal yang akan datang.</EmptyState>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {data.schedule.map((item) => (
                      <li key={item.id} className="activity-item">
                        <i className="bi bi-calendar-check activity-icon" />
                        <div className="flex-grow-1 min-w-0">
                          <div className="fw-semibold">{item.title}</div>
                          <div className="text-secondary small">
                            {formatDateTime(item.at)}
                            {item.location ? ` · ${item.location}` : ''}
                            {item.className ? ` · ${item.className}` : ''}
                          </div>
                          {item.mode && (
                            <span className={`badge ${MODE_BADGE[item.mode]} mt-1`}>{MODE_LABEL[item.mode]}</span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="col-12 col-lg-6">
              <Panel title="Tugas yang belum dikerjakan" icon="bi-clipboard-check">
                {data.pendingAssignments.length === 0 ? (
                  <EmptyState icon="bi-emoji-smile">Tidak ada tugas yang tertunda.</EmptyState>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {data.pendingAssignments.slice(0, 6).map((item) => (
                      <li key={item.id} className="activity-item">
                        <i className="bi bi-file-earmark-text activity-icon" />
                        <div className="flex-grow-1 min-w-0">
                          <div className="fw-semibold">{item.title}</div>
                          <div className="text-secondary small">
                            {item.className}
                            {item.dueAt ? ` · Tenggat ${formatDateTime(item.dueAt)}` : ' · Tanpa tenggat'}
                          </div>
                        </div>
                        {item.overdue && (
                          <span className={`badge ${item.allowLate ? 'text-bg-warning' : 'text-bg-danger'}`}>
                            {item.allowLate ? 'Terlambat' : 'Ditutup'}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-12 col-lg-4">
              <Panel title="Pengumuman terbaru" icon="bi-megaphone">
                {data.announcements.length === 0 ? (
                  <EmptyState icon="bi-megaphone">Belum ada pengumuman.</EmptyState>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {data.announcements.map((item) => (
                      <li key={item.id} className="mb-3">
                        <div className="fw-semibold">{item.title}</div>
                        <div className="small text-break">{item.body}</div>
                        <div className="text-secondary small">
                          {item.class?.name} · {timeAgo(item.created_at)}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="col-12 col-lg-4">
              <Panel title="Nilai kuis" icon="bi-patch-check">
                {data.quizGrades.length === 0 ? (
                  <EmptyState icon="bi-patch-question">Belum ada nilai kuis.</EmptyState>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {data.quizGrades.slice(0, 6).map((item) => (
                      <li key={item.id} className="d-flex justify-content-between gap-2 mb-2">
                        <div className="min-w-0">
                          <div>{item.title}</div>
                          <div className="text-secondary small">{timeAgo(item.graded_at)}</div>
                        </div>
                        <span className="fw-semibold text-nowrap">{formatScore(item.score, item.max_score)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="col-12 col-lg-4">
              <Panel title="Progres per kelas" icon="bi-graph-up-arrow">
                {data.classProgress.length === 0 ? (
                  <EmptyState icon="bi-journal">
                    Anda belum mengikuti kelas. <Link to="/kelas">Gabung dengan kode kelas</Link>.
                  </EmptyState>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {data.classProgress.map((item) => (
                      <li key={item.id} className="mb-3">
                        <div className="d-flex justify-content-between small mb-1">
                          <span className="text-break">{item.name}</span>
                          <span className="text-secondary text-nowrap ms-2">
                            {item.done}/{item.total}
                          </span>
                        </div>
                        <div
                          className="progress"
                          role="progressbar"
                          aria-label={`Progres ${item.name}`}
                          aria-valuenow={Math.round(item.percent ?? 0)}
                          aria-valuemin="0"
                          aria-valuemax="100"
                        >
                          <div className="progress-bar" style={{ width: `${item.percent ?? 0}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </>
  )
}
