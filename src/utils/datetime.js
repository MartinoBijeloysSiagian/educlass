const pad = (value) => String(value).padStart(2, '0')

// ISO (dari database) -> nilai untuk <input type="datetime-local"> dalam waktu lokal
export function toInputValue(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// Nilai <input type="datetime-local"> (waktu lokal) -> ISO untuk database
export function fromInputValue(value) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
