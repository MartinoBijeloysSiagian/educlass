import { supabase } from './supabase.js'
import { friendlyError } from './dbError.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function unwrap({ data, error }) {
  if (error) throw new Error(friendlyError(error))
  return data
}

const clean = (value) => {
  const text = (value ?? '').trim()
  return text === '' ? null : text
}

// null jika pertemuan tidak ada, bukan bagian kelas ini, atau tidak boleh diakses (RLS)
export async function fetchMeetingDetail(classId, meetingId) {
  if (!UUID.test(classId) || !UUID.test(meetingId)) return null
  const meeting = unwrap(
    await supabase
      .from('meetings')
      .select('id, class_id, meeting_number, title, learning_objectives, scheduled_at, class:classes(id, name, lecturer_id)')
      .eq('id', meetingId)
      .eq('class_id', classId)
      .maybeSingle(),
  )
  if (!meeting) return null

  const [activities, materials] = await Promise.all([
    supabase
      .from('meeting_activities')
      .select('id, meeting_id, mode, title, description, starts_at, duration_minutes, location, sort_order, created_at')
      .eq('meeting_id', meetingId),
    supabase
      .from('materials')
      .select('id, class_id, meeting_id, title, description, kind, file_path, file_name, file_size, mime_type, external_url, created_at')
      .eq('meeting_id', meetingId)
      .order('created_at', { ascending: true }),
  ])

  const sorted = unwrap(activities).slice().sort((a, b) => {
    if (a.starts_at && b.starts_at) return new Date(a.starts_at) - new Date(b.starts_at)
    if (a.starts_at) return -1
    if (b.starts_at) return 1
    return a.sort_order - b.sort_order || new Date(a.created_at) - new Date(b.created_at)
  })
  return { meeting, activities: sorted, materials: unwrap(materials) }
}

export async function fetchClassMeetings(classId) {
  return unwrap(
    await supabase.from('meetings').select('id, meeting_number, title').eq('class_id', classId).order('meeting_number'),
  )
}

function payload({ mode, title, description, startsAt, duration, location }) {
  return {
    mode,
    title: title.trim(),
    description: clean(description),
    starts_at: startsAt,
    duration_minutes: duration === '' || duration === null ? null : Number(duration),
    location: mode === 'asynchronous' ? null : clean(location),
  }
}

export async function createActivity(meetingId, values, nextOrder) {
  unwrap(await supabase.from('meeting_activities').insert({ meeting_id: meetingId, sort_order: nextOrder, ...payload(values) }))
}

export async function updateActivity(id, values) {
  const rows = unwrap(await supabase.from('meeting_activities').update(payload(values)).eq('id', id).select('id'))
  if (!rows || rows.length === 0) throw new Error('Aktivitas tidak ditemukan.')
}

export async function deleteActivity(id) {
  const rows = unwrap(await supabase.from('meeting_activities').delete().eq('id', id).select('id'))
  if (!rows || rows.length === 0) throw new Error('Aktivitas tidak ditemukan.')
}
