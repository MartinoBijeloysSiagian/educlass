// Potongan tampilan yang dipakai bersama oleh dashboard dosen dan mahasiswa

export function StatCard({ icon, label, value, hint }) {
  return (
    <div className="card stat-card h-100">
      <div className="card-body d-flex align-items-center gap-3">
        <div className="stat-icon">
          <i className={`bi ${icon}`} />
        </div>
        <div className="min-w-0">
          <div className="text-secondary small">{label}</div>
          <div className="stat-value">{value}</div>
          {hint && <div className="text-secondary small">{hint}</div>}
        </div>
      </div>
    </div>
  )
}

export function Panel({ title, icon, children }) {
  return (
    <div className="card panel-card h-100">
      <div className="card-header bg-white fw-semibold">
        {icon && <i className={`bi ${icon} me-2 text-primary`} />}
        {title}
      </div>
      <div className="card-body">{children}</div>
    </div>
  )
}

export function EmptyState({ icon = 'bi-inbox', children }) {
  return (
    <div className="text-center text-secondary py-4">
      <i className={`bi ${icon} fs-2 d-block mb-2`} />
      <div className="small">{children}</div>
    </div>
  )
}

export function LoadingState() {
  return (
    <div className="d-flex align-items-center gap-2 text-secondary py-5">
      <div className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true" />
      Memuat data...
    </div>
  )
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="alert alert-danger d-flex flex-wrap align-items-center gap-3" role="alert">
      <div className="flex-grow-1">
        <strong>Data tidak dapat dimuat.</strong>
        <div className="small">{message}</div>
      </div>
      <button type="button" className="btn btn-outline-danger btn-sm" onClick={onRetry}>
        <i className="bi bi-arrow-clockwise me-1" />
        Coba lagi
      </button>
    </div>
  )
}
