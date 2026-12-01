// Menerjemahkan error Supabase Auth ke bahasa Indonesia yang mudah dipahami
const BY_CODE = {
  invalid_credentials: 'Email atau kata sandi salah.',
  email_not_confirmed: 'Email belum dikonfirmasi. Periksa kotak masuk email Anda.',
  user_already_exists: 'Email ini sudah terdaftar. Silakan masuk.',
  email_exists: 'Email ini sudah terdaftar. Silakan masuk.',
  weak_password: 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter.',
  over_request_rate_limit: 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.',
  over_email_send_rate_limit: 'Terlalu banyak email terkirim. Tunggu beberapa menit, lalu coba lagi.',
  signup_disabled: 'Pendaftaran sedang dinonaktifkan di pengaturan Supabase.',
  email_address_invalid: 'Alamat email tidak valid.',
  validation_failed: 'Data yang dimasukkan tidak valid.',
}

export function translateAuthError(error) {
  if (!error) return ''
  if (error.code && BY_CODE[error.code]) return BY_CODE[error.code]

  const message = String(error.message ?? '')
  if (error.name === 'AuthRetryableFetchError' || /failed to fetch|network/i.test(message)) {
    return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'
  }
  if (/invalid login credentials/i.test(message)) return BY_CODE.invalid_credentials
  if (/already registered/i.test(message)) return BY_CODE.user_already_exists
  return `Terjadi kesalahan: ${message || 'tidak diketahui'}`
}
