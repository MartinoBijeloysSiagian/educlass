import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

function findConfigError() {
  if (!url || !key || url.includes('xxxx') || key.includes('xxxx')) {
    return 'Environment variables belum diisi. Buat file .env dari .env.example, lalu jalankan ulang server.'
  }
  if (!/^https?:\/\//.test(url)) {
    return 'VITE_SUPABASE_URL harus diawali https://'
  }
  if (!key.startsWith('sb_publishable_')) {
    return 'Gunakan publishable key (sb_publishable_...). Jika Anda memasang secret key, segera ganti key tersebut di dashboard Supabase.'
  }
  return null
}

export const configError = findConfigError()

// null jika konfigurasi belum benar, agar aplikasi tidak blank
export const supabase = configError ? null : createClient(url, key)

// Memeriksa apakah Supabase Auth bisa dihubungi (belum butuh tabel)
export async function checkConnection() {
  const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
  if (!response.ok) {
    throw new Error(`Supabase menolak permintaan (HTTP ${response.status}). Periksa URL dan key.`)
  }
  return response.json()
}
