import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { ROLE_LABEL, homePathFor } from '../utils/roles.js'

// Kerangka halaman setelah login: sidebar kiri, navbar atas, konten
export default function AppLayout() {
  const { profile, signOut } = useAuth()
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  // Tutup sidebar (tampilan mobile) setiap pindah halaman
  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  const menu = [
    { to: homePathFor(profile.role), icon: 'bi-speedometer2', label: 'Dashboard' },
    { to: '/kelas', icon: 'bi-journal-bookmark', label: 'Kelas' },
    { to: '/profil', icon: 'bi-person-circle', label: 'Profil' },
  ]

  // Setelah keluar, RequireAuth otomatis mengarahkan ke halaman masuk.
  async function handleSignOut() {
    setSigningOut(true)
    await signOut()
  }

  return (
    <div className="app-shell">
      <aside className={`app-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <Link className="app-sidebar-brand" to={homePathFor(profile.role)}>
          <i className="bi bi-mortarboard-fill me-2" />
          EDUCLASS LMS
        </Link>
        <nav className="nav flex-column p-2">
          {menu.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `app-nav-link ${isActive ? 'active' : ''}`}
            >
              <i className={`bi ${item.icon} me-2`} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      {sidebarOpen && (
        <div className="app-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
      )}

      <div className="app-main">
        <header className="app-topbar">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-lg-none"
            onClick={() => setSidebarOpen(true)}
            aria-label="Buka menu"
          >
            <i className="bi bi-list" />
          </button>
          <div className="ms-auto d-flex align-items-center gap-3">
            <div className="text-end lh-sm d-none d-sm-block">
              <div className="fw-semibold">{profile.full_name || profile.email}</div>
              <span className={`badge ${profile.role === 'dosen' ? 'text-bg-primary' : 'text-bg-secondary'}`}>
                {ROLE_LABEL[profile.role]}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={handleSignOut}
              disabled={signingOut}
            >
              <i className="bi bi-box-arrow-right me-1" />
              Keluar
            </button>
          </div>
        </header>

        <main className="app-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
