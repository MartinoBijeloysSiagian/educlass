const dateTimeFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export function formatDateTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : dateTimeFormat.format(date)
}

// "5 menit lalu", "2 jam lalu", dst.; lebih dari seminggu tampil sebagai tanggal
export function timeAgo(value) {
  if (!value) return '-'
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000)
  if (Number.isNaN(seconds)) return '-'
  if (seconds < 60) return 'baru saja'
  if (seconds < 3600) return `${Math.floor(seconds / 60)} menit lalu`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} jam lalu`
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)} hari lalu`
  return formatDateTime(value)
}

export function formatPercent(value) {
  return value === null || value === undefined ? '-' : `${Math.round(value)}%`
}

export function formatScore(score, max) {
  return `${Number(score)}/${Number(max)}`
}
