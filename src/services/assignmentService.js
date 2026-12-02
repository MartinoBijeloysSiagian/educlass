import { supabase } from './supabase.js'
import { friendlyError } from './dbError.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const MAX_SUBMISSION_BYTES = 10 * 1024 * 1024 // sama dengan batas bucket submissions

// Tipe file yang diterima bucket submissions (lihat schema.sql), dikenali juga lewat ekstensi
const TYPE_BY_EXT = {
  pdf: 'application/pdf',
  zip: 'application/zip',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  txt: 'text/plain',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
}
export const SUBMISSION_ACCEPT = '.pdf,.zip,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx,.ppt,.pptx'

// Windows sering melaporkan zip sebagai application/x-zip-compressed, jadi ekstensi dipakai sebagai acuan
function mimeOf(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  return TYPE_BY_EXT[ext] || null
}

export function validateSubmissionFile(file) {
  if (!file) return null
  if (!mimeOf(file)) return 'Tipe file tidak didukung. Gunakan PDF, ZIP, gambar, TXT, Word, atau PowerPoint.'
  if (file.size === 0) return 'File kosong.'
  if (file.size > MAX_SUBMISSION_BYTES) return 'Ukuran file melebihi batas 10 MB.'
  return null
}

function unwrap({ data, error }) {
  if (error) throw new Error(friendlyError(error))
  return data
}

function requireRows(rows, message) {
  if (!rows || rows.length === 0) throw new Error(message)
  return rows
}

const clean = (value) => {
  const text = (value ?? '').trim()
  return text === '' ? null : text
}

const ASSIGNMENT_COLUMNS = 'id, class_id, meeting_id, title, description, due_at, max_score, allow_late, created_at'

// ----------------------------------------------------------------- daftar tugas
// Dosen: tiap tugas membawa stats {submitted, graded}. Mahasiswa: tiap tugas membawa mine {submission, grade}.
export async function fetchClassAssignments(classId, userId, isLecturer) {
  const assignments = unwrap(
    await supabase
      .from('assignments')
      .select(ASSIGNMENT_COLUMNS)
      .eq('class_id', classId)
      .order('due_at', { ascending: true, nullsFirst: false }),
  )
  if (assignments.length === 0) return { items: [], memberCount: 0 }

  const ids = assignments.map((a) => a.id)
  const [subs, grades, members] = await Promise.all([
    supabase.from('assignment_submissions').select('assignment_id, student_id, submitted_at, is_late').in('assignment_id', ids),
    supabase.from('grades').select('assignment_id, student_id, score, max_score').in('assignment_id', ids),
    isLecturer
      ? supabase.from('class_members').select('id', { count: 'exact', head: true }).eq('class_id', classId)
      : Promise.resolve({ count: 0, error: null }),
  ])
  const subRows = unwrap(subs)
  const gradeRows = unwrap(grades)
  if (members.error) throw new Error(friendlyError(members.error))

  const items = assignments.map((assignment) => {
    const mySubs = subRows.filter((s) => s.assignment_id === assignment.id)
    const myGrades = gradeRows.filter((g) => g.assignment_id === assignment.id)
    if (isLecturer) {
      return { ...assignment, stats: { submitted: mySubs.length, graded: myGrades.length } }
    }
    return {
      ...assignment,
      mine: {
        submission: mySubs.find((s) => s.student_id === userId) || null,
        grade: myGrades.find((g) => g.student_id === userId) || null,
      },
    }
  })
  return { items, memberCount: members.count ?? 0 }
}

// ----------------------------------------------------------------- satu tugas
// null jika tugas tidak ada, bukan bagian kelas ini, atau tidak boleh diakses (RLS)
export async function fetchAssignmentDetail(classId, assignmentId) {
  if (!UUID.test(classId) || !UUID.test(assignmentId)) return null
  const assignment = unwrap(
    await supabase
      .from('assignments')
      .select(`${ASSIGNMENT_COLUMNS}, class:classes(id, name)`)
      .eq('id', assignmentId)
      .eq('class_id', classId)
      .maybeSingle(),
  )
  if (!assignment) return null
  const meetings = unwrap(
    await supabase.from('meetings').select('id, meeting_number, title').eq('class_id', classId).order('meeting_number'),
  )
  return { assignment, meetings }
}

// Mahasiswa: pengumpulan dan nilai milik sendiri (RLS membatasi ke baris sendiri)
export async function fetchMyWork(assignmentId, userId) {
  const [submission, grade] = await Promise.all([
    supabase.from('assignment_submissions').select('*').eq('assignment_id', assignmentId).eq('student_id', userId).maybeSingle(),
    supabase.from('grades').select('*').eq('assignment_id', assignmentId).eq('student_id', userId).maybeSingle(),
  ])
  return { submission: unwrap(submission), grade: unwrap(grade) }
}

