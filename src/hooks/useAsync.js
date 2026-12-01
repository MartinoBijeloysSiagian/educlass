import { useCallback, useEffect, useState } from 'react'

// Menjalankan fungsi async (task) saat halaman dibuka dan setiap reload().
// task harus berupa fungsi yang stabil (diimpor dari modul, bukan dibuat ulang tiap render).
export function useAsync(task) {
  const [state, setState] = useState({ loading: true, data: null, error: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    setState((current) => ({ ...current, loading: true, error: null }))
    task()
      .then((data) => {
        if (active) setState({ loading: false, data, error: null })
      })
      .catch((error) => {
        if (active) {
          setState({ loading: false, data: null, error: error.message || 'Terjadi kesalahan.' })
        }
      })
    return () => {
      active = false
    }
  }, [task, version])

  const reload = useCallback(() => setVersion((current) => current + 1), [])
  return { ...state, reload }
}
