import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import {
  addBookmark,
  addFolder,
  Bookmarks,
  bookmarksInFolder,
  emptyBookmarks,
  findBookmark,
  isBookmarked,
  moveBookmark,
  removeBookmark,
  removeBookmarkByUrl,
  removeFolder,
  renameBookmark,
  renameFolder,
  suggestBookmarks,
} from "./bookmarks"

describe("browser bookmarks", () => {
  test("adds, deduplicates and titles bookmarks, ignoring addresses that cannot be bookmarked", () => {
    const state = addBookmark(emptyBookmarks, { id: "b1", url: "https://example.com/", now: 1 })

    expect(state.bookmarks).toEqual([{ id: "b1", url: "https://example.com/", title: "example.com", createdAt: 1 }])
    expect(isBookmarked(state, "https://example.com/")).toBe(true)
    expect(addBookmark(state, { id: "b2", url: "about:blank" })).toBe(state)

    const renamed = addBookmark(state, { id: "b3", url: "https://example.com/", title: "Example" })

    expect(renamed.bookmarks).toHaveLength(1)
    expect(findBookmark(renamed, "https://example.com/")?.title).toBe("Example")
    expect(Schema.decodeUnknownSync(Bookmarks)(renamed)).toEqual(renamed)
  })

  test("renames, moves and removes bookmarks and folders", () => {
    let state = addFolder(emptyBookmarks, { id: "f1", name: "Work", now: 1 })
    state = addBookmark(state, { id: "b1", url: "https://work.example/", title: "Work", folderId: "f1", now: 2 })
    state = addBookmark(state, { id: "b2", url: "https://home.example/", now: 3 })

    expect(bookmarksInFolder(state, "f1").map((item) => item.id)).toEqual(["b1"])
    expect(bookmarksInFolder(state, undefined).map((item) => item.id)).toEqual(["b2"])

    expect(renameFolder(state, "f1", "Projects").folders[0].name).toBe("Projects")
    expect(renameFolder(state, "f1", "  ").folders[0].name).toBe("Work")
    expect(renameBookmark(state, "b2", "Home").bookmarks.find((item) => item.id === "b2")?.title).toBe("Home")
    expect(moveBookmark(state, "b2", "f1").bookmarks.find((item) => item.id === "b2")?.folderId).toBe("f1")
    expect(moveBookmark(state, "b2", "missing")).toBe(state)

    const removed = removeBookmark(state, "b1")

    expect(removed.bookmarks.map((item) => item.id)).toEqual(["b2"])
    expect(removeBookmarkByUrl(removed, "https://home.example/").bookmarks).toEqual([])

    const unfiled = removeFolder(state, "f1")

    expect(unfiled.folders).toEqual([])
    expect(unfiled.bookmarks.find((item) => item.id === "b1")?.folderId).toBeUndefined()
  })

  test("suggests matching bookmarks with address completion", () => {
    let state = addBookmark(emptyBookmarks, { id: "b1", url: "https://docs.example/guide", title: "Guide", now: 1 })
    state = addBookmark(state, { id: "b2", url: "https://other.example/", title: "Other", now: 2 })

    expect(suggestBookmarks("docs", state, 5)).toEqual([
      {
        bookmark: state.bookmarks[0],
        url: "https://docs.example/guide",
        title: "Guide",
        completion: ".example/guide",
      },
    ])
    expect(suggestBookmarks("   ", state, 5)).toEqual([])
  })
})
