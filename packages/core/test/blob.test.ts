import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { BlobService } from "@coderrupee/core/blob"
import { Database } from "@coderrupee/core/database/database"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { testEffect } from "./lib/effect"

const it = testEffect(LayerNode.compile(LayerNode.group([Database.node, BlobService.node])))

describe("Blob CRUD", () => {
  it.live("creates, lists, reads content, updates and removes blobs over the media store", () =>
    Effect.gen(function* () {
      const blobs = yield* BlobService.Service
      const data = new TextEncoder().encode("hello blob")
      const created = yield* blobs.create({ mime: "text/plain", data, name: "hello.txt" })
      expect(created.mime).toBe("text/plain")
      expect(created.bytes).toBe(data.byteLength)

      const listed = yield* blobs.list()
      expect(listed.map((item) => item.id)).toEqual([created.id])
      expect(yield* blobs.get(created.id)).toEqual(created)

      const content = yield* blobs.content(created.id)
      expect(content.mime).toBe("text/plain")
      expect(new TextDecoder().decode(content.data)).toBe("hello blob")

      const updated = yield* blobs.update(created.id, { mime: "text/markdown", name: "renamed.md" })
      expect(updated.mime).toBe("text/markdown")

      expect(yield* blobs.remove(created.id)).toBe(true)
      expect(yield* blobs.list()).toHaveLength(0)
    }),
  )
})
