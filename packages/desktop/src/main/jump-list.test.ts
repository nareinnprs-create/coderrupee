import { describe, expect, test } from "bun:test"
import { buildJumpList, parseRecentProjects } from "./jump-list"

describe("jump list", () => {
  test("builds tasks and a recent projects category", () => {
    const jumpList = buildJumpList({
      newSessionLabel: "New Session",
      quitLabel: "Quit",
      recentProjectsLabel: "CoderRupee",
      recentProjects: [
        { name: "Alpha", path: "C:/repo/alpha" },
        { name: "Beta", path: "C:/repo/My Beta" },
      ],
      execPath: "C:/Program Files/CoderRupee/CoderRupee.exe",
    })

    expect(jumpList).toEqual([
      {
        type: "tasks",
        items: [
          {
            type: "task",
            title: "New Session",
            program: "C:/Program Files/CoderRupee/CoderRupee.exe",
            args: "--new-session",
          },
          {
            type: "task",
            title: "Quit",
            program: "C:/Program Files/CoderRupee/CoderRupee.exe",
            args: "--quit",
          },
        ],
      },
      {
        type: "custom",
        name: "CoderRupee",
        items: [
          {
            type: "task",
            title: "Alpha",
            program: "C:/Program Files/CoderRupee/CoderRupee.exe",
            args: "C:/repo/alpha",
          },
          {
            type: "task",
            title: "Beta",
            program: "C:/Program Files/CoderRupee/CoderRupee.exe",
            args: '"C:/repo/My Beta"',
          },
        ],
      },
    ])
  })

  test("includes open project, new window, and settings tasks when labels are provided", () => {
    const jumpList = buildJumpList({
      newSessionLabel: "New Session",
      openProjectLabel: "Open Project...",
      newWindowLabel: "New Window",
      settingsLabel: "Settings",
      quitLabel: "Quit",
      recentProjectsLabel: "CoderRupee",
      recentProjects: [],
      execPath: "C:/CoderRupee.exe",
    })

    expect(jumpList[0]).toEqual({
      type: "tasks",
      items: [
        { type: "task", title: "New Session", program: "C:/CoderRupee.exe", args: "--new-session" },
        { type: "task", title: "Open Project...", program: "C:/CoderRupee.exe", args: "--open-project" },
        { type: "task", title: "New Window", program: "C:/CoderRupee.exe", args: "--new-window" },
        { type: "task", title: "Settings", program: "C:/CoderRupee.exe", args: "--settings" },
        { type: "task", title: "Quit", program: "C:/CoderRupee.exe", args: "--quit" },
      ],
    })
  })

  test("omits the recent category when there are no projects", () => {
    const jumpList = buildJumpList({
      newSessionLabel: "New Session",
      recentProjectsLabel: "CoderRupee",
      recentProjects: [],
      execPath: "C:/CoderRupee.exe",
    })
    expect(jumpList).toEqual([
      {
        type: "tasks",
        items: [
          {
            type: "task",
            title: "New Session",
            program: "C:/CoderRupee.exe",
            args: "--new-session",
          },
        ],
      },
    ])
  })
})

describe("parseRecentProjects", () => {
  test("keeps only valid entries, dedupes by path, and caps at ten", () => {
    const projects = parseRecentProjects([
      null,
      { name: 1, path: "x" },
      { name: "  ", path: "x" },
      { name: " A ", path: " /a " },
      { name: "Dup", path: "/a" },
      ...Array.from({ length: 12 }, (_, index) => ({ name: `P${index}`, path: `/p${index}` })),
    ])
    expect(projects).toHaveLength(10)
    expect(projects[0]).toEqual({ name: "A", path: "/a" })
    expect(projects[1]).toEqual({ name: "P0", path: "/p0" })
  })

  test("returns an empty list for non-arrays", () => {
    expect(parseRecentProjects(undefined)).toEqual([])
    expect(parseRecentProjects({ name: "A", path: "/a" })).toEqual([])
  })
})
