import { useEffect, useState } from 'react'
import { supabase } from '../services/supabase.js'

// Pesan yang mudah dipahami untuk error database yang paling mungkin muncul
function describeDbError(error) {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return 'Tabel belum ada. Jalankan schema.sql di Supabase (Tahap 4).'
  }
  if (error.code === '42501') {
    return 'Akses ditolak. Jalankan ulang schema.sql (bagian GRANT) di Supabase.'
  }
  return error.message
}

// Menghitung baris yang boleh dilihat pengguna (RLS tetap berlaku)
export function useCount(table) {
  const [state, setState] = useState({ loading: true, count: null, error: null })

  useEffect(() => {
    let active = true
    supabase
      .from(table)
      .select('id', { count: 'exact', head: true })
      .then(({ count, error }) => {
        if (!active) return
        setState({ loading: false, count, error: error ? describeDbError(error) : null })
      })
    return () => {
      active = false
    }
  }, [table])

  return state
}
