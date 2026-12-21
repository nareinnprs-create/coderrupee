import { describe, expect, test } from "bun:test"
import { Browser } from "@coderrupee/plugin-browser/rpc"
import { addBookmark, emptyBookmarks } from "./bookmarks"
import {
  addressRows,
  addressView,
  initialAddressState,
  nextAddressEpoch,
  transitionAddress,
  type AddressEpoch,
  type AddressRow,
} from "./address-machine"

const tabID = Browser.TabID.make("tab_22222222-2222-2222-2222-222222222222")
const blank = { tabID, url: "", loading: false, generation: 1, error: undefined }
const epoch: AddressEpoch = nextAddressEpoch(undefined, blank)
const bookmarks = addBookmark(emptyBookmarks, {
  id: "b1",
  url: "https://docs.example/guide",
  title: "Docs guide",
  now: 1,
}).bookmarks

describe("address machine bookmarks", () => {
  test("lists matching bookmarks and completes their address", () => {
    const focused = transitionAddress(initialAddressState, { type: "focused", epoch }).state
    const editing = transitionAddress(focused, {
      type: "input.changed",
      value: "docs",
      completing: true,
      visits: [],
      bookmarks,
    }).state
    const rows = addressRows(editing, [], bookmarks)

    expect(rows.map((row) => row.type)).toEqual(["bookmark", "search"])
    expect(rows[0]).toMatchObject({ type: "bookmark", url: "https://docs.example/guide", completion: ".example/guide" })
    expect(addressView(editing, epoch, rows).completion).toBe(".example/guide")
  })

  test("submitting a chosen bookmark navigates to its address", () => {
    const focused = transitionAddress(initialAddressState, { type: "focused", epoch }).state
    const editing = transitionAddress(focused, {
      type: "input.changed",
      value: "docs",
      completing: true,
      visits: [],
      bookmarks,
    }).state
    const submitted = transitionAddress(editing, {
      type: "submitted",
      epoch,
      visits: [],
      bookmarks,
      failed: false,
    })

    expect(submitted.effects).toEqual([
      { type: "navigate", tabID, url: "https://docs.example/guide" },
      { type: "blur-input" },
    ])
  })

  test("a bookmark row keeps its address when moving through the list", () => {
    const focused = transitionAddress(initialAddressState, { type: "focused", epoch }).state
    const editing = transitionAddress(focused, {
      type: "input.changed",
      value: "docs",
      completing: true,
      visits: [],
      bookmarks,
    }).state
    const rows: readonly AddressRow[] = addressRows(editing, [], bookmarks)

    expect(rows[0]?.type === "bookmark" && rows[0].url).toBe("https://docs.example/guide")
  })
})
