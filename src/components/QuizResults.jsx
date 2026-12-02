import { EmptyState } from './DashboardParts.jsx'
import { formatDateTime } from '../utils/format.js'
import { percentOf } from '../utils/quizStatus.js'

function rowStatus(row) {
  if (row.inProgress) return { label: 'Sedang mengerjakan', badge: 'text-bg-warning' }
  if (row.submitted > 0) return { label: 'Selesai', badge: 'text-bg-success' }
  return { label: 'Belum mengerjakan', badge: 'text-bg-secondary' }
}

// Rekap hasil kuis untuk dosen: satu baris per mahasiswa di kelas
export default function QuizResults({ rows, maxAttempts }) {
  if (rows.length === 0) {
    return (
      <div className="card">
        <div className="card-body">
          <EmptyState icon="bi-people">Belum ada mahasiswa di kelas ini. Bagikan kode kelas agar mereka bergabung.</EmptyState>
        </div>
      </div>
    )
  }

  const finished = rows.filter((row) => row.submitted > 0)
  const graded = rows.filter((row) => row.grade)
  const average =
    graded.length > 0
      ? graded.reduce((sum, row) => sum + percentOf(row.grade.score, row.grade.max_score), 0) / graded.length
      : null

  return (
    <div className="card">
      <div className="card-body">
        <div className="small text-secondary mb-3">
          {finished.length} dari {rows.length} mahasiswa sudah mengerjakan
          {average !== null && <> · rata-rata nilai terbaik {Math.round(average)}%</>}
        </div>
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>Mahasiswa</th>
                <th>Status</th>
                <th className="text-end">Percobaan</th>
                <th className="text-end">Nilai terbaik</th>
                <th>Terakhir</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const status = rowStatus(row)
                return (
                  <tr key={row.student.id}>
                    <td>
                      <div className="fw-semibold">{row.student.full_name || row.student.email}</div>
                      {row.student.nim_nip && <div className="small text-secondary">{row.student.nim_nip}</div>}
                    </td>
                    <td>
                      <span className={`badge ${status.badge}`}>{status.label}</span>
                    </td>
                    <td className="text-end">
                      {row.attempts}/{maxAttempts}
                    </td>
                    <td className="text-end">
                      {row.grade ? (
                        <>
                          <span className="fw-semibold">
                            {Number(row.grade.score)}/{Number(row.grade.max_score)}
                          </span>
                          <span className="text-secondary small ms-1">({percentOf(row.grade.score, row.grade.max_score)}%)</span>
                        </>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="small text-secondary">{row.lastAt ? formatDateTime(row.lastAt) : '-'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
