import { describe, expect, test } from "bun:test"
import { join } from "node:path"
import { hexDataDir, parseHexDiscovery } from "./hex"

describe("hex local API discovery", () => {
  test("resolves the data directory on each platform", () => {
    expect(hexDataDir("darwin", {}, "/Users/me")).toBe(join("/Users/me", "Library", "Application Support", "hex"))
    expect(hexDataDir("win32", { APPDATA: "C:\\Users\\me\\AppData\\Roaming" }, "C:\\Users\\me")).toBe(
      join("C:\\Users\\me\\AppData\\Roaming", "hex"),
    )
    expect(hexDataDir("linux", { XDG_DATA_HOME: "/home/me/.data" }, "/home/me")).toBe(
      join("/home/me/.data", "hex"),
    )
    expect(hexDataDir("linux", {}, "/home/me")).toBe(join("/home/me", ".local", "share", "hex"))
  })

  test("parses a valid local-api.json document", () => {
    expect(parseHexDiscovery(JSON.stringify({ port: 49731, token: "hex_a1b2", apiVersion: "2" }))).toEqual({
      url: "http://127.0.0.1:49731",
      token: "hex_a1b2",
    })
  })

  test("rejects malformed discovery files", () => {
    expect(parseHexDiscovery("not json")).toBeUndefined()
    expect(parseHexDiscovery(JSON.stringify({ port: 0, token: "hex" }))).toBeUndefined()
    expect(parseHexDiscovery(JSON.stringify({ port: 70000, token: "hex" }))).toBeUndefined()
    expect(parseHexDiscovery(JSON.stringify({ port: 49731, token: "" }))).toBeUndefined()
    expect(parseHexDiscovery(JSON.stringify({ port: 49731 }))).toBeUndefined()
    expect(parseHexDiscovery("[]")).toBeUndefined()
  })
})
