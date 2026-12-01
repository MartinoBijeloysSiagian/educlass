import { useState } from 'react'
import { useAuth } from '../../context/AuthContext.jsx'
import { supabase } from '../../services/supabase.js'
import { ROLE_LABEL } from '../../utils/roles.js'

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth()
  const [fullName, setFullName] = useState(profile.full_name ?? '')
  const [nimNip, setNimNip] = useState(profile.nim_nip ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'success' | 'danger', text }

  const idLabel = profile.role === 'dosen' ? 'NIP' : 'NIM'

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage(null)

    if (fullName.trim().length < 3) {
      setMessage({ type: 'danger', text: 'Nama lengkap minimal 3 karakter.' })
      return
    }

    setBusy(true)
    try {
      // Hanya kolom full_name dan nim_nip yang boleh diubah (diatur di GRANT database).
      const { data, error } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim(), nim_nip: nimNip.trim() || null })
        .eq('id', profile.id)
        .select('id')

      if (error) {
        setMessage({ type: 'danger', text: `Gagal menyimpan: ${error.message}` })
      } else if (!data || data.length === 0) {
        setMessage({ type: 'danger', text: 'Profil tidak ditemukan atau tidak boleh diubah.' })
      } else {
        await refreshProfile()
        setMessage({ type: 'success', text: 'Profil berhasil disimpan.' })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className="h3 mb-3">Profil</h1>

      <div className="card narrow">
        <form className="card-body" onSubmit={handleSubmit}>
          {message && (
            <div className={`alert alert-${message.type}`} role="alert">
              {message.text}
            </div>
          )}

          <div className="mb-3">
            <label className="form-label" htmlFor="profileEmail">
              Email
            </label>
            <input id="profileEmail" className="form-control" value={profile.email ?? ''} disabled readOnly />
          </div>

          <div className="mb-3">
            <label className="form-label" htmlFor="profileRole">
              Peran
            </label>
            <input id="profileRole" className="form-control" value={ROLE_LABEL[profile.role]} disabled readOnly />
          </div>

          <div className="mb-3">
            <label className="form-label" htmlFor="profileName">
              Nama lengkap
            </label>
            <input
              id="profileName"
              className="form-control"
              maxLength={120}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label className="form-label" htmlFor="profileNim">
              {idLabel} <span className="text-secondary">(opsional)</span>
            </label>
            <input
              id="profileNim"
              className="form-control"
              maxLength={40}
              value={nimNip}
              onChange={(event) => setNimNip(event.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan...' : 'Simpan perubahan'}
          </button>
        </form>
      </div>
    </>
  )
}
