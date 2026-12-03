import {shanghaiCalendarDate} from './calendar-date.ts'
import type { Entry, Photo } from './lib'

export type HomeMemory =
  | { key: string; kind: 'photos'; date: string | null; photos: Photo[] }
  | { key: string; kind: 'diary' | 'plan'; date: string | null; entry: Entry }


export function homeMemories(photos: Photo[], diaries: Entry[], plans: Entry[]): HomeMemory[] {
  const groups = new Map<string | null, Photo[]>()
  for (const photo of photos) {
    const date = photo.taken_on || null
    groups.set(date, [...(groups.get(date) || []), photo])
  }
  const memories: HomeMemory[] = [...groups].map(([date, items]) => ({ key: 'photos-' + (date || 'undated'), kind: 'photos', date, photos: items }))
  for (const entry of diaries) {
    if (entry.kind === 'diary' && !entry.private) memories.push({ key: entry.id, kind: 'diary', date: shanghaiCalendarDate(entry.created_at)||null, entry })
  }
  for (const entry of plans) {
    if (entry.kind !== 'diary' && entry.done && !entry.private) memories.push({ key: entry.id, kind: 'plan', date: entry.event_date || null, entry })
  }
  return memories.sort((a, b) => {
    if (a.date === b.date) return a.key.localeCompare(b.key)
    if (!a.date) return 1
    if (!b.date) return -1
    return b.date.localeCompare(a.date)
  })
}
