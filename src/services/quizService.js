import { supabase } from './supabase.js'
import { friendlyError } from './dbError.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const MAX_OPTIONS = 6
export const MIN_OPTIONS = 2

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

const QUIZ_COLUMNS =
  'id, class_id, meeting_id, title, description, duration_minutes, open_at, close_at, max_attempts, is_published, created_at'

const byOrder = (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)

// ----------------------------------------------------------------- daftar kuis
// Dosen: tiap kuis membawa questionCount dan stats {students, attempts}.
// Mahasiswa: tiap kuis membawa mine {attempts, grade}. (Jumlah soal tidak terlihat sebelum kuis dimulai.)
export async function fetchClassQuizzes(classId, userId, isLecturer) {
  const quizzes = unwrap(
    await supabase
      .from('quizzes')
      .select(`${QUIZ_COLUMNS}, questions:quiz_questions(count)`)
      .eq('class_id', classId)
      .order('created_at', { ascending: false }),
  )
  if (quizzes.length === 0) return { items: [], memberCount: 0 }

  const ids = quizzes.map((q) => q.id)
  const [attempts, grades, members] = await Promise.all([
    supabase.from('quiz_attempts').select('quiz_id, student_id, status, score, max_score').in('quiz_id', ids),
    supabase.from('grades').select('quiz_id, student_id, score, max_score').in('quiz_id', ids),
    isLecturer
      ? supabase.from('class_members').select('id', { count: 'exact', head: true }).eq('class_id', classId)
      : Promise.resolve({ count: 0, error: null }),
  ])
  const attemptRows = unwrap(attempts)
  const gradeRows = unwrap(grades)
  if (members.error) throw new Error(friendlyError(members.error))

  const items = quizzes.map((quiz) => {
    const mine = attemptRows.filter((a) => a.quiz_id === quiz.id)
    if (isLecturer) {
      const done = mine.filter((a) => a.status === 'submitted')
      return {
        ...quiz,
        questionCount: quiz.questions?.[0]?.count ?? 0,
        stats: { students: new Set(done.map((a) => a.student_id)).size, attempts: done.length },
      }
    }
    return {
      ...quiz,
      mine: {
        attempts: mine.filter((a) => a.student_id === userId),
        grade: gradeRows.find((g) => g.quiz_id === quiz.id && g.student_id === userId) || null,
      },
    }
  })
  return { items, memberCount: members.count ?? 0 }
}

// ----------------------------------------------------------------- satu kuis
// null jika kuis tidak ada, bukan bagian kelas ini, atau tidak boleh diakses (RLS)
export async function fetchQuizDetail(classId, quizId) {
  if (!UUID.test(classId) || !UUID.test(quizId)) return null
  const quiz = unwrap(
    await supabase
      .from('quizzes')
      .select(`${QUIZ_COLUMNS}, class:classes(id, name)`)
      .eq('id', quizId)
      .eq('class_id', classId)
      .maybeSingle(),
  )
  if (!quiz) return null
  const meetings = unwrap(
    await supabase.from('meetings').select('id, meeting_number, title').eq('class_id', classId).order('meeting_number'),
  )
  return { quiz, meetings }
}

// ------------------------------------------------------------ kelola kuis (dosen)
function quizPayload({ meetingId, title, description, durationMinutes, openAt, closeAt, maxAttempts }) {
  const duration = String(durationMinutes ?? '').trim()
  return {
    meeting_id: meetingId || null,
    title: title.trim(),
    description: clean(description),
    duration_minutes: duration === '' ? null : Number(duration),
    open_at: openAt,
    close_at: closeAt,
    max_attempts: Number(maxAttempts),
  }
}

// Mengembalikan id kuis baru (berstatus draf)
export async function createQuiz(classId, values) {
  const row = unwrap(
    await supabase.from('quizzes').insert({ class_id: classId, ...quizPayload(values) }).select('id').single(),
  )
  return row.id
}

export async function updateQuiz(id, values) {
  const rows = unwrap(await supabase.from('quizzes').update(quizPayload(values)).eq('id', id).select('id'))
  requireRows(rows, 'Kuis tidak ditemukan atau bukan milik Anda.')
}

export async function deleteQuiz(id) {
  const rows = unwrap(await supabase.from('quizzes').delete().eq('id', id).select('id'))
  requireRows(rows, 'Kuis tidak ditemukan atau bukan milik Anda.')
}

