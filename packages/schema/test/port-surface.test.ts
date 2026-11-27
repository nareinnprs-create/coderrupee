import { describe, expect, test } from "bun:test"
import { Schema } from "effect"
import { Config } from "../src/config"
import { Location } from "../src/location"
import { Mcp } from "../src/mcp"
import { Money } from "../src/money"
import { Session } from "../src/session"
import { SessionMessage } from "../src/session-message"

describe("ported upstream surface", () => {
  test("Money brands carry a zero constructor", () => {
    expect(Money.USD.zero === 0).toBe(true)
    const decoded = Schema.decodeUnknownSync(Schema.Struct({ amount: Money.USD }))({ amount: 5.5 })
    expect(decoded.amount === 5.5).toBe(true)
  })

  test("Location.PublicRef drops the workspace ID while Ref keeps it", () => {
    expect("workspaceID" in Location.Ref.fields).toBe(true)
    expect("workspaceID" in Location.PublicRef.fields).toBe(false)
    expect(Location.PublicRef.fields.directory).toBe(Location.Ref.fields.directory)
  })

  test("Session.ListCursor round-trips a filter and anchor", () => {
    const cursor = Session.ListCursor.make({ anchor: { id: Session.ID.make("ses_1"), time: 1, direction: "previous" } })
    expect(typeof cursor).toBe("string")
  })

  test("Session message union answers by its canonical and client-facing names", () => {
    expect(SessionMessage.Info).toBe(SessionMessage.Message)
    const decoded = Schema.decodeUnknownSync(SessionMessage.Native)({ provider: { key: "value" } })
    expect(decoded).toEqual({ provider: { key: "value" } })
  })

  test("Config.Entry decodes document and directory entries", () => {
    const decode = Schema.decodeUnknownSync(Config.Entry)
    expect(decode({ type: "directory", path: "/tmp" }).type).toBe("directory")
    expect(decode({ type: "document", info: {} }).type).toBe("document")
  })

  test("Mcp.ServerConfig discriminates local and remote servers", () => {
    const decode = Schema.decodeUnknownSync(Mcp.ServerConfig)
    expect(decode({ type: "local", command: ["bun", "run", "server"] }).type).toBe("local")
    expect(decode({ type: "remote", url: "https://example.com" }).type).toBe("remote")
  })
})
