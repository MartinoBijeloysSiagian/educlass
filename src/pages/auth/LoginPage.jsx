import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { translateAuthError } from '../../services/authErrors.js'

export default function LoginPage() {
  const { signIn, configError } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const { error: signInError } = await signIn(email.trim(), password)
      // Jika berhasil, GuestOnly otomatis mengalihkan ke dashboard sesuai peran.
      if (signInError) setError(translateAuthError(signInError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container py-5">
      <div className="auth-card mx-auto">
        <div className="text-center mb-4">
          <i className="bi bi-mortarboard-fill auth-logo" />
          <h1 className="h3 mt-2">Masuk ke EDUCLASS</h1>
          <p className="text-secondary mb-0">Gunakan akun dosen atau mahasiswa Anda.</p>
        </div>

        {configError && <div className="alert alert-danger">{configError}</div>}
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="card card-body shadow-sm">
          <div className="mb-3">
            <label htmlFor="email" className="form-label">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="form-control"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="mb-4">
            <label htmlFor="password" className="form-label">
              Kata sandi
            </label>
            <div className="input-group">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              >
                <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} />
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={busy || Boolean(configError)}>
            {busy ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                Memproses...
              </>
            ) : (
              'Masuk'
            )}
          </button>
        </form>

        <p className="text-center text-secondary mt-3 mb-0">
          Mahasiswa belum punya akun? <Link to="/daftar">Daftar di sini</Link>
        </p>
      </div>
    </div>
  )
}