// Memeriksa kelengkapan soal sebelum kuis dipublikasikan. Mengembalikan pesan masalah, atau '' jika lengkap.
export function findQuizProblem(questions) {
  if (questions.length === 0) return 'Tambahkan minimal satu soal sebelum mempublikasikan kuis.'
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i]
    if (q.options.length < MIN_OPTIONS) return `Soal ${i + 1} harus punya minimal ${MIN_OPTIONS} pilihan jawaban.`
    if (!q.correctOptionId) return `Soal ${i + 1} belum memiliki kunci jawaban.`
  }
  return ''
}

export async function setQuizPublished(quizId, published) {
  if (published) {
    const problem = findQuizProblem((await fetchQuizEditor(quizId)).questions)
    if (problem) throw new Error(problem)
  }
  const rows = unwrap(await supabase.from('quizzes').update({ is_published: published }).eq('id', quizId).select('id'))
  requireRows(rows, 'Kuis tidak ditemukan atau bukan milik Anda.')
}

// ------------------------------------------------------------ soal (dosen)
// Soal beserta pilihan dan kunci jawaban. Hanya dosen pemilik kelas yang bisa membaca kunci (RLS).
export async function fetchQuizEditor(quizId) {
  const [questions, attempts] = await Promise.all([
    supabase
      .from('quiz_questions')
      .select('id, body, points, sort_order, options:quiz_options(id, body, sort_order), key:quiz_answer_keys(correct_option_id)')
      .eq('quiz_id', quizId),
    supabase.from('quiz_attempts').select('id', { count: 'exact', head: true }).eq('quiz_id', quizId),
  ])
  if (attempts.error) throw new Error(friendlyError(attempts.error))

  const list = unwrap(questions)
    .slice()
    .sort(byOrder)
    .map((q) => {
      // relasi satu-ke-satu bisa berupa objek atau larik, tergantung versi PostgREST
      const key = Array.isArray(q.key) ? q.key[0] : q.key
      return {
        id: q.id,
        body: q.body,
        points: Number(q.points),
        sort_order: q.sort_order,
        options: [...(q.options ?? [])].sort(byOrder),
        correctOptionId: key?.correct_option_id ?? null,
      }
    })
  return { questions: list, attemptCount: attempts.count ?? 0 }
}

// question = soal yang diedit (null untuk soal baru).
// options = [{ id?, body }] sesuai urutan tampil; correctIndex = indeks pilihan yang benar.
export async function saveQuestion({ quizId, question, body, points, options, correctIndex, nextOrder }) {
  const payload = { body: body.trim(), points: Number(points) }
  const created = !question
  let questionId = question?.id

  if (created) {
    const row = unwrap(
      await supabase.from('quiz_questions').insert({ quiz_id: quizId, sort_order: nextOrder, ...payload }).select('id').single(),
    )
    questionId = row.id
  } else {
    requireRows(
      unwrap(await supabase.from('quiz_questions').update(payload).eq('id', questionId).select('id')),
      'Soal tidak ditemukan atau bukan milik Anda.',
    )
  }

  try {
    // Pilihan yang dibuang dari formulir dihapus lebih dulu
    const keep = new Set(options.filter((o) => o.id).map((o) => o.id))
    const removed = (question?.options ?? []).map((o) => o.id).filter((id) => !keep.has(id))
    if (removed.length > 0) unwrap(await supabase.from('quiz_options').delete().in('id', removed))

    const finalIds = []
    for (let index = 0; index < options.length; index += 1) {
      const option = options[index]
      const optionPayload = { body: option.body.trim(), sort_order: index + 1 }
      if (option.id) {
        requireRows(
          unwrap(await supabase.from('quiz_options').update(optionPayload).eq('id', option.id).select('id')),
          'Pilihan jawaban tidak ditemukan.',
        )
        finalIds.push(option.id)
      } else {
        const row = unwrap(
          await supabase.from('quiz_options').insert({ question_id: questionId, ...optionPayload }).select('id').single(),
        )
        finalIds.push(row.id)
      }
    }

    // Kunci dipasang ulang setiap simpan (menghapus pilihan kunci otomatis menghapus kuncinya)
    unwrap(
      await supabase
        .from('quiz_answer_keys')
        .upsert({ question_id: questionId, correct_option_id: finalIds[correctIndex] }, { onConflict: 'question_id' }),
    )
  } catch (error) {
    // Soal baru yang gagal disimpan dibersihkan agar tidak tersisa soal tanpa kunci
    if (created) await supabase.from('quiz_questions').delete().eq('id', questionId)
    throw error
  }
}

