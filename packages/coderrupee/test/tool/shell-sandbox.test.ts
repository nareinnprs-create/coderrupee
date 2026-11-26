import { describe, expect, test } from "bun:test"
import { Sandbox } from "@/tool/shell/sandbox"

describe("sandbox docker args", () => {
  test("builds a run argv with the project mounted at /work", () => {
    const args = Sandbox.dockerArgs({
      image: "node:22-bookworm",
      mount: "C:/repo",
      containerWorkdir: "/work/packages/app",
      command: "bun test",
    })
    expect(args).toEqual([
      "run",
      "--rm",
      "-v",
      "C:/repo:/work",
      "-w",
      "/work/packages/app",
      "node:22-bookworm",
      "bash",
      "-c",
      "bun test",
    ])
  })

  test("normalizes windows paths for the mount", () => {
    expect(Sandbox.mountPath("C:\\repo\\project")).toBe("C:/repo/project")
    expect(Sandbox.mountPath("/tmp/repo/")).toBe("/tmp/repo")
  })

  test("maps a cwd inside the worktree to the container path", () => {
    expect(Sandbox.containerWorkdir("C:\\repo", "C:\\repo\\packages\\app")).toBe("/work/packages/app")
    expect(Sandbox.containerWorkdir("/repo", "/repo")).toBe("/work")
    expect(Sandbox.containerWorkdir("/repo", "/elsewhere")).toBe("/work")
  })
})
