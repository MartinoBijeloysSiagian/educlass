import { supabase } from './supabase.js'
import { friendlyError } from './dbError.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function unwrap({ data, error }) {
  if (error) throw new Error(friendlyError(error))
  return data
}

// Update/delete yang ditolak RLS tidak menghasilkan error, hanya 0 baris.
function requireRows(rows, message) {
  if (!rows || rows.length === 0) throw new Error(message)
  return rows
}

const countOf = (relation) => relation?.[0]?.count ?? 0

const clean = (value) => {
  const text = (value ?? '').trim()
  return text === '' ? null : text
}

// ---------------------------------------------------------------- kelas
export async function fetchLecturerClasses() {
  const rows = unwrap(
    await supabase
      .from('classes')
      .select('id, name, description, semester, join_code, is_active, created_at, class_members(count), meetings(count)')
      .order('created_at', { ascending: false }),
  )
  return rows.map((row) => ({
    ...row,
    memberCount: countOf(row.class_members),
    meetingCount: countOf(row.meetings),
  }))
}

export async function fetchStudentClasses() {
  const rows = unwrap(
    await supabase
      .from('class_members')
      .select('id, joined_at, class:classes(id, name, description, semester, is_active, lecturer:profiles(full_name), meetings(count))')
      .order('joined_at', { ascending: false }),
  )
  return rows
    .filter((row) => row.class)
    .map((row) => ({
      ...row.class,
      joinedAt: row.joined_at,
      lecturerName: row.class.lecturer?.full_name || 'Dosen',
      meetingCount: countOf(row.class.meetings),
    }))
}

// Mengembalikan null jika kelas tidak ada atau tidak boleh diakses (RLS)
export async function fetchClassDetail(classId) {
  if (!UUID.test(classId)) return null
  const cls = unwrap(
    await supabase
      .from('classes')
      .select('id, lecturer_id, name, description, semester, join_code, is_active, created_at, lecturer:profiles(full_name, email)')
      .eq('id', classId)
      .maybeSingle(),
  )
  if (!cls) return null
  const meetings = unwrap(
    await supabase
      .from('meetings')
      .select('id, meeting_number, title, learning_objectives, scheduled_at')
      .eq('class_id', classId)
      .order('meeting_number', { ascending: true }),
  )
  return { cls, meetings }
}

export async function createClass({ lecturerId, name, description, semester }) {
  return unwrap(
    await supabase
      .from('classes')
      .insert({ lecturer_id: lecturerId, name: name.trim(), description: clean(description), semester: clean(semester) })
      .select('id, join_code')
      .single(),
  )
}

export async function updateClass(id, { name, description, semester, isActive }) {
  const rows = unwrap(
    await supabase
      .from('classes')
      .update({ name: name.trim(), description: clean(description), semester: clean(semester), is_active: isActive })
      .eq('id', id)
      .select('id'),
  )
  requireRows(rows, 'Kelas tidak ditemukan atau bukan milik Anda.')
}

export async function deleteClass(id) {
  const rows = unwrap(await supabase.from('classes').delete().eq('id', id).select('id'))
  requireRows(rows, 'Kelas tidak ditemukan atau bukan milik Anda.')
}

export async function regenerateClassCode(classId) {
  return unwrap(await supabase.rpc('regenerate_class_code', { p_class_id: classId }))
}

// Pesan error dari fungsi join_class sudah berbahasa Indonesia, jadi dipakai apa adanya.
export async function joinClass(code) {
  const { data, error } = await supabase.rpc('join_class', { p_code: code })
  if (error) throw new Error(error.message)
  return data
}

// ------------------------------------------------------------- anggota
export async function fetchMembers(classId) {
  return unwrap(
    await supabase
      .from('class_members')
      .select('id, joined_at, student:profiles(id, full_name, email, nim_nip)')
      .eq('class_id', classId)
      .order('joined_at', { ascending: true }),
  )
}

export async function removeMember(memberId) {
  const rows = unwrap(await supabase.from('class_members').delete().eq('id', memberId).select('id'))
  requireRows(rows, 'Mahasiswa tidak ditemukan atau sudah dikeluarkan.')
}

// ----------------------------------------------------------- pertemuan
export async function createMeeting(classId, { meetingNumber, title, objectives, scheduledAt }) {
  unwrap(
    await supabase.from('meetings').insert({
      class_id: classId,
      meeting_number: meetingNumber,
      title: title.trim(),
      learning_objectives: clean(objectives),
      scheduled_at: scheduledAt,
    }),
  )
}

export async function updateMeeting(id, { meetingNumber, title, objectives, scheduledAt }) {
  const rows = unwrap(
    await supabase
      .from('meetings')
      .update({
        meeting_number: meetingNumber,
        title: title.trim(),
        learning_objectives: clean(objectives),
        scheduled_at: scheduledAt,
      })
      .eq('id', id)
      .select('id'),
  )
  requireRows(rows, 'Pertemuan tidak ditemukan.')
}

export async function deleteMeeting(id) {
  const rows = unwrap(await supabase.from('meetings').delete().eq('id', id).select('id'))
  requireRows(rows, 'Pertemuan tidak ditemukan.')
}
