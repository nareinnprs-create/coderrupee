import fs from "node:fs/promises"
import path from "node:path"
import { afterEach, describe, expect, test } from "bun:test"
import { Context } from "effect"
import { HttpApiApp } from "../../src/server/routes/instance/httpapi/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

const context = Context.empty() as Context.Context<unknown>

function request(route: string, directory: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-coderrupee-directory", directory)
  return HttpApiApp.webHandler().handler(
    new Request(`http://localhost${route}`, { ...init, headers }),
    context,
  )
}

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

describe("skill files and background jobs HttpApi", () => {
  test("reads skill files and returns typed not-found errors", async () => {
    await using tmp = await tmpdir({
      git: true,
      init: async (dir) => {
        const skill = path.join(dir, ".coderrupee", "skills", "demo")
        await fs.mkdir(skill, { recursive: true })
        await fs.writeFile(
          path.join(skill, "SKILL.md"),
          "---\nname: demo\ndescription: Demo skill\n---\nbody\n",
        )
        await fs.writeFile(path.join(skill, "reference.md"), "reference")
      },
    })

    const list = await request("/api/skill", tmp.path)
    expect(list.status).toBe(200)
    const body = (await list.json()) as { data: Array<{ name: string }> }
    expect(body.data.some((skill) => skill.name === "demo")).toBe(true)

    const found = await request("/api/experimental/skill/demo/file/SKILL.md", tmp.path)
    expect(found.status).toBe(200)
    expect(await found.text()).toBe("body\n")

    const reference = await request("/api/experimental/skill/demo/file/reference.md", tmp.path)
    expect(reference.status).toBe(200)
    expect(await reference.text()).toBe("reference")

    const missingFile = await request("/api/experimental/skill/demo/file/other.md", tmp.path)
    expect(missingFile.status).toBe(404)
    expect(await missingFile.json()).toMatchObject({ _tag: "FileNotFoundError" })

    const missingSkill = await request("/api/experimental/skill/missing/file/SKILL.md", tmp.path)
    expect(missingSkill.status).toBe(404)
    expect(await missingSkill.json()).toMatchObject({ _tag: "SkillNotFoundError" })
  })

  test("lists and cancels background jobs", async () => {
    await using tmp = await tmpdir({ git: true })

    const unknown = await request("/api/experimental/job?sessionID=ses_missing", tmp.path)
    expect(unknown.status).toBe(404)
    expect(await unknown.json()).toMatchObject({ _tag: "SessionNotFoundError" })

    const list = await request("/api/experimental/job", tmp.path)
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual({ data: [] })

    const cancel = await request("/api/experimental/job/job_missing/cancel", tmp.path, { method: "POST" })
    expect(cancel.status).toBe(204)
  })
})
