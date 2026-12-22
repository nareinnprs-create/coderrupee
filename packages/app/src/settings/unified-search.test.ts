import { describe, expect, test } from "bun:test"
import type { Project } from "@/runtime/server/types"
import { sessionMatchesProject } from "./unified-search"

const project = { id: "proj_1", worktree: "/work/app" } as Project

describe("unified search project narrowing", () => {
  test("keeps every session when no project is selected", () => {
    expect(sessionMatchesProject({ directory: "/elsewhere" }, undefined)).toBe(true)
  })

  test("matches project IDs, roots and nested directories", () => {
    expect(sessionMatchesProject({ project: { id: "proj_1", worktree: "/other" } }, project)).toBe(true)
    expect(sessionMatchesProject({ directory: "/work/app" }, project)).toBe(true)
    expect(sessionMatchesProject({ directory: "/work/app/packages/ui" }, project)).toBe(true)
    expect(sessionMatchesProject({ directory: "/work/app\\packages\\ui" }, project)).toBe(true)
    expect(sessionMatchesProject({ directory: "/work/application" }, project)).toBe(false)
    expect(sessionMatchesProject({}, project)).toBe(false)
  })
})
