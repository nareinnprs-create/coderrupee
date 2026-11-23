import { describe, expect, test } from "bun:test"
import { nodeRuntimeNotice, runToolRuntime, type ToolRuntimeInput } from "./tool-runtime-service"
import type { ManifestTool } from "./tool-runtime"

const tool = (name: string, version: string): ManifestTool => ({
  name,
  kind: "binary",
  version,
  sha256: "a".repeat(64),
  url: `https://example.com/${name}`,
})

function input(overrides: Partial<ToolRuntimeInput> = {}): ToolRuntimeInput {
  return {
    manifestURL: "https://example.com/manifest.json",
    policy: () => "auto",
    installed: async () => undefined,
    busy: async () => false,
    fetchManifest: async () => ({ version: 1, tools: [tool("rtk", "1.2.0")] }),
    install: async () => ({ status: "installed", version: "1.2.0" }),
    notify: () => {},
    bundled: ["rtk", "graphify"],
    ...overrides,
  }
}

describe("runToolRuntime", () => {
  test("does nothing without a manifest URL", async () => {
    expect(await runToolRuntime(input({ manifestURL: undefined }))).toEqual({
      status: "skipped",
      reason: "no-manifest",
    })
  })

  test("defers entirely while a session is busy", async () => {
    expect(await runToolRuntime(input({ busy: async () => true }))).toEqual({ status: "skipped", reason: "busy" })
  })

  test("skips an unreachable or malformed manifest", async () => {
    expect(await runToolRuntime(input({ fetchManifest: async () => undefined }))).toEqual({
      status: "skipped",
      reason: "unreachable",
    })
    expect(await runToolRuntime(input({ fetchManifest: async () => ({ tools: [] }) }))).toEqual({
      status: "skipped",
      reason: "unreachable",
    })
  })

  test("installs a newer tool and reports coverage", async () => {
    const calls: string[] = []
    const result = await runToolRuntime(
      input({
        installed: async (current) => (current.name === "rtk" ? "1.0.0" : undefined),
        install: async (current) => {
          calls.push(current.name)
          return { status: "installed", version: current.version }
        },
      }),
    )

    expect(calls).toEqual(["rtk"])
    expect(result).toMatchObject({
      status: "checked",
      installed: ["rtk"],
      coverage: { missing: [], uncovered: ["graphify"] },
    })
  })

  test("notifies instead of installing under the notify policy", async () => {
    const notices: string[] = []
    const result = await runToolRuntime(
      input({
        policy: () => "notify",
        installed: async () => "1.0.0",
        notify: (message) => notices.push(message),
      }),
    )
    expect(notices).toEqual(["rtk 1.2.0 is available"])
    expect(result).toMatchObject({ status: "checked", installed: [], notified: ["rtk"] })
  })

  test("pinned tools never install or notify", async () => {
    const result = await runToolRuntime(
      input({ policy: () => "pinned", installed: async () => "1.0.0" }),
    )
    expect(result).toMatchObject({ status: "checked", installed: [], notified: [] })
  })

  test("reports a rejected install and keeps going", async () => {
    const result = await runToolRuntime(
      input({ install: async () => ({ status: "rejected", reason: "checksum mismatch" }) }),
    )
    expect(result).toMatchObject({
      status: "checked",
      rejected: [{ name: "rtk", reason: "checksum mismatch" }],
    })
  })

  test("stops before installing when a session starts mid-pass", async () => {
    let busy = false
    const result = await runToolRuntime(
      input({
        busy: async () => {
          const current = busy
          busy = true
          return current
        },
      }),
    )
    expect(result).toEqual({ status: "skipped", reason: "busy" })
  })
})

describe("nodeRuntimeNotice", () => {
  test("stays quiet when the runtime satisfies the project", () => {
    expect(nodeRuntimeNotice({ engines: ">=18", runtime: "22.4.1" })).toBeUndefined()
    expect(nodeRuntimeNotice({ runtime: "22.4.1" })).toBeUndefined()
  })

  test("explains the gap without offering to replace the runtime", () => {
    const notice = nodeRuntimeNotice({ engines: ">=24", runtime: "22.4.1" })
    expect(notice).toContain("Node >=24")
    expect(notice).toContain("Node 22.4.1")
    expect(notice).toContain("Install Node 24")
  })
})
