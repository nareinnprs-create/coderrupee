import { describe, expect, test } from "bun:test"
import { RepoMap } from "@/session/repo-map"

const sample = `
import { x } from "./x"

export async function fetchUsers(page: number) {
  return x(page)
}

export class UserService {
  private cache = new Map()

  async list() {
    return []
  }

  clearCache() {
    this.cache.clear()
  }

  if (false) {
    notAName()
  }
}

export const createUser = async (input: unknown) => input

export interface UserOptions {
  size: number
}

export type UserResult = { ok: boolean }

const internal = () => 1
`

describe("repo map", () => {
  test("extracts exported functions, classes, arrow functions, types and methods", () => {
    const { file, symbols } = RepoMap.extractSymbols("src/user/service.ts", sample)
    expect(file).toBe("src/user/service.ts")
    expect(symbols).toContain("fetchUsers")
    expect(symbols).toContain("UserService")
    expect(symbols).toContain("createUser")
    expect(symbols).toContain("UserOptions")
    expect(symbols).toContain("UserResult")
    expect(symbols).toContain("list")
    expect(symbols).toContain("clearCache")
    expect(symbols).not.toContain("internal")
    expect(symbols).not.toContain("notAName")
    expect(symbols).not.toContain("if")
  })

  test("deduplicates names within a file", () => {
    const { symbols } = RepoMap.extractSymbols("a.ts", "export function run() {}\n  run()\n")
    expect(symbols).toEqual(["run"])
  })

  test("renders one line per file, relative to the root", () => {
    const map = RepoMap.render(
      [
        { file: "C:\\repo\\src\\a.ts", symbols: ["alpha"] },
        { file: "C:\\repo\\src\\deep\\b.ts", symbols: ["beta", "gamma"] },
        { file: "C:\\repo\\README.md", symbols: [] },
      ],
      "C:\\repo",
    )
    const lines = map.split("\n")
    expect(lines[0]).toBe("src/a.ts: alpha")
    expect(lines[1]).toBe("src/deep/b.ts: beta gamma")
    expect(lines).toHaveLength(2)
  })

  test("caps the map so it stays a summary", () => {
    const entries = Array.from({ length: 500 }, (_, i) => ({
      file: `src/f${i}.ts`,
      symbols: [`name${i}`, "x".repeat(50)],
    }))
    const map = RepoMap.render(entries, "src")
    expect(map.length).toBeLessThan(10_000)
    expect(map).toContain("more files not shown")
  })
})
