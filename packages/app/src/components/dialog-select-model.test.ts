import { describe, expect, test } from "bun:test"
import { withSections, nextRow, type ModelSection } from "./dialog-select-model-sections"
import { nextFavorite } from "../context/models-favorite"

type Row = { id: string; provider: string }
const key = (item: Row) => `${item.provider}:${item.id}`

describe("withSections", () => {
  const groups: ModelSection<Row>[] = [
    { category: "openai", items: [{ id: "gpt-5", provider: "openai" }] },
    { category: "anthropic", items: [{ id: "claude", provider: "anthropic" }] },
  ]

  test("leads favorites and recent sections, keeping members in their provider group", () => {
    const result = withSections({
      groups,
      favorites: [{ id: "claude", provider: "anthropic" }],
      recent: [{ id: "gpt-5", provider: "openai" }, { id: "claude", provider: "anthropic" }],
      titles: { favorite: "Favorites", recent: "Recent" },
      key,
    })

    expect(result.map((group) => group.category)).toEqual(["favorite", "recent", "openai", "anthropic"])
    expect(result[0].title).toBe("Favorites")
    expect(result[1].items.map((x) => x.id)).toEqual(["gpt-5"])
  })

  test("omits empty sections", () => {
    expect(
      withSections({ groups, favorites: [], recent: [], titles: { favorite: "F", recent: "R" }, key }),
    ).toEqual(groups)
  })
})

describe("nextRow", () => {
  const rows = [
    { id: "favorite:gpt-5", key: "openai:gpt-5" },
    { id: "openai:gpt-5", key: "openai:gpt-5" },
    { id: "anthropic:claude", key: "anthropic:claude" },
    { id: "action:manage", key: "action:manage" },
  ]

  test("skips the twin of a section copy", () => {
    expect(nextRow(rows, "favorite:gpt-5", 1)).toBe("anthropic:claude")
    expect(nextRow(rows, "anthropic:claude", 1)).toBe("action:manage")
  })

  test("wraps both directions", () => {
    expect(nextRow(rows, "action:manage", 1)).toBe("favorite:gpt-5")
    expect(nextRow(rows, "favorite:gpt-5", -1)).toBe("action:manage")
  })

  test("stays put when a model has no other row", () => {
    expect(nextRow([{ id: "openai:gpt-5", key: "openai:gpt-5" }], "openai:gpt-5", 1)).toBe("openai:gpt-5")
  })

  test("starts from the first row when active is unknown", () => {
    expect(nextRow(rows, "gone", 1)).toBe("anthropic:claude")
  })
})

describe("nextFavorite", () => {
  test("prepends a new favorite", () => {
    expect(nextFavorite([{ providerID: "a", modelID: "1" }], { providerID: "b", modelID: "2" })).toEqual([
      { providerID: "b", modelID: "2" },
      { providerID: "a", modelID: "1" },
    ])
  })

  test("removes an existing favorite", () => {
    expect(
      nextFavorite([{ providerID: "b", modelID: "2" }, { providerID: "a", modelID: "1" }], {
        providerID: "a",
        modelID: "1",
      }),
    ).toEqual([{ providerID: "b", modelID: "2" }])
  })
})
