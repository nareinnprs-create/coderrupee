import { describe, expect, test } from "bun:test"
import fs from "fs/promises"
import os from "os"
import path from "path"
import { Deploy } from "@/cli/cmd/deploy"

const makeDir = async (files: string[]) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "deploy-"))
  for (const file of files) await fs.writeFile(path.join(dir, file), "{}")
  return dir
}

describe("deploy target detection", () => {
  test("pages when a public assets dir sits next to the config", async () => {
    const dir = await makeDir(["wrangler.jsonc"])
    await fs.mkdir(path.join(dir, "public"), { recursive: true })
    await fs.writeFile(path.join(dir, "public", "index.html"), "hi")
    const target = await Deploy.detectTarget(dir, true)
    expect(target?.kind).toBe("pages")
    expect(target?.command.join(" ")).toContain("--prod")
  })

  test("workers without an assets dir; preview stays a dry-run", async () => {
    const dir = await makeDir(["wrangler.toml"])
    const target = await Deploy.detectTarget(dir, false)
    expect(target?.kind).toBe("workers")
    expect(target?.command.join(" ")).toContain("--dry-run")
  })

  test("undefined without a wrangler config", async () => {
    const dir = await makeDir(["README.md"])
    expect(await Deploy.detectTarget(dir, false)).toBeUndefined()
  })
})
