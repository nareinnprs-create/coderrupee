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
    new Request(`http://localhost${route}`, {
      ...init,
      headers,
    }),
    context,
  )
}

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

describe("experimental voice and usage HttpApi", () => {
  test("lists voice models and rejects unsupported voice session models with a typed error", async () => {
    await using tmp = await tmpdir({ git: true })

    const models = await request("/api/experimental/voice/models", tmp.path)
    expect(models.status).toBe(200)
    const body = (await models.json()) as {
      data: {
        models: Array<{ model: string; provider: string; transports: string[]; available: boolean }>
        default?: string
      }
    }
    expect(body.data.models.map((item) => item.model)).toEqual([
      "gpt-live-1",
      "gpt-realtime-2.1",
      "grok-voice-3.0",
      "gemini-3.8-live",
    ])
    expect(body.data.models.find((item) => item.model === "gpt-live-1")).toMatchObject({
      model: "gpt-live-1",
      transports: ["webrtc"],
    })

    const invalid = await request("/api/experimental/voice/session", tmp.path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "unknown", transport: { type: "websocket" } }),
    })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toMatchObject({
      _tag: "InvalidRequestError",
      message: expect.stringContaining("Unsupported voice model: unknown"),
    })
  })

  test("usage limits answer null for local builds even when local cost budgets are configured", async () => {
    await using tmp = await tmpdir({
      git: true,
      config: { budget: { sessionMaxUsd: 5, projectMaxUsd: 10, period: "month" } },
    })

    const response = await request("/api/experimental/usage/limits", tmp.path)
    expect(response.status).toBe(200)
    const body = (await response.json()) as { location: { directory: string }; data: unknown }
    expect(body.location.directory).toBe(tmp.path)
    expect(body.data).toBeNull()
  })
})
