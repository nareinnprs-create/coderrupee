import { describe, expect, test } from "bun:test"
import { nodeRuntimeNotice, packageNodeEngines } from "../../src/util/node-runtime"

describe("packageNodeEngines", () => {
  test("reads a string engines.node", () => {
    expect(packageNodeEngines({ engines: { node: ">=22" } })).toBe(">=22")
    expect(packageNodeEngines({ engines: { node: "  >=24 <25 " } })).toBe(">=24 <25")
  })

  test("ignores anything else", () => {
    expect(packageNodeEngines(undefined)).toBeUndefined()
    expect(packageNodeEngines({})).toBeUndefined()
    expect(packageNodeEngines({ engines: {} })).toBeUndefined()
    expect(packageNodeEngines({ engines: { node: 22 } })).toBeUndefined()
    expect(packageNodeEngines({ engines: { node: "   " } })).toBeUndefined()
  })
})

describe("nodeRuntimeNotice", () => {
  test("stays quiet when the runtime satisfies the project", () => {
    expect(nodeRuntimeNotice({ engines: ">=18", runtime: "22.4.1" })).toBeUndefined()
    expect(nodeRuntimeNotice({ runtime: "22.4.1" })).toBeUndefined()
  })

  test("explains the gap without replacing the runtime", () => {
    const notice = nodeRuntimeNotice({ engines: ">=24", runtime: "22.4.1" })
    expect(notice).toContain("Node >=24")
    expect(notice).toContain("Node 22.4.1")
    expect(notice).toContain("Install Node 24")
  })
})
