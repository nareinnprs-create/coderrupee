import { afterEach, describe, expect, test } from "bun:test"
import { Option, Redacted } from "effect"
import { Flag } from "@coderrupee/core/flag/flag"
import { issueSession, SESSION_TTL_SECONDS, verifySession } from "@coderrupee/server/auth"
import { ServerAuth } from "../../src/server/auth"

const original = {
  CODERRUPEE_SERVER_PASSWORD: Flag.CODERRUPEE_SERVER_PASSWORD,
  CODERRUPEE_SERVER_USERNAME: Flag.CODERRUPEE_SERVER_USERNAME,
}

afterEach(() => {
  Flag.CODERRUPEE_SERVER_PASSWORD = original.CODERRUPEE_SERVER_PASSWORD
  Flag.CODERRUPEE_SERVER_USERNAME = original.CODERRUPEE_SERVER_USERNAME
})

describe("ServerAuth", () => {
  test("does not emit auth headers without a password", () => {
    Flag.CODERRUPEE_SERVER_PASSWORD = undefined
    Flag.CODERRUPEE_SERVER_USERNAME = "alice"

    expect(ServerAuth.header()).toBeUndefined()
    expect(ServerAuth.headers()).toBeUndefined()
  })

  test("defaults to the coderrupee username", () => {
    Flag.CODERRUPEE_SERVER_PASSWORD = "secret"
    Flag.CODERRUPEE_SERVER_USERNAME = undefined

    expect(ServerAuth.headers()).toEqual({
      Authorization: `Basic ${Buffer.from("coderrupee:secret").toString("base64")}`,
    })
  })

  test("uses the configured username", () => {
    Flag.CODERRUPEE_SERVER_PASSWORD = "secret"
    Flag.CODERRUPEE_SERVER_USERNAME = "alice"

    expect(ServerAuth.headers()).toEqual({
      Authorization: `Basic ${Buffer.from("alice:secret").toString("base64")}`,
    })
  })

  test("prefers explicit credentials", () => {
    Flag.CODERRUPEE_SERVER_PASSWORD = "secret"
    Flag.CODERRUPEE_SERVER_USERNAME = "alice"

    expect(ServerAuth.headers({ password: "cli-secret", username: "bob" })).toEqual({
      Authorization: `Basic ${Buffer.from("bob:cli-secret").toString("base64")}`,
    })
  })

  test("validates decoded credentials against effect config", () => {
    const config = { password: Option.some("secret"), username: "alice" }

    expect(ServerAuth.required(config)).toBe(true)
    expect(ServerAuth.authorized({ username: "alice", password: Redacted.make("secret") }, config)).toBe(true)
    expect(ServerAuth.authorized({ username: "coderrupee", password: Redacted.make("secret") }, config)).toBe(false)
  })

  test("accepts pairing session tokens as the password and rejects expired, tampered or rotated ones", () => {
    const config = { password: Option.some("secret"), username: "alice" }
    const now = Date.now()
    const token = issueSession(config, now)
    expect(token).toBeDefined()
    expect(verifySession(token!, config, now)).toBe(true)
    expect(verifySession(token!, config, now + SESSION_TTL_SECONDS * 1000)).toBe(false)
    expect(verifySession(`${token!}x`, config, now)).toBe(false)
    expect(verifySession(token!, { ...config, password: Option.some("rotated") }, now)).toBe(false)
    expect(issueSession({ ...config, password: Option.none() }, now)).toBeUndefined()

    expect(ServerAuth.authorized({ username: "alice", password: Redacted.make(token!) }, config)).toBe(true)
    expect(ServerAuth.authorized({ username: "alice", password: Redacted.make(`${token!}x`) }, config)).toBe(false)
  })
})
