import { afterEach, describe, expect, test } from "bun:test"
import { Duration, Effect, Layer } from "effect"
import { Flag } from "@coderrupee/core/flag/flag"
import { ServerPairing } from "@coderrupee/server/pairing"
import { Server } from "../../src/server/server"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances } from "../fixture/fixture"

const original = {
  CODERRUPEE_SERVER_PASSWORD: Flag.CODERRUPEE_SERVER_PASSWORD,
  CODERRUPEE_SERVER_USERNAME: Flag.CODERRUPEE_SERVER_USERNAME,
  envPassword: process.env.CODERRUPEE_SERVER_PASSWORD,
  envUsername: process.env.CODERRUPEE_SERVER_USERNAME,
}
const auth = { username: "coderrupee", password: "pairing-secret" }

afterEach(async () => {
  Flag.CODERRUPEE_SERVER_PASSWORD = original.CODERRUPEE_SERVER_PASSWORD
  Flag.CODERRUPEE_SERVER_USERNAME = original.CODERRUPEE_SERVER_USERNAME
  if (original.envPassword === undefined) delete process.env.CODERRUPEE_SERVER_PASSWORD
  else process.env.CODERRUPEE_SERVER_PASSWORD = original.envPassword
  if (original.envUsername === undefined) delete process.env.CODERRUPEE_SERVER_USERNAME
  else process.env.CODERRUPEE_SERVER_USERNAME = original.envUsername
  await disposeAllInstances()
  await resetDatabase()
})

async function startListener() {
  Flag.CODERRUPEE_SERVER_PASSWORD = auth.password
  Flag.CODERRUPEE_SERVER_USERNAME = auth.username
  process.env.CODERRUPEE_SERVER_PASSWORD = auth.password
  process.env.CODERRUPEE_SERVER_USERNAME = auth.username
  return Server.listen({ hostname: "127.0.0.1", port: 0 })
}

const basic = (password = auth.password) => `Basic ${btoa(`${auth.username}:${password}`)}`

describe("local device pairing", () => {
  test("advertises local URLs and exchanges a single-use code for a session token", async () => {
    const listener = await startListener()
    try {
      const info = await fetch(new URL("/api/info", listener.url), { headers: { authorization: basic() } })
      expect(info.status).toBe(200)
      const body = (await info.json()) as { urls: string[] }
      expect(body.urls).toContain(listener.url.origin)

      const unauthorized = await fetch(new URL("/api/pair", listener.url), { method: "POST" })
      expect(unauthorized.status).toBe(401)

      const pair = await fetch(new URL("/api/pair", listener.url), {
        method: "POST",
        headers: { authorization: basic() },
      })
      expect(pair.status).toBe(200)
      const code = (await pair.json()) as { code: string; expires_in: number }
      expect(code.code.length).toBeGreaterThan(16)
      expect(code.expires_in).toBe(300)

      const connect = await fetch(new URL(`/auth/connect/${code.code}`, listener.url))
      expect(connect.status).toBe(200)
      const session = (await connect.json()) as { token: string }
      expect(session.token).toContain(".")

      const reused = await fetch(new URL(`/auth/connect/${code.code}`, listener.url))
      expect(reused.status).toBe(401)

      const withSession = await fetch(new URL("/api/info", listener.url), {
        headers: { authorization: basic(session.token) },
      })
      expect(withSession.status).toBe(200)

      const badSession = await fetch(new URL("/api/info", listener.url), {
        headers: { authorization: basic(`${session.token}x`) },
      })
      expect(badSession.status).toBe(401)
    } finally {
      await listener.stop(true)
    }
  }, 30_000)

  test("browser pairing redirects with a same-origin session cookie", async () => {
    const listener = await startListener()
    try {
      const pair = await fetch(new URL("/api/pair", listener.url), {
        method: "POST",
        headers: { authorization: basic() },
      })
      const { code } = (await pair.json()) as { code: string }

      const connect = await fetch(new URL(`/auth/connect/${code}`, listener.url), {
        headers: { accept: "text/html" },
        redirect: "manual",
      })
      expect(connect.status).toBeGreaterThanOrEqual(300)
      expect(connect.status).toBeLessThan(400)
      expect(connect.headers.get("location")).toBe("/")
      const cookie = connect.headers.get("set-cookie") ?? ""
      expect(cookie).toContain(`coderrupee_session_${listener.port}=`)
      const pairValue = cookie.split(";")[0]!

      const sameOrigin = await fetch(new URL("/api/info", listener.url), { headers: { cookie: pairValue } })
      expect(sameOrigin.status).toBe(200)

      const crossOrigin = await fetch(new URL("/api/info", listener.url), {
        headers: { cookie: pairValue, origin: "https://evil.example" },
      })
      expect(crossOrigin.status).toBe(401)

      const invalid = await fetch(new URL("/auth/connect/not-a-code", listener.url), {
        headers: { accept: "text/html" },
      })
      expect(invalid.status).toBe(401)
    } finally {
      await listener.stop(true)
    }
  }, 30_000)
})

describe("ServerPairing", () => {
  test("codes are single-use and expire after their TTL", async () => {
    const layer = Layer.effect(ServerPairing.Service, ServerPairing.make(Duration.millis(40)))
    await Effect.runPromise(
      Effect.gen(function* () {
        const pairing = yield* ServerPairing.Service
        const first = yield* pairing.issue()
        expect(yield* pairing.consume(first.code)).toBe(true)
        expect(yield* pairing.consume(first.code)).toBe(false)

        const expiring = yield* pairing.issue()
        yield* Effect.sleep("100 millis")
        expect(yield* pairing.consume(expiring.code)).toBe(false)
      }).pipe(Effect.provide(layer)),
    )
  })
})
