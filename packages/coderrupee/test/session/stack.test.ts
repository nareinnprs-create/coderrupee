import { describe, expect, test } from "bun:test"
import { stackRules } from "../../src/session/stack"

describe("stackRules", () => {
  test("costs nothing when the stack is absent or empty", () => {
    expect(stackRules(undefined)).toEqual([])
    expect(stackRules({})).toEqual([])
    expect(stackRules({ ponytail: false, caveman: false, rtk: false, graphify: false })).toEqual([])
  })

  test("emits only the enabled rule blocks", () => {
    const ponytail = stackRules({ ponytail: true })
    expect(ponytail).toHaveLength(1)
    expect(ponytail[0]).toContain('<active_stack name="ponytail">')
    expect(ponytail[0]).not.toContain("caveman")

    const caveman = stackRules({ caveman: true })
    expect(caveman).toHaveLength(1)
    expect(caveman[0]).toContain('<active_stack name="caveman">')
    expect(caveman[0]).toContain("Never compress away correctness")
  })

  test("keeps both blocks when both are enabled, in a stable order", () => {
    const rules = stackRules({ ponytail: true, caveman: true })
    expect(rules).toHaveLength(2)
    expect(rules[0]).toContain("ponytail")
    expect(rules[1]).toContain("caveman")
  })

  test("rtk and graphify add no prompt text", () => {
    expect(stackRules({ rtk: true, graphify: true })).toEqual([])
  })
})
