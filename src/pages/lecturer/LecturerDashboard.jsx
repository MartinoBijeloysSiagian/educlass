import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, LoadingState, Panel, StatCard } from '../../components/DashboardParts.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { fetchLecturerDashboard } from '../../services/dashboardService.js'
import { formatPercent, timeAgo } from '../../utils/format.js'

export default function LecturerDashboard() {
  const { profile } = useAuth()
  const { loading, error, data, reload } = useAsync(fetchLecturerDashboard)

  return (
    <>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
        <div>
          <h1 className="h3 mb-1">Halo, {profile.full_name || 'Dosen'}</h1>
          <div className="text-secondary">Ringkasan kelas dan aktivitas pembelajaran Anda.</div>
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
              <StatCard icon="bi-journal-bookmark" label="Total kelas" value={data.totals.classes} />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard icon="bi-people" label="Total mahasiswa" value={data.totals.students} />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard icon="bi-clipboard-check" label="Total tugas" value={data.totals.assignments} />
            </div>
            <div className="col-6 col-xl-3">
              <StatCard icon="bi-patch-question" label="Total kuis" value={data.totals.quizzes} />
            </div>
          </div>

          <div className="row g-3">
            <div className="col-12 col-lg-7">
              <Panel title="Aktivitas terbaru" icon="bi-activity">
                {data.activities.length === 0 ? (
                  <EmptyState icon="bi-clock-history">
                    Belum ada aktivitas. Pengumpulan tugas, kuis, dan mahasiswa baru akan muncul di sini.
                  </EmptyState>
                ) : (
                  <ul className="list-unstyled mb-0">
                    {data.activities.map((item) => (
                      <li key={item.id} className="activity-item">
                        <i className={`bi ${item.icon} activity-icon`} />
                        <div className="flex-grow-1 min-w-0">
                          <div>
                            {item.text}
                            {item.late && <span className="badge text-bg-warning ms-2">Terlambat</span>}
                          </div>
                          <div className="text-secondary small">
                            {item.detail} · {timeAgo(item.at)}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="col-12 col-lg-5">
              <Panel title="Rekap nilai per kelas" icon="bi-bar-chart">
                {data.recap.length === 0 ? (
                  <EmptyState icon="bi-bar-chart">
                    Belum ada kelas. <Link to="/kelas">Buat kelas pertama Anda</Link>.
                  </EmptyState>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Kelas</th>
                          <th className="text-end">Nilai masuk</th>
                          <th className="text-end">Rata-rata</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recap.map((row) => (
                          <tr key={row.id}>
                            <td>{row.name}</td>
                            <td className="text-end">{row.total}</td>
                            <td className="text-end fw-semibold">{formatPercent(row.average)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </>
  )
}
