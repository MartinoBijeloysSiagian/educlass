export const ROLE_LABEL = {
  dosen: 'Dosen',
  mahasiswa: 'Mahasiswa',
}

// Halaman utama tiap peran setelah login
export function homePathFor(role) {
  return role === 'dosen' ? '/dosen' : '/mahasiswa'
}
