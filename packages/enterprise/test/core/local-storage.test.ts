import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { Share } from "../../src/core/share"
import { Storage } from "../../src/core/storage"
import { Identifier } from "@coderrupee/core/util/identifier"

const original = {
  adapter: process.env.CODERRUPEE_STORAGE_ADAPTER,
  dir: process.env.CODERRUPEE_STORAGE_DIR,
}

let dir: string

beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "coderrupee-enterprise-storage-"))
  process.env.CODERRUPEE_STORAGE_ADAPTER = "local"
  process.env.CODERRUPEE_STORAGE_DIR = dir
})

afterAll(async () => {
  await rm(dir, { recursive: true, force: true })
  if (original.adapter === undefined) delete process.env.CODERRUPEE_STORAGE_ADAPTER
  else process.env.CODERRUPEE_STORAGE_ADAPTER = original.adapter
  if (original.dir === undefined) delete process.env.CODERRUPEE_STORAGE_DIR
  else process.env.CODERRUPEE_STORAGE_DIR = original.dir
})

describe("local storage adapter", () => {
  test("reads, writes, lists with ranges and removes keys on disk", async () => {
    await Storage.write(["test", "users", "user1"], { name: "user1" })
    await Storage.write(["test", "users", "user2"], { name: "user2" })
    await Storage.write(["test", "users", "user3"], { name: "user3" })

    expect(await Storage.read<{ name: string }>(["test", "users", "user2"])).toEqual({ name: "user2" })
    expect(await Storage.read<{ name: string }>(["test", "users", "missing"])).toBeUndefined()
    expect(await Storage.list({ prefix: ["test", "users"], after: "user1", before: "user3" })).toEqual([
      ["test", "users", "user2"],
    ])
    expect(await Storage.list({ prefix: ["test", "users"], limit: 2 })).toEqual([
      ["test", "users", "user1"],
      ["test", "users", "user2"],
    ])

    for (const key of await Storage.list({ prefix: ["test"] })) await Storage.remove(key)
    expect(await Storage.list({ prefix: ["test"] })).toEqual([])
  })

  test("creates, syncs, reads and removes a share locally", async () => {
    const sessionID = Identifier.descending()
    const share = await Share.create({ sessionID })
    expect(share.sessionID).toBe(sessionID)

    const part = (id: string, text: string): Share.Data => ({
      type: "part",
      data: { id, sessionID, messageID: "msg1", type: "text", text },
    })
    await Share.sync({ share: { id: share.id, secret: share.secret }, data: [part("part1", "Hello")] })
    await Share.sync({ share: { id: share.id, secret: share.secret }, data: [part("part1", "Hello updated")] })
    await Share.sync({ share: { id: share.id, secret: share.secret }, data: [part("part2", "World")] })

    const data = await Share.data(share.id)
    expect(data).toHaveLength(2)
    expect(data.find((item) => item.type === "part" && item.data.id === "part1")).toMatchObject({
      data: { text: "Hello updated" },
    })

    await Share.remove({ id: share.id, secret: share.secret })
    expect(await Share.get(share.id)).toBeUndefined()
    expect(await Share.data(share.id)).toEqual([])
  })
})
