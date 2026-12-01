export default function FullPageSpinner({ label = 'Memuat...' }) {
  return (
    <div className="d-flex flex-column align-items-center justify-content-center min-vh-100 text-secondary">
      <div className="spinner-border text-primary mb-3" role="status" aria-hidden="true" />
      <div>{label}</div>
    </div>
  )
}
