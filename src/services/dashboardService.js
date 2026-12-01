import { supabase } from './supabase.js'

function friendlyError(error) {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return 'Tabel belum ada. Jalankan schema.sql di Supabase (Tahap 4).'
  }
  if (error.code === '42501') {
    return 'Akses ditolak. Jalankan ulang schema.sql (bagian GRANT) di Supabase.'
  }
  if (error.code === 'PGRST200' || error.code === 'PGRST201') {
    return `Relasi antar tabel tidak terbaca (${error.message}). Jalankan ulang schema.sql, lalu muat ulang halaman.`
  }
  return error.message
}

// Menjalankan beberapa query sekaligus. Jika salah satu gagal, dilempar Error berbahasa Indonesia.
async function runAll(queries) {
  const results = await Promise.all(queries)
  for (const result of results) {
    if (result.error) throw new Error(friendlyError(result.error))
  }
  return results
}

const countOf = (table) => supabase.from(table).select('id', { count: 'exact', head: true })

function byTimeDesc(a, b) {
  return new Date(b.at).getTime() - new Date(a.at).getTime()
}

// ---------------------------------------------------------------------
// Dashboard dosen. RLS membatasi semua data ke kelas milik dosen yang login.
// ---------------------------------------------------------------------
export async function fetchLecturerDashboard() {
  const [classCount, assignmentCount, quizCount, members, classes, grades, submissions, attempts, joins] =
    await runAll([
      countOf('classes'),
      countOf('assignments'),
      countOf('quizzes'),
      supabase.from('class_members').select('student_id'),
      supabase.from('classes').select('id, name').order('created_at', { ascending: false }),
      supabase.from('grades').select('class_id, score, max_score'),
      supabase
        .from('assignment_submissions')
        .select('id, submitted_at, is_late, student:profiles(full_name), assignment:assignments(title, class:classes(name))')
        .order('submitted_at', { ascending: false })
        .limit(8),
      supabase
        .from('quiz_attempts')
        .select('id, submitted_at, score, max_score, student:profiles(full_name), quiz:quizzes(title, class:classes(name))')
        .eq('status', 'submitted')
        .order('submitted_at', { ascending: false })
        .limit(8),
      supabase
        .from('class_members')
        .select('id, joined_at, student:profiles(full_name), class:classes(name)')
        .order('joined_at', { ascending: false })
        .limit(8),
    ])

  const activities = [
    ...submissions.data.map((row) => ({
      id: `submission-${row.id}`,
      at: row.submitted_at,
      icon: 'bi-file-earmark-arrow-up',
      text: `${row.student?.full_name ?? 'Mahasiswa'} mengumpulkan tugas "${row.assignment?.title ?? '-'}"`,
      detail: row.assignment?.class?.name,
      late: row.is_late,
    })),
    ...attempts.data.map((row) => ({
      id: `attempt-${row.id}`,
      at: row.submitted_at,
      icon: 'bi-patch-check',
      text: `${row.student?.full_name ?? 'Mahasiswa'} menyelesaikan kuis "${row.quiz?.title ?? '-'}" (${Number(row.score)}/${Number(row.max_score)})`,
      detail: row.quiz?.class?.name,
    })),
    ...joins.data.map((row) => ({
      id: `join-${row.id}`,
      at: row.joined_at,
      icon: 'bi-person-plus',
      text: `${row.student?.full_name ?? 'Mahasiswa'} bergabung ke kelas`,
      detail: row.class?.name,
    })),
  ]
    .sort(byTimeDesc)
    .slice(0, 8)

  // Rekap nilai: rata-rata persentase nilai per kelas
  const recapByClass = new Map(
    classes.data.map((item) => [item.id, { id: item.id, name: item.name, total: 0, sumPercent: 0 }]),
  )
  for (const grade of grades.data) {
    const row = recapByClass.get(grade.class_id)
    if (!row) continue
    row.total += 1
    row.sumPercent += (Number(grade.score) / Number(grade.max_score)) * 100
  }
  const recap = [...recapByClass.values()].map((row) => ({
    id: row.id,
    name: row.name,
    total: row.total,
    average: row.total > 0 ? row.sumPercent / row.total : null,
  }))

  return {
    totals: {
      classes: classCount.count ?? 0,
      students: new Set(members.data.map((row) => row.student_id)).size,
      assignments: assignmentCount.count ?? 0,
      quizzes: quizCount.count ?? 0,
    },
    activities,
    recap,
  }
}

