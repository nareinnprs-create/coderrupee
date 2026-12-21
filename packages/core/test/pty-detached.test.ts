import { describe, expect, test } from "bun:test"
import { DetachedPty } from "@coderrupee/core/pty/detached"

const waitFor = async <A>(fn: () => Promise<A | undefined>, message: string, timeoutMs = 15_000) => {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const value = await fn()
    if (value !== undefined) return value
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(message)
}

describe("detached PTY helper", () => {
  test("spawns coderrupee-pty, publishes service.json, serves output and stops", async () => {
    const id = `pty_detached_${crypto.randomUUID().slice(0, 8)}`
    const record = await DetachedPty.spawnDetachedPty({
      id,
      command: process.execPath,
      args: ["-e", "console.log('detached-ready'); setInterval(() => {}, 1000)"],
      cwd: process.cwd(),
      title: "detached",
      size: { cols: 40, rows: 4 },
      sessionID: "ses_detached_test",
    })
    try {
      expect(record).toMatchObject({
        id,
        protocol: DetachedPty.PROTOCOL,
        features: { attach: true, replay: true, resize: true, write: true, snapshot: true, persistent: true },
      })
      expect(record.pid).toBeGreaterThan(0)
      expect(record.socket).toContain(":")
      expect(record.token.length).toBeGreaterThan(0)

      const onDisk = await DetachedPty.readServiceRecord(id)
      expect(onDisk).toEqual(record)

      const output = await waitFor(async () => {
        const response = await DetachedPty.request(record, "output")
        return typeof response.text === "string" && response.text.includes("detached-ready") ? response : undefined
      }, "detached PTY never produced output")
      expect(output.text).toContain("detached-ready")

      const info = await DetachedPty.request(record, "info")
      expect(info).toMatchObject({ ok: true, info: { id, title: "detached" } })

      await DetachedPty.stopDetachedPty(record)
      const removed = await waitFor(async () => {
        const current = await DetachedPty.readServiceRecord(id)
        return current === undefined ? true : undefined
      }, "detached PTY service record was not removed")
      expect(removed).toBe(true)
    } finally {
      await DetachedPty.stopDetachedPty(record).catch(() => undefined)
    }
  }, 30_000)
})
