import { useCallback, useState } from 'react'
import { useAsync } from '../hooks/useAsync.js'
import { fetchMembers, removeMember } from '../services/classService.js'
import { formatDateTime } from '../utils/format.js'
import ConfirmModal from './ConfirmModal.jsx'
import { EmptyState, ErrorState, LoadingState } from './DashboardParts.jsx'

// Daftar mahasiswa satu kelas (hanya untuk dosen pemilik kelas)
export default function ClassMembers({ classId, joinCode }) {
  const task = useCallback(() => fetchMembers(classId), [classId])
  const { loading, error, data, reload } = useAsync(task)
  const [toRemove, setToRemove] = useState(null)

  if (loading && !data) return <LoadingState />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <>
      {data.length === 0 ? (
        <EmptyState icon="bi-people">
          Belum ada mahasiswa. Bagikan kode kelas <strong className="join-code">{joinCode}</strong> agar mereka dapat
          bergabung.
        </EmptyState>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr>
                  <th style={{ width: '3rem' }}>No</th>
                  <th>Nama</th>
                  <th>NIM</th>
                  <th>Email</th>
                  <th>Bergabung</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.map((row, index) => (
                  <tr key={row.id}>
                    <td>{index + 1}</td>
                    <td className="fw-semibold">{row.student?.full_name || '-'}</td>
                    <td>{row.student?.nim_nip || '-'}</td>
                    <td>{row.student?.email || '-'}</td>
                    <td className="text-nowrap">{formatDateTime(row.joined_at)}</td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => setToRemove(row)}
                      >
                        <i className="bi bi-person-dash me-1" />
                        Keluarkan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {toRemove && (
        <ConfirmModal
          title="Keluarkan mahasiswa?"
          confirmLabel="Ya, keluarkan"
          danger
          onClose={() => setToRemove(null)}
          onConfirm={async () => {
            await removeMember(toRemove.id)
            setToRemove(null)
            reload()
          }}
        >
          <p className="mb-2">
            <strong>{toRemove.student?.full_name || 'Mahasiswa ini'}</strong> akan dikeluarkan dari kelas.
          </p>
          <p className="mb-0 text-danger">
            Nilai mahasiswa ini di kelas tersebut ikut terhapus. Ia dapat bergabung lagi dengan kode kelas, tetapi
            nilainya tidak kembali.
          </p>
        </ConfirmModal>
      )}
    </>
  )
}
