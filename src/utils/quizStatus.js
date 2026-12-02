// Status jendela waktu kuis (tidak bergantung pada siapa yang melihat)
export function quizWindow(quiz, now = Date.now()) {
  if (!quiz.is_published) return { key: 'draft', label: 'Draf', badge: 'text-bg-secondary' }
  if (quiz.open_at && new Date(quiz.open_at).getTime() > now) {
    return { key: 'upcoming', label: 'Belum dibuka', badge: 'text-bg-info' }
  }
  if (quiz.close_at && new Date(quiz.close_at).getTime() < now) {
    return { key: 'closed', label: 'Ditutup', badge: 'text-bg-danger' }
  }
  return { key: 'open', label: 'Dibuka', badge: 'text-bg-success' }
}

const percent = (score, max) => (Number(max) > 0 ? Math.round((Number(score) / Number(max)) * 100) : 0)

// attempts = percobaan milik mahasiswa; grade = nilai terbaik dari buku nilai (boleh null)
// Hasil: status untuk badge, serta apakah kuis boleh dimulai/dilanjutkan.
export function studentQuizState(quiz, attempts, grade, now = Date.now()) {
  const window = quizWindow(quiz, now)
  const inProgress = attempts.find((a) => a.status === 'in_progress') || null
  const submitted = attempts.filter((a) => a.status === 'submitted')
  const left = Math.max(0, quiz.max_attempts - attempts.length)

  let best = grade
  if (!best && submitted.length > 0) {
    best = submitted.reduce((top, a) => (Number(a.score) > Number(top.score) ? a : top), submitted[0])
  }

  let status
  if (inProgress) status = { key: 'in_progress', label: 'Sedang dikerjakan', badge: 'text-bg-warning' }
  else if (best) {
    status = {
      key: 'done',
      label: `Nilai ${Number(best.score)}/${Number(best.max_score)}`,
      badge: 'text-bg-success',
    }
  } else if (window.key !== 'open') status = window
  else status = { key: 'todo', label: 'Belum dikerjakan', badge: 'text-bg-secondary' }

  let canStart = false
  let reason = ''
  if (inProgress) canStart = true
  else if (window.key === 'upcoming') reason = 'Kuis belum dibuka.'
  else if (window.key === 'closed') reason = 'Kuis sudah ditutup.'
  else if (left <= 0) reason = 'Batas percobaan sudah habis.'
  else canStart = true

  return {
    status,
    canStart,
    reason,
    resume: Boolean(inProgress),
    attemptsLeft: left,
    best,
    bestPercent: best ? percent(best.score, best.max_score) : null,
    // Pembahasan benar/salah hanya dibuka bila tidak ada percobaan lagi, supaya tidak membocorkan jawaban
    reviewAllowed: submitted.length > 0 && !inProgress && (left <= 0 || window.key === 'closed'),
    lastSubmitted: submitted.length > 0 ? submitted[submitted.length - 1] : null,
  }
}

export function formatCountdown(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export const percentOf = percent