export async function deleteQuestion(id) {
  const rows = unwrap(await supabase.from('quiz_questions').delete().eq('id', id).select('id'))
  requireRows(rows, 'Soal tidak ditemukan atau bukan milik Anda.')
}

// ------------------------------------------------------------ hasil (dosen)
export async function fetchQuizResults(quiz) {
  const [members, attempts, grades] = await Promise.all([
    supabase.from('class_members').select('id, student:profiles(id, full_name, email, nim_nip)').eq('class_id', quiz.class_id),
    supabase
      .from('quiz_attempts')
      .select('id, student_id, status, score, max_score, started_at, submitted_at')
      .eq('quiz_id', quiz.id),
    supabase.from('grades').select('student_id, score, max_score').eq('quiz_id', quiz.id),
  ])
  const attemptRows = unwrap(attempts)
  const gradeRows = unwrap(grades)

  return unwrap(members)
    .filter((m) => m.student)
    .map((m) => {
      const mine = attemptRows.filter((a) => a.student_id === m.student.id)
      const submitted = mine.filter((a) => a.status === 'submitted')
      const last = submitted.reduce((top, a) => (!top || new Date(a.submitted_at) > new Date(top.submitted_at) ? a : top), null)
      return {
        student: m.student,
        attempts: mine.length,
        submitted: submitted.length,
        inProgress: mine.some((a) => a.status === 'in_progress'),
        grade: gradeRows.find((g) => g.student_id === m.student.id) || null,
        lastAt: last?.submitted_at ?? null,
      }
    })
    .sort((a, b) => (a.student.full_name || '').localeCompare(b.student.full_name || '', 'id'))
}

// ------------------------------------------------------------ mahasiswa
export async function fetchMyQuiz(quizId, userId) {
  const [attempts, grade] = await Promise.all([
    supabase
      .from('quiz_attempts')
      .select('id, started_at, submitted_at, status, score, max_score')
      .eq('quiz_id', quizId)
      .eq('student_id', userId)
      .order('started_at', { ascending: true }),
    supabase.from('grades').select('score, max_score').eq('quiz_id', quizId).eq('student_id', userId).maybeSingle(),
  ])
  return { attempts: unwrap(attempts), grade: unwrap(grade) }
}

// Soal dan pilihan tanpa kunci. RLS hanya mengizinkan setelah mahasiswa memulai kuis.
export async function fetchQuizQuestions(quizId) {
  const rows = unwrap(
    await supabase
      .from('quiz_questions')
      .select('id, body, points, sort_order, options:quiz_options(id, body, sort_order)')
      .eq('quiz_id', quizId),
  )
  return rows
    .slice()
    .sort(byOrder)
    .map((q) => ({ ...q, points: Number(q.points), options: [...(q.options ?? [])].sort(byOrder) }))
}

// Memulai (atau melanjutkan) percobaan. Server memeriksa jadwal, batas percobaan, dan keanggotaan kelas.
export async function beginQuiz(quizId) {
  const attemptId = unwrap(await supabase.rpc('start_quiz', { p_quiz_id: quizId }))
  const attempt = unwrap(
    await supabase.from('quiz_attempts').select('id, started_at, status').eq('id', attemptId).single(),
  )
  const questions = await fetchQuizQuestions(quizId)
  if (questions.length === 0) throw new Error('Kuis ini belum memiliki soal.')
  return { attempt, questions }
}

// answers = { [questionId]: optionId }. Penilaian dilakukan di server.
export async function submitQuiz(attemptId, answers) {
  const list = Object.entries(answers)
    .filter(([, optionId]) => optionId)
    .map(([questionId, optionId]) => ({ question_id: questionId, option_id: optionId }))
  const result = unwrap(await supabase.rpc('submit_quiz', { p_attempt_id: attemptId, p_answers: list }))
  return { score: Number(result.score), max: Number(result.max_score) }
}

// Pembahasan benar/salah per soal untuk satu percobaan (kunci jawaban tidak ditampilkan)
export async function fetchAttemptReview(attemptId, quizId) {
  const [questions, answers] = await Promise.all([
    fetchQuizQuestions(quizId),
    supabase.from('quiz_answers').select('question_id, selected_option_id, is_correct').eq('attempt_id', attemptId),
  ])
  const byQuestion = new Map(unwrap(answers).map((a) => [a.question_id, a]))
  return questions.map((q) => ({ ...q, answer: byQuestion.get(q.id) || null }))
}
