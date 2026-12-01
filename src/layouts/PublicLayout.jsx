import { Link, NavLink, Outlet } from 'react-router-dom'

export default function PublicLayout() {
  return (
    <div className="d-flex flex-column min-vh-100">
      <nav className="navbar navbar-dark app-navbar">
        <div className="container">
          <Link className="navbar-brand fw-bold" to="/">
            <i className="bi bi-mortarboard-fill me-2" />
            EDUCLASS LMS
          </Link>
          <NavLink className="btn btn-light btn-sm" to="/cek-koneksi">
            Cek koneksi
          </NavLink>
        </div>
      </nav>
      <main className="flex-grow-1">
        <Outlet />
      </main>
      <footer className="border-top py-3 text-center text-secondary small">
        EDUCLASS LMS · Proyek Blended Learning
      </footer>
    </div>
  )
}
