export type ModelSection<T> = { category: string; items: T[]; title?: string }

// Favorites and recent models lead the list until a search narrows it. They also stay in their provider group.
export function withSections<T>(input: {
  groups: ModelSection<T>[]
  favorites: T[]
  recent: T[]
  titles: { favorite: string; recent: string }
  key: (item: T) => string
}): ModelSection<T>[] {
  const favorites = new Set(input.favorites.map(input.key))

  const recent = input.recent.filter((item) => !favorites.has(input.key(item)))

  return [
    ...(input.favorites.length > 0
      ? [{ category: "favorite", title: input.titles.favorite, items: input.favorites }]
      : []),
    ...(recent.length > 0 ? [{ category: "recent", title: input.titles.recent, items: recent }] : []),
    ...input.groups,
  ]
}

// Steps to the next row for a different model, so a section copy never hands the arrow keys to its twin.
export function nextRow(rows: { id: string; key: string }[], active: string, delta: number) {
  const start = Math.max(rows.findIndex((row) => row.id === active), 0)
  const current = rows[start].key

  for (let step = 1; step <= rows.length; step++) {
    const index = (start + (delta < 0 ? rows.length - step : step)) % rows.length
    if (rows[index].key === current) continue
    return rows[index].id
  }

  return active
}
