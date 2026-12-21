import { Schema } from "effect"
import { completion } from "./history/page"
import { matchQuality, MISS, parseQuery, searchText } from "./history/match"

/** One saved page. `folderId` is undefined for a bookmark on the bar's root. */
export const Bookmark = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  title: Schema.String,
  folderId: Schema.optionalKey(Schema.String),
  createdAt: Schema.Finite,
})

export type Bookmark = typeof Bookmark.Type

/** One folder of bookmarks. Folders are one level deep. */
export const BookmarkFolder = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  createdAt: Schema.Finite,
})

export type BookmarkFolder = typeof BookmarkFolder.Type

/** The browser's bookmarks, kept on this device. */
export const Bookmarks = Schema.Struct({
  bookmarks: Schema.Array(Bookmark),
  folders: Schema.Array(BookmarkFolder),
})

export type Bookmarks = typeof Bookmarks.Type

export const emptyBookmarks: Bookmarks = { bookmarks: [], folders: [] }

const MAX_TITLE = 200

/** Addresses that can be bookmarked: web pages and session-local file/artifact views. */
export function bookmarkable(url: string) {
  if (url === "about:blank" || !URL.canParse(url)) return false

  return /^(https?|file|workspace|artifact):/i.test(url)
}

function key(url: string) {
  return url
}

function withFolder(bookmark: Bookmark, folderId: string | undefined): Bookmark {
  if (folderId) return { ...bookmark, folderId }

  return { id: bookmark.id, url: bookmark.url, title: bookmark.title, createdAt: bookmark.createdAt }
}

function title(value: string | undefined, url: string) {
  const trimmed = value?.trim() ?? ""

  if (trimmed) return trimmed.slice(0, MAX_TITLE)

  if (URL.canParse(url)) {
    const parsed = new URL(url)

    return (parsed.host || parsed.pathname || url).slice(0, MAX_TITLE)
  }

  return url.slice(0, MAX_TITLE)
}

export function findBookmark(state: Bookmarks, url: string) {
  return state.bookmarks.find((item) => key(item.url) === key(url))
}

export function isBookmarked(state: Bookmarks, url: string) {
  return findBookmark(state, url) !== undefined
}

export function addBookmark(
  state: Bookmarks,
  input: { readonly id: string; readonly url: string; readonly title?: string; readonly folderId?: string; readonly now?: number },
): Bookmarks {
  if (!bookmarkable(input.url)) return state
  const folderId = input.folderId && state.folders.some((folder) => folder.id === input.folderId) ? input.folderId : undefined
  const existing = findBookmark(state, input.url)

  if (existing) {
    const nextTitle = title(input.title ?? existing.title, input.url)

    if (nextTitle === existing.title && folderId === existing.folderId) return state

    return {
      ...state,
      bookmarks: state.bookmarks.map((item) =>
        item.id === existing.id ? withFolder({ ...item, title: nextTitle }, folderId) : item,
      ),
    }
  }

  const bookmark: Bookmark = {
    id: input.id,
    url: input.url,
    title: title(input.title, input.url),
    ...(folderId ? { folderId } : {}),
    createdAt: input.now ?? Date.now(),
  }

  return { ...state, bookmarks: [...state.bookmarks, bookmark] }
}

export function removeBookmark(state: Bookmarks, id: string): Bookmarks {
  if (!state.bookmarks.some((item) => item.id === id)) return state

  return { ...state, bookmarks: state.bookmarks.filter((item) => item.id !== id) }
}

export function removeBookmarkByUrl(state: Bookmarks, url: string): Bookmarks {
  const existing = findBookmark(state, url)

  return existing ? removeBookmark(state, existing.id) : state
}

export function renameBookmark(state: Bookmarks, id: string, name: string): Bookmarks {
  const next = name.trim()

  if (!next) return state

  return {
    ...state,
    bookmarks: state.bookmarks.map((item) =>
      item.id === id && item.title !== next ? { ...item, title: next.slice(0, MAX_TITLE) } : item,
    ),
  }
}

export function moveBookmark(state: Bookmarks, id: string, folderId: string | undefined): Bookmarks {
  if (folderId && !state.folders.some((folder) => folder.id === folderId)) return state

  return {
    ...state,
    bookmarks: state.bookmarks.map((item) =>
      item.id === id && item.folderId !== folderId ? withFolder(item, folderId) : item,
    ),
  }
}

export function addFolder(
  state: Bookmarks,
  input: { readonly id: string; readonly name: string; readonly now?: number },
): Bookmarks {
  const name = input.name.trim()

  if (!name || state.folders.some((folder) => folder.id === input.id)) return state

  return {
    ...state,
    folders: [...state.folders, { id: input.id, name: name.slice(0, MAX_TITLE), createdAt: input.now ?? Date.now() }],
  }
}

export function renameFolder(state: Bookmarks, id: string, name: string): Bookmarks {
  const next = name.trim()

  if (!next) return state

  return {
    ...state,
    folders: state.folders.map((folder) =>
      folder.id === id && folder.name !== next ? { ...folder, name: next.slice(0, MAX_TITLE) } : folder,
    ),
  }
}

export function removeFolder(state: Bookmarks, id: string): Bookmarks {
  if (!state.folders.some((folder) => folder.id === id)) return state

  return {
    folders: state.folders.filter((folder) => folder.id !== id),
    bookmarks: state.bookmarks.map((item) => (item.folderId === id ? withFolder(item, undefined) : item)),
  }
}

export function bookmarksInFolder(state: Bookmarks, folderId: string | undefined) {
  return state.bookmarks.filter((item) => item.folderId === folderId)
}

export type BookmarkSuggestion = {
  readonly bookmark: Bookmark
  readonly url: string
  readonly title: string
  readonly completion: string | undefined
}

/** Bookmarks matching what the person typed, best first, with address completion like history pages. */
export function suggestBookmarks(text: string, state: Bookmarks, limit: number): BookmarkSuggestion[] {
  const query = parseQuery(text)

  if (!query) return []

  return state.bookmarks
    .flatMap((bookmark) => {
      const quality = matchQuality(query, searchText(bookmark.url, bookmark.title))

      return quality === MISS ? [] : [{ bookmark, quality }]
    })
    .toSorted((a, b) => b.quality - a.quality || b.bookmark.createdAt - a.bookmark.createdAt)
    .slice(0, limit)
    .map(({ bookmark }) => ({
      bookmark,
      url: bookmark.url,
      title: bookmark.title,
      completion: completion(text.trimStart(), bookmark.url),
    }))
}
