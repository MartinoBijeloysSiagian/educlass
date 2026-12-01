import { useCallback, useEffect, useState } from 'react'
import { checkConnection, configError } from '../../services/supabase.js'

export default function ConnectionPage() {
  const [state, setState] = useState({ status: 'loading' })

  const run = useCallback(async () => {
    if (configError) {
      setState({ status: 'error', message: configError })
      return
    }
    setState({ status: 'loading' })
    try {
      const settings = await checkConnection()
      setState({ status: 'ok', settings })
    } catch (error) {
      const message =
        error instanceof TypeError
          ? 'Tidak dapat menghubungi Supabase. Periksa URL, internet, atau apakah proyek sedang dijeda.'
          : error.message
      setState({ status: 'error', message })
    }
  }, [])

  useEffect(() => {
    run()
  }, [run])

  return (
    <div className="container py-5 narrow">
      <h1 className="h3 mb-4">Cek koneksi Supabase</h1>

      {state.status === 'loading' && (
        <div className="alert alert-info">
          <span className="spinner-border spinner-border-sm me-2" />
          Memeriksa koneksi...
        </div>
      )}

      {state.status === 'error' && <div className="alert alert-danger">{state.message}</div>}

      {state.status === 'ok' && (
        <>
          <div className="alert alert-success">
            <i className="bi bi-check-circle me-2" />
            Terhubung ke Supabase.
          </div>
          {state.settings.mailer_autoconfirm ? (
            <div className="alert alert-success">Confirm email sudah dimatikan (sesuai untuk demo).</div>
          ) : (
            <div className="alert alert-warning">
              Confirm email masih aktif. Matikan di Authentication pada provider Email.
            </div>
          )}
        </>
      )}

      <button className="btn btn-primary" onClick={run} disabled={state.status === 'loading'}>
        <i className="bi bi-arrow-repeat me-2" />
        Cek ulang
      </button>
    </div>
  )
}
