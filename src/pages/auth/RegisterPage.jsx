import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { translateAuthError } from '../../services/authErrors.js'

const MIN_PASSWORD = 8

export default function RegisterPage() {
  const { signUp, configError } = useAuth()
  const [form, setForm] = useState({
    fullName: '',
    nimNip: '',
    email: '',
    password: '',
    confirm: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [needsConfirmation, setNeedsConfirmation] = useState(false)

  function update(field) {
    return (event) => setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  function validate() {
    if (form.fullName.trim().length < 3) return 'Nama lengkap minimal 3 karakter.'
    if (form.password.length < MIN_PASSWORD) return `Kata sandi minimal ${MIN_PASSWORD} karakter.`
    if (form.password !== form.confirm) return 'Konfirmasi kata sandi tidak sama.'
    return ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const problem = validate()
    if (problem) {
      setError(problem)
      return
    }
    setError('')
    setBusy(true)
    try {
      const result = await signUp({
        email: form.email.trim(),
        password: form.password,
        fullName: form.fullName.trim(),
        nimNip: form.nimNip.trim(),
      })
      if (result.error) {
        setError(translateAuthError(result.error))
      } else if (result.needsEmailConfirmation) {
        setNeedsConfirmation(true)
      }
      // Jika langsung punya sesi, GuestOnly mengalihkan ke dashboard mahasiswa.
    } finally {
      setBusy(false)
    }
  }

  if (needsConfirmation) {
    return (
      <div className="container py-5">
        <div className="auth-card mx-auto text-center">
          <i className="bi bi-envelope-check auth-logo" />
          <h1 className="h3 mt-2">Periksa email Anda</h1>
          <p className="text-secondary">
            Kami mengirim tautan konfirmasi ke <strong>{form.email}</strong>. Klik tautan itu, lalu masuk.
          </p>
          <Link className="btn btn-primary" to="/masuk">
            Ke halaman masuk
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container py-5">
      <div className="auth-card mx-auto">
        <div className="text-center mb-4">
          <i className="bi bi-person-plus-fill auth-logo" />
          <h1 className="h3 mt-2">Daftar Mahasiswa</h1>
          <p className="text-secondary mb-0">Buat akun untuk bergabung ke kelas dengan kode kelas.</p>
        </div>

        {configError && <div className="alert alert-danger">{configError}</div>}
        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="card card-body shadow-sm">
          <div className="mb-3">
            <label htmlFor="fullName" className="form-label">
              Nama lengkap
            </label>
            <input
              id="fullName"
              className="form-control"
              autoComplete="name"
              maxLength={120}
              value={form.fullName}
              onChange={update('fullName')}
              required
              autoFocus
            />
          </div>

          <div className="mb-3">
            <label htmlFor="nimNip" className="form-label">
              NIM <span className="text-secondary">(opsional)</span>
            </label>
            <input
              id="nimNip"
              className="form-control"
              maxLength={40}
              value={form.nimNip}
              onChange={update('nimNip')}
            />
          </div>

          <div className="mb-3">
            <label htmlFor="email" className="form-label">
              Email
            </label>
            <input
              id="email"
              type="email"
              className="form-control"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="password" className="form-label">
              Kata sandi
            </label>
            <div className="input-group">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="form-control"
                autoComplete="new-password"
                minLength={MIN_PASSWORD}
                value={form.password}
                onChange={update('password')}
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
            <div className="form-text">Minimal {MIN_PASSWORD} karakter.</div>
          </div>

          <div className="mb-4">
            <label htmlFor="confirm" className="form-label">
              Ulangi kata sandi
            </label>
            <input
              id="confirm"
              type={showPassword ? 'text' : 'password'}
              className="form-control"
              autoComplete="new-password"
              value={form.confirm}
              onChange={update('confirm')}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={busy || Boolean(configError)}>
            {busy ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                Memproses...
              </>
            ) : (
              'Daftar'
            )}
          </button>
        </form>

        <p className="text-center text-secondary mt-3 mb-1">
          Sudah punya akun? <Link to="/masuk">Masuk</Link>
        </p>
        <p className="text-center text-secondary small mb-0">
          Akun dosen dibuat oleh administrator, tidak lewat pendaftaran ini.
        </p>
      </div>
    </div>
  )
}
