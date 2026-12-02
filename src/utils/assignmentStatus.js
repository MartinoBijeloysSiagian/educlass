// Status tugas dari sisi mahasiswa. mine = { submission, grade } (boleh null).
export function studentStatus(assignment, mine) {
  const { submission = null, grade = null } = mine || {}
  if (grade) {
    return { key: 'graded', label: `Dinilai ${Number(grade.score)}/${Number(grade.max_score)}`, badge: 'text-bg-success' }
  }
  if (submission) {
    return submission.is_late
      ? { key: 'submitted', label: 'Dikumpulkan terlambat', badge: 'text-bg-warning' }
      : { key: 'submitted', label: 'Sudah dikumpulkan', badge: 'text-bg-primary' }
  }
  const past = assignment.due_at && new Date(assignment.due_at) < new Date()
  if (past && !assignment.allow_late) return { key: 'closed', label: 'Ditutup', badge: 'text-bg-danger' }
  if (past) return { key: 'late', label: 'Lewat tenggat', badge: 'text-bg-warning' }
  return { key: 'todo', label: 'Belum dikerjakan', badge: 'text-bg-secondary' }
}

// Pengumpulan sudah tidak diterima server (lewat tenggat dan tidak boleh terlambat)
export function isClosed(assignment) {
  return Boolean(assignment.due_at) && new Date(assignment.due_at) < new Date() && !assignment.allow_late
}
