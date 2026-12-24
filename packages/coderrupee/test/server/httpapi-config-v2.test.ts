import { afterAll, afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Context } from "effect"
import { Global } from "@coderrupee/core/global"
import { openCodeEventAliasesEnabled, setOpenCodeEventAliases } from "@coderrupee/core/event"
import { GlobalBus } from "@/bus/global"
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
    "experimental event alias config prefers coderrupee_event_aliases and keeps the legacy key",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      await writeFile(globalFile, "{\n}\n")
      try {
        const preferred = await request("/api/experimental/config", project.path, {
          method: "PATCH",
          ...json,
          body: JSON.stringify({
            experimental: { coderrupee_event_aliases: false, opencode_event_aliases: true },
          }),
        })
        expect(preferred.status).toBe(204)
        expect(openCodeEventAliasesEnabled()).toBe(false)
        expect(await readFile(globalFile, "utf8")).toContain('"coderrupee_event_aliases": false')

        const legacy = await request("/api/experimental/config", project.path, {
          method: "PATCH",
          ...json,
          body: JSON.stringify({ experimental: { opencode_event_aliases: false } }),
        })
        expect(legacy.status).toBe(204)
        expect(openCodeEventAliasesEnabled()).toBe(false)
      } finally {
        setOpenCodeEventAliases(undefined)
      }
    },
    60_000,
  )

  test(
    "experimental config rejects v2-only permissions, strips empty shell and preserves JSONC",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      const original = ["{", "  // keep comment", '  "username": "before",', '  "shell": "bash",', "}", ""].join("\n")
      await writeFile(globalFile, original)

      const rejected = await request("/api/experimental/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ permissions: [] }),
      })
      expect(rejected.status).toBe(400)
      expect(await readFile(globalFile, "utf8")).toBe(original)

      const disposed = new Promise<void>((resolve) => {
        const handler = (event: { payload: { type: string } }) => {
          if (event.payload.type !== "global.disposed") return
          GlobalBus.off("event", handler)
          resolve()
        }
        GlobalBus.on("event", handler)
      })
      const cleared = await request("/api/experimental/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ shell: "" }),
      })
      expect(cleared.status).toBe(204)
      await disposed
      const written = await readFile(globalFile, "utf8")
      expect(written).toContain("// keep comment")
      expect(written).not.toContain('"shell"')

      const mixed = await request("/api/experimental/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ agents: { reviewer: { system: "x" } } }),
      })
      expect(mixed.status).toBe(204)
    },
    60_000,
  )

  test(
    "experimental config migrates raw v2 providers with partial patches intact",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      await writeFile(
        globalFile,
        JSON.stringify(
          {
            providers: {
              plural: {
                name: "Plural",
                api: {
                  type: "aisdk",
                  package: "@ai-sdk/openai-compatible",
                  url: "https://plural.test/v1",
                  settings: { apiKey: "secret" },
                },
                models: { one: { name: "One" }, two: { name: "Two" } },
              },
            },
            disabled_providers: ["other"],
          },
          null,
          2,
        ),
      )

      const patched = await request("/api/experimental/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ provider: { plural: { models: { two: null } } } }),
      })
      expect(patched.status).toBe(204)
      const written = JSON.parse(await readFile(globalFile, "utf8")) as {
        providers?: unknown
        provider?: { plural?: { name?: string; options?: Record<string, unknown>; models?: Record<string, unknown> } }
      }
      expect(written.providers).toBeUndefined()
      expect(written.provider?.plural?.name).toBe("Plural")
      expect(written.provider?.plural?.options?.apiKey).toBe("secret")
      expect(Object.keys(written.provider?.plural?.models ?? {})).toEqual(["one"])
    },
    60_000,
  )

  test(
    "config redacts secrets, preserves them on redacted patches and supports tombstones",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      await writeFile(
        globalFile,
        [
          "{",
          '  "provider": {',
          '    "custom": {',
          '      "npm": "@ai-sdk/openai-compatible",',
          '      "name": "Custom",',
          '      "options": { "apiKey": "secret-key", "baseURL": "https://old.test/v1", "headers": { "Authorization": "Bearer secret" } },',
          '      "models": { "one": { "name": "One" }, "two": { "name": "Two" } }',
          "    }",
          "  }",
          "}",
          "",
        ].join("\n"),
      )

      const before = (await (await request("/api/config", project.path)).json()) as {
        info: { provider: { custom: { options: { apiKey: string; baseURL: string; headers: { Authorization: string } } } } }
      }[]
      expect(before[0]?.info.provider.custom.options.apiKey).toBe("[redacted]")
      expect(before[0]?.info.provider.custom.options.headers.Authorization).toBe("[redacted]")

      const preserved = await request("/api/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({
          provider: {
            custom: {
              options: { apiKey: "[redacted]", baseURL: "https://new.test/v1" },
              models: { two: null },
            },
          },
        }),
      })
      expect(preserved.status).toBe(204)
      const afterPreserve = JSON.parse(await readFile(globalFile, "utf8")) as {
        provider: { custom: { options: { apiKey: string; baseURL: string }; models: Record<string, unknown> } }
      }
      expect(afterPreserve.provider.custom.options.apiKey).toBe("secret-key")
      expect(afterPreserve.provider.custom.options.baseURL).toBe("https://new.test/v1")
      expect(Object.keys(afterPreserve.provider.custom.models)).toEqual(["one"])

      const removedKey = await request("/api/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ provider: { custom: { options: { apiKey: null } } } }),
      })
      expect(removedKey.status).toBe(204)
      const afterKey = JSON.parse(await readFile(globalFile, "utf8")) as {
        provider: { custom: { options: Record<string, unknown> } }
      }
      expect(afterKey.provider.custom.options).not.toHaveProperty("apiKey")
      expect(afterKey.provider.custom.options.baseURL).toBe("https://new.test/v1")

      const removedProvider = await request("/api/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ provider: { custom: { $delete: true } } }),
      })
      expect(removedProvider.status).toBe(204)
      const afterProvider = JSON.parse(await readFile(globalFile, "utf8")) as { provider?: Record<string, unknown> }
      expect(afterProvider.provider ?? {}).not.toHaveProperty("custom")
    },
    60_000,
  )

  test(
    "reads and writes V2 providers through the V1 runtime without mixed config corruption",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      await writeFile(
        globalFile,
        [
          "{",
          '  "providers": {',
          '    "plural": {',
          '      "name": "Plural",',
          '      "api": { "type": "aisdk", "package": "@ai-sdk/openai-compatible", "url": "https://plural.test/v1", "settings": { "apiKey": "secret" } },',
          '      "models": { "one": { "name": "One" }, "two": { "name": "Two" } }',
          "    }",
          "  },",
          '  "disabled_providers": ["other"]',
          "}",
          "",
        ].join("\n"),
      )

      const read = (await (await request("/api/config", project.path)).json()) as {
        info: { provider?: Record<string, { name?: string; models?: Record<string, unknown> }> }
      }[]
      expect(read[0]?.info.provider?.plural).toMatchObject({
        name: "Plural",
        models: { one: { name: "One" }, two: { name: "Two" } },
      })

      const patched = await request("/api/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({ providers: { plural: { models: { two: null } } } }),
      })
      expect(patched.status).toBe(204)
      const written = JSON.parse(await readFile(globalFile, "utf8")) as {
        providers?: unknown
        provider?: { plural?: { name?: string; models?: Record<string, unknown> } }
      }
      expect(written.providers).toBeUndefined()
      expect(written.provider?.plural?.name).toBe("Plural")
      expect(Object.keys(written.provider?.plural?.models ?? {})).toEqual(["one"])
    },
    60_000,
  )

  test(
    "global config redacts secrets and preserves them on redacted patches",
    async () => {
      await using project = await tmpdir({ git: true })
      const globalFile = path.join(globalDir, "coderrupee.jsonc")
      await writeFile(
        globalFile,
        JSON.stringify(
          {
            provider: {
              custom: {
                npm: "@ai-sdk/openai-compatible",
                name: "Custom",
                options: { apiKey: "global-secret", baseURL: "https://custom.test/v1" },
              },
            },
          },
          null,
          2,
        ),
      )

      const read = await request("/global/config", project.path)
      expect(read.status).toBe(200)
      const body = (await read.json()) as {
        provider: { custom: { options: { apiKey: string; baseURL: string } } }
      }
      expect(body.provider.custom.options.apiKey).toBe("[redacted]")
      expect(body.provider.custom.options.baseURL).toBe("https://custom.test/v1")

      const patched = await request("/global/config", project.path, {
        method: "PATCH",
        ...json,
        body: JSON.stringify({
          provider: {
            custom: {
              npm: "@ai-sdk/openai-compatible",
              name: "Custom 2",
              options: { apiKey: "[redacted]", baseURL: "https://custom.test/v1" },
            },
          },
        }),
      })
      expect(patched.status).toBe(200)
      const written = JSON.parse(await readFile(globalFile, "utf8")) as {
        provider: { custom: { name: string; options: { apiKey: string } } }
      }
      expect(written.provider.custom.name).toBe("Custom 2")
      expect(written.provider.custom.options.apiKey).toBe("global-secret")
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
