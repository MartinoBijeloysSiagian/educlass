import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function PublicLayout() {
  const { user, loading } = useAuth()

  return (
    <div className="d-flex flex-column min-vh-100">
      <nav className="navbar navbar-dark app-navbar">
        <div className="container">
          <Link className="navbar-brand fw-bold" to="/">
            <i className="bi bi-mortarboard-fill me-2" />
            EDUCLASS LMS
          </Link>
          {!loading &&
            (user ? (
              <Link className="btn btn-light btn-sm" to="/dashboard">
                Dashboard
              </Link>
            ) : (
              <div className="d-flex gap-2">
                <Link className="btn btn-outline-light btn-sm" to="/masuk">
                  Masuk
                </Link>
                <Link className="btn btn-light btn-sm" to="/daftar">
                  Daftar
                </Link>
              </div>
            ))}
        </div>
      </nav>
      <main className="flex-grow-1">
        <Outlet />
      </main>
      <footer className="border-top py-3 text-center text-secondary small">
        EDUCLASS LMS · Proyek Blended Learning ·{' '}
        <Link className="text-secondary" to="/cek-koneksi">
          Cek koneksi
        </Link>
      </footer>
    </div>
  )
}
