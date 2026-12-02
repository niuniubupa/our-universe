// Keep original indexes for the full-screen viewer, regardless of grouping order.
export function groupPhotosByDate<T extends { taken_on?: string | null; created_at: string }>(photos: T[]) {
  const groups = new Map<string, { photo: T; index: number }[]>()
  photos.forEach((photo,index) => {
    const date = photo.taken_on || ''
    const items = groups.get(date) || []
    items.push({ photo,index }); groups.set(date,items)
  })
  return [...groups].sort(([a],[b]) => a === '' ? 1 : b === '' ? -1 : b.localeCompare(a))
    .map(([date,items]) => ({ date, items: items.sort((a,b) => b.photo.created_at.localeCompare(a.photo.created_at)) }))
}
