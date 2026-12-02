import { supabase } from './supabase.js'
import { friendlyError } from './dbError.js'

export const MAX_FILE_BYTES = 50 * 1024 * 1024 // sama dengan batas bucket materials

// Tipe file yang diterima bucket materials (lihat schema.sql)
export const ALLOWED_TYPES = {
  'application/pdf': 'pdf',
  'video/mp4': 'video',
  'video/webm': 'video',
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.ms-powerpoint': 'document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'document',
}
export const ACCEPT_ATTR = '.pdf,.mp4,.webm,.jpg,.jpeg,.png,.webp,.doc,.docx,.ppt,.pptx'

function unwrap({ data, error }) {
  if (error) throw new Error(friendlyError(error))
  return data
}

const clean = (value) => {
  const text = (value ?? '').trim()
  return text === '' ? null : text
}

export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// Mengembalikan pesan error jika file tidak boleh diunggah, atau null jika aman
export function validateFile(file) {
  if (!file) return 'Pilih file terlebih dahulu.'
  if (!ALLOWED_TYPES[file.type]) return 'Tipe file tidak didukung. Gunakan PDF, MP4/WebM, JPG/PNG/WebP, Word, atau PowerPoint.'
  if (file.size > MAX_FILE_BYTES) return `Ukuran file ${formatBytes(file.size)} melebihi batas 50 MB. Untuk video panjang, pakai tautan YouTube.`
  if (file.size === 0) return 'File kosong.'
  return null
}

// Mengambil ID video YouTube dari tautan biasa; null jika bukan YouTube
export function youtubeId(url) {
  try {
    const u = new URL(url)
    if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null
    if (u.hostname.endsWith('youtube.com')) {
      if (u.pathname === '/watch') return u.searchParams.get('v')
      const m = u.pathname.match(/^\/(embed|shorts)\/([\w-]{6,})/)
      if (m) return m[2]
    }
  } catch {
    /* bukan URL */
  }
  return null
}

const COLUMNS = 'id, class_id, meeting_id, title, description, kind, file_path, file_name, file_size, mime_type, external_url, created_at'

export async function fetchClassMaterials(classId) {
  return unwrap(
    await supabase.from('materials').select(COLUMNS).eq('class_id', classId).order('created_at', { ascending: false }),
  )
}

// Materi file: unggah ke Storage dulu, lalu simpan barisnya. Jika baris gagal, file dibersihkan.
export async function createFileMaterial({ classId, meetingId, title, description, file }) {
  const problem = validateFile(file)
  if (problem) throw new Error(problem)
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80)
  const path = `${classId}/${crypto.randomUUID()}-${safeName}`

  const upload = await supabase.storage.from('materials').upload(path, file, { contentType: file.type, upsert: false })
  if (upload.error) throw new Error(`Unggah gagal: ${upload.error.message}`)

  const { error } = await supabase.from('materials').insert({
    class_id: classId,
    meeting_id: meetingId || null,
    title: title.trim(),
    description: clean(description),
    kind: ALLOWED_TYPES[file.type],
    file_path: path,
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type,
  })
  if (error) {
    await supabase.storage.from('materials').remove([path])
    throw new Error(friendlyError(error))
  }
}

export async function createLinkMaterial({ classId, meetingId, title, description, url, isVideo }) {
  unwrap(
    await supabase.from('materials').insert({
      class_id: classId,
      meeting_id: meetingId || null,
      title: title.trim(),
      description: clean(description),
      kind: isVideo ? 'video' : 'link',
      external_url: url.trim(),
    }),
  )
}

export async function updateMaterial(id, { title, description, meetingId }) {
  const rows = unwrap(
    await supabase
      .from('materials')
      .update({ title: title.trim(), description: clean(description), meeting_id: meetingId || null })
      .eq('id', id)
      .select('id'),
  )
  if (!rows || rows.length === 0) throw new Error('Materi tidak ditemukan atau bukan milik Anda.')
}

export async function deleteMaterial(material) {
  const rows = unwrap(await supabase.from('materials').delete().eq('id', material.id).select('id'))
  if (!rows || rows.length === 0) throw new Error('Materi tidak ditemukan atau bukan milik Anda.')
  if (material.file_path) {
    // Baris sudah terhapus; kegagalan membersihkan file tidak perlu menggagalkan tindakan
    await supabase.storage.from('materials').remove([material.file_path])
  }
}

// Tautan sementara (1 jam) ke file privat. download = nama file jika ingin memaksa unduh.
export async function signedUrl(path, downloadName) {
  const { data, error } = await supabase.storage
    .from('materials')
    .createSignedUrl(path, 3600, downloadName ? { download: downloadName } : undefined)
  if (error) throw new Error(`Tidak bisa membuka file: ${error.message}`)
  return data.signedUrl
}

// ------------------------------------------------------------ progres belajar
export async function fetchMyProgress(userId, classId) {
  const rows = unwrap(
    await supabase.from('learning_progress').select('material_id, activity_id').eq('student_id', userId).eq('class_id', classId),
  )
  return {
    materials: new Set(rows.filter((r) => r.material_id).map((r) => r.material_id)),
    activities: new Set(rows.filter((r) => r.activity_id).map((r) => r.activity_id)),
  }
}

export async function setProgress({ userId, kind, id, done }) {
  const column = kind === 'material' ? 'material_id' : 'activity_id'
  if (done) {
    const { error } = await supabase.from('learning_progress').insert({ student_id: userId, [column]: id })
    if (error && error.code !== '23505') throw new Error(friendlyError(error))
  } else {
    unwrap(await supabase.from('learning_progress').delete().eq('student_id', userId).eq(column, id))
  }
}