// Dosen: semua mahasiswa kelas beserta pengumpulan dan nilainya
export async function fetchReview(assignment) {
  const [members, subs, grades] = await Promise.all([
    supabase
      .from('class_members')
      .select('id, student:profiles(id, full_name, email, nim_nip)')
      .eq('class_id', assignment.class_id),
    supabase.from('assignment_submissions').select('*').eq('assignment_id', assignment.id),
    supabase.from('grades').select('*').eq('assignment_id', assignment.id),
  ])
  const subRows = unwrap(subs)
  const gradeRows = unwrap(grades)
  return unwrap(members)
    .filter((m) => m.student)
    .map((m) => ({
      student: m.student,
      submission: subRows.find((s) => s.student_id === m.student.id) || null,
      grade: gradeRows.find((g) => g.student_id === m.student.id) || null,
    }))
    .sort((a, b) => (a.student.full_name || '').localeCompare(b.student.full_name || '', 'id'))
}

// ------------------------------------------------------------ kelola tugas (dosen)
function assignmentPayload({ meetingId, title, description, dueAt, maxScore, allowLate }) {
  return {
    meeting_id: meetingId || null,
    title: title.trim(),
    description: clean(description),
    due_at: dueAt,
    max_score: Number(maxScore),
    allow_late: allowLate,
  }
}

export async function createAssignment(classId, values) {
  unwrap(await supabase.from('assignments').insert({ class_id: classId, ...assignmentPayload(values) }))
}

export async function updateAssignment(id, values) {
  const rows = unwrap(await supabase.from('assignments').update(assignmentPayload(values)).eq('id', id).select('id'))
  requireRows(rows, 'Tugas tidak ditemukan atau bukan milik Anda.')
}

export async function deleteAssignment(assignment) {
  // Catat file kiriman dulu, karena barisnya ikut terhapus bersama tugas
  const subs = unwrap(
    await supabase.from('assignment_submissions').select('file_path').eq('assignment_id', assignment.id),
  )
  const rows = unwrap(await supabase.from('assignments').delete().eq('id', assignment.id).select('id'))
  requireRows(rows, 'Tugas tidak ditemukan atau bukan milik Anda.')
  const paths = subs.map((s) => s.file_path).filter(Boolean)
  if (paths.length > 0) await supabase.storage.from('submissions').remove(paths)
}

// ------------------------------------------------------------- pengumpulan (mahasiswa)
// existing = pengumpulan yang sudah ada (null jika pertama kali).
export async function submitAssignment({ assignment, userId, existing, content, file }) {
  const text = clean(content)
  const problem = validateSubmissionFile(file)
  if (problem) throw new Error(problem)

  let filePath = existing?.file_path ?? null
  let fileName = existing?.file_name ?? null
  if (!text && !file && !filePath) throw new Error('Isi jawaban atau unggah file terlebih dahulu.')

  if (file) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80)
    // Mahasiswa tidak boleh menimpa file lama, jadi setiap unggahan memakai nama baru
    const path = `${assignment.class_id}/${userId}/${crypto.randomUUID()}-${safeName}`
    const upload = await supabase.storage.from('submissions').upload(path, file, { contentType: mimeOf(file), upsert: false })
    if (upload.error) throw new Error(`Unggah gagal: ${upload.error.message}`)
    filePath = path
    fileName = file.name
  }

  if (existing) {
    const rows = unwrap(
      await supabase
        .from('assignment_submissions')
        .update({ content: text, file_path: filePath, file_name: fileName })
        .eq('id', existing.id)
        .select('id'),
    )
    requireRows(rows, 'Tugas sudah dinilai sehingga tidak bisa diubah lagi.')
  } else {
    unwrap(
      await supabase.from('assignment_submissions').insert({
        assignment_id: assignment.id,
        student_id: userId,
        content: text,
        file_path: filePath,
        file_name: fileName,
      }),
    )
  }
}

// Tautan sementara (1 jam) ke file kiriman
export async function submissionUrl(path, downloadName) {
  const { data, error } = await supabase.storage
    .from('submissions')
    .createSignedUrl(path, 3600, downloadName ? { download: downloadName } : undefined)
  if (error) throw new Error(`Tidak bisa membuka file: ${error.message}`)
  return data.signedUrl
}

// ---------------------------------------------------------------- nilai (dosen)
export async function saveGrade({ assignment, studentId, score, feedback }) {
  unwrap(
    await supabase.from('grades').upsert(
      {
        class_id: assignment.class_id,
        student_id: studentId,
        kind: 'assignment',
        assignment_id: assignment.id,
        title: assignment.title.slice(0, 200),
        score: Number(score),
        max_score: Number(assignment.max_score),
        feedback: clean(feedback),
      },
      { onConflict: 'assignment_id,student_id' },
    ),
  )
}

export async function removeGrade(assignmentId, studentId) {
  const rows = unwrap(
    await supabase.from('grades').delete().eq('assignment_id', assignmentId).eq('student_id', studentId).select('id'),
  )
  requireRows(rows, 'Nilai tidak ditemukan.')
}
