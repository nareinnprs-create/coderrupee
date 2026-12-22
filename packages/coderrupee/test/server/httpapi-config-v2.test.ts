import { afterAll, afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Context } from "effect"
import { Global } from "@coderrupee/core/global"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, tmpdir } from "../fixture/fixture"

// Point the global config at a temp directory so PATCH requests never touch the developer's
// real config.
const previousConfigDir = Global.Path.config
const globalDir = await mkdtemp(path.join(os.tmpdir(), "coderrupee-config-v2-"))
;(Global.Path as { config: string }).config = globalDir
const { HttpApiApp } = await import("../../src/server/routes/instance/httpapi/server")

const context = Context.empty() as Context.Context<unknown>

function request(route: string, directory: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  headers.set("x-coderrupee-directory", directory)
  return HttpApiApp.webHandler().handler(new Request(`http://localhost${route}`, { ...init, headers }), context)
}

const json = {
  headers: { "content-type": "application/json" },
}

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

afterAll(async () => {
  ;(Global.Path as { config: string }).config = previousConfigDir
  await rm(globalDir, { recursive: true, force: true })
})

describe("v2 config and provider HttpApi", () => {
  test(
    "config.update preserves JSONC comments, accepts provider shapes and reloads v1 config",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      await writeFile(
        globalFile,
        [
          "{",
          "  // keep this comment",
          '  "$schema": "https://coderrupee.opraiz.com/config.json",',
          '  "username": "before",',
          "}",
          "",
        ].join("\n"),
      )

      const patched = await request("/api/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({
          username: "after",
          model: "custom/chat",
          provider: {
            custom: {
              npm: "@ai-sdk/openai-compatible",
              name: "Custom",
              options: { apiKey: "secret", baseURL: "https://custom.test/v1" },
              models: {
                chat: {
                  name: "Chat",
                  limit: { context: 32000, output: 4096 },
                  cost: { input: 1, output: 2 },
                },
              },
            },
          },
          providers: {
            plural: {
              name: "Plural",
              api: {
                type: "aisdk",
                package: "@ai-sdk/openai-compatible",
                url: "https://plural.test/v1",
                settings: { apiKey: "secret" },
              },
              models: { chat: { name: "Plural Chat", limit: { context: 16000, output: 2048 } } },
            },
          },
        }),
      })
      expect(patched.status).toBe(204)

      const written = await readFile(globalFile, "utf8")
      expect(written).toContain("// keep this comment")
      expect(written).toContain('"username": "after"')
      expect(written).toContain('"custom"')
      expect(written).toContain('"plural"')
      expect(written).not.toContain('"providers"')

      const configResponse = await request("/api/config", project.path)
      expect(configResponse.status).toBe(200)
      const configBody = (await configResponse.json()) as {
        info: { username?: string; model?: string; provider?: Record<string, { name?: string }> }
      }[]
      expect(configBody[0]?.info).toMatchObject({
        username: "after",
        model: "custom/chat",
        provider: {
          custom: { name: "Custom" },
          plural: { name: "Plural" },
        },
      })

      const invalid = await request("/api/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ permissions: [] }),
      })
      expect(invalid.status).toBe(400)
    },
    60_000,
  )

  test(
    "experimental config update accepts provider fields and preserves JSONC comments",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      await writeFile(
        globalFile,
        ["{", "  // experimental comment", '  "username": "before",', "}", ""].join("\n"),
      )

      const patched = await request("/api/experimental/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({
          provider: {
            experimental: {
              npm: "@ai-sdk/openai-compatible",
              name: "Experimental",
              options: { apiKey: "secret", baseURL: "https://exp.test/v1" },
              models: { m1: { name: "Model One", limit: { context: 16000, output: 2048 } } },
            },
          },
        }),
      })
      expect(patched.status).toBe(204)

      const written = await readFile(globalFile, "utf8")
      expect(written).toContain("// experimental comment")
      expect(written).toContain('"experimental"')
      expect(written).toContain('"Model One"')

      const invalid = await request("/api/experimental/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({
          provider: {
            bad: {
              models: { m: { limit: { context: "nope", output: 1 } } },
            },
          },
        }),
      })
      expect(invalid.status).toBe(400)
    },
    60_000,
  )

  test(
    "provider and model endpoints honor v1 project config, disabled providers and default model",
    async () => {
      await using project = await tmpdir({
        git: true,
        config: {
          model: "enabled/chat",
          disabled_providers: ["disabled"],
          provider: {
            enabled: {
              npm: "@ai-sdk/openai-compatible",
              name: "Enabled",
              options: { apiKey: "secret", baseURL: "https://enabled.test/v1" },
              models: {
                chat: {
                  name: "Chat",
                  limit: { context: 64000, output: 2048 },
                  cost: { input: 0.5, output: 1.5 },
                },
              },
            },
            disabled: {
              npm: "@ai-sdk/openai-compatible",
              name: "Disabled",
              options: { apiKey: "secret", baseURL: "https://disabled.test/v1" },
              models: { chat: {} },
            },
          },
        },
      })

      const providers = (await (await request("/api/provider", project.path)).json()) as {
        data: { id: string; name: string; integrationID?: string; api: { url?: string } }[]
      }
      expect(providers.data.find((provider) => provider.id === "enabled")).toMatchObject({
        id: "enabled",
        name: "Enabled",
        integrationID: "enabled",
        api: { url: "https://enabled.test/v1" },
      })
      expect(providers.data.map((provider) => provider.id)).not.toContain("disabled")

      const models = (await (await request("/api/model", project.path)).json()) as {
        data: {
          providerID: string
          id: string
          name: string
          limit: { context: number; output: number }
          cost: { input: number; output: number; cache: { read: number; write: number } }[]
        }[]
      }
      expect(models.data.find((model) => model.providerID === "enabled" && model.id === "chat")).toMatchObject({
        name: "Chat",
        limit: { context: 64000, output: 2048 },
        cost: [{ input: 0.5, output: 1.5, cache: { read: 0, write: 0 } }],
      })
      expect(models.data.some((model) => model.providerID === "disabled")).toBe(false)

      const fallback = (await (await request("/api/model/default", project.path)).json()) as {
        data: { providerID: string; id: string } | null
      }
      expect(fallback.data).toMatchObject({ providerID: "enabled", id: "chat" })
    },
    60_000,
  )
})
