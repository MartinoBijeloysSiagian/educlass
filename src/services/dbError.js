// Mengubah error database menjadi pesan berbahasa Indonesia yang mudah dipahami
export function friendlyError(error) {
  const message = error?.message || 'Terjadi kesalahan.'
  switch (error?.code) {
    case '42P01':
    case 'PGRST205':
      return 'Tabel belum ada. Jalankan schema.sql di Supabase.'
    case '42501':
      return 'Akses ditolak. Anda tidak berhak melakukan tindakan ini.'
    case '23505':
      return 'Data tersebut sudah ada (duplikat).'
    case '23514':
      return 'Isian tidak memenuhi aturan database. Periksa panjang teks dan nilainya.'
    case '22P02':
      return 'Format data tidak valid.'
    case 'PGRST200':
    case 'PGRST201':
      return `Relasi antar tabel tidak terbaca (${message}). Jalankan ulang schema.sql, lalu muat ulang halaman.`
    default:
      return message
  }
}
