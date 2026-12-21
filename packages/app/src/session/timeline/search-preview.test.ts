import { describe, expect, test } from "bun:test"
import { nextSearchPreview } from "./search-machine"

describe("Find previews", () => {
  test("previews the match a move would land on, wrapping both ways", () => {
    expect(nextSearchPreview(1, 4, 1)).toEqual({ index: 2, count: 4 })
    expect(nextSearchPreview(4, 4, 1)).toEqual({ index: 1, count: 4 })
    expect(nextSearchPreview(1, 4, -1)).toEqual({ index: 4, count: 4 })
    expect(nextSearchPreview(2, 4, -1)).toEqual({ index: 1, count: 4 })
  })

  test("has no preview without matches", () => {
    expect(nextSearchPreview(0, 0, 1)).toBeUndefined()
  })
})
