import { beforeEach, describe, expect, test } from "bun:test"
import { bulkSelection, bulkSessionKey } from "./bulk-selection"

describe("bulk selection", () => {
  beforeEach(() => bulkSelection.end())

  test("toggles keys and clears when the mode ends", () => {
    expect(bulkSessionKey("local", "ses_1")).toBe("local\u0000ses_1")
    bulkSelection.begin()
    expect(bulkSelection.active).toBe(true)
    bulkSelection.toggle("a")
    bulkSelection.toggle("b")
    expect(bulkSelection.selectedKeys()).toEqual(["a", "b"])
    bulkSelection.toggle("a")
    expect(bulkSelection.selectedKeys()).toEqual(["b"])
    bulkSelection.end()
    expect(bulkSelection.active).toBe(false)
    expect(bulkSelection.selectedKeys()).toEqual([])
  })
})