// ---------------------------------------------------------------------
// Dashboard mahasiswa. RLS membatasi data ke kelas yang diikuti dan milik sendiri.
// ---------------------------------------------------------------------
export async function fetchStudentDashboard() {
  const nowIso = new Date().toISOString()

  const [
    memberships,
    assignments,
    submissions,
    quizGrades,
    announcements,
    meetings,
    activities,
    materials,
    allActivities,
    progress,
  ] = await runAll([
    supabase.from('class_members').select('class:classes(id, name, semester, lecturer:profiles(full_name))'),
    supabase.from('assignments').select('id, title, due_at, allow_late, class:classes(name)'),
    supabase.from('assignment_submissions').select('assignment_id'),
    supabase
      .from('grades')
      .select('id, title, score, max_score, graded_at')
      .eq('kind', 'quiz')
      .order('graded_at', { ascending: false }),
    supabase
      .from('announcements')
      .select('id, title, body, created_at, class:classes(name)')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('meetings')
      .select('id, title, meeting_number, scheduled_at, class:classes(name)')
      .gte('scheduled_at', nowIso)
      .order('scheduled_at', { ascending: true })
      .limit(5),
    supabase
      .from('meeting_activities')
      .select('id, title, mode, starts_at, location, meeting:meetings(title, meeting_number, class:classes(name))')
      .gte('starts_at', nowIso)
      .order('starts_at', { ascending: true })
      .limit(5),
    supabase.from('materials').select('id, class_id'),
    supabase.from('meeting_activities').select('id, meeting:meetings(class_id)'),
    supabase.from('learning_progress').select('class_id'),
  ])

  const classes = memberships.data.map((row) => row.class).filter(Boolean)

  // Tugas yang belum dikumpulkan, yang paling dekat tenggatnya di atas
  const submittedIds = new Set(submissions.data.map((row) => row.assignment_id))
  const now = Date.now()
  const pendingAssignments = assignments.data
    .filter((row) => !submittedIds.has(row.id))
    .map((row) => ({
      id: row.id,
      title: row.title,
      className: row.class?.name,
      dueAt: row.due_at,
      overdue: row.due_at ? new Date(row.due_at).getTime() < now : false,
      allowLate: row.allow_late,
    }))
    .sort((a, b) => {
      if (!a.dueAt) return 1
      if (!b.dueAt) return -1
      return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
    })

  // Jadwal: pertemuan dan aktivitas yang akan datang, digabung
  const schedule = [
    ...meetings.data.map((row) => ({
      id: `meeting-${row.id}`,
      at: row.scheduled_at,
      title: `Pertemuan ${row.meeting_number}: ${row.title}`,
      className: row.class?.name,
      mode: null,
      location: null,
    })),
    ...activities.data.map((row) => ({
      id: `activity-${row.id}`,
      at: row.starts_at,
      title: row.title,
      className: row.meeting?.class?.name,
      mode: row.mode,
      location: row.location,
    })),
  ]
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
    .slice(0, 6)

  const quizAverage =
    quizGrades.data.length > 0
      ? quizGrades.data.reduce((sum, row) => sum + (Number(row.score) / Number(row.max_score)) * 100, 0) /
        quizGrades.data.length
      : null

  // Progres: item materi/aktivitas yang selesai dibanding seluruh item di tiap kelas
  const totalItems = new Map()
  const addTotal = (classId) => totalItems.set(classId, (totalItems.get(classId) ?? 0) + 1)
  materials.data.forEach((row) => addTotal(row.class_id))
  allActivities.data.forEach((row) => row.meeting && addTotal(row.meeting.class_id))
  const doneItems = new Map()
  progress.data.forEach((row) => doneItems.set(row.class_id, (doneItems.get(row.class_id) ?? 0) + 1))

  let sumDone = 0
  let sumTotal = 0
  const classProgress = classes.map((item) => {
    const total = totalItems.get(item.id) ?? 0
    const done = Math.min(doneItems.get(item.id) ?? 0, total)
    sumDone += done
    sumTotal += total
    return { id: item.id, name: item.name, done, total, percent: total > 0 ? (done / total) * 100 : null }
  })

  return {
    classes,
    pendingAssignments,
    schedule,
    quizGrades: quizGrades.data,
    quizAverage,
    announcements: announcements.data,
    classProgress,
    overallProgress: sumTotal > 0 ? (sumDone / sumTotal) * 100 : null,
  }
}
