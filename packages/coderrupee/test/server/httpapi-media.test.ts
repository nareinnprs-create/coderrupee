import { afterEach, describe, expect } from "bun:test"
import { createHash } from "node:crypto"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Database } from "@coderrupee/core/database/database"
import { Effect, Layer } from "effect"
import { HttpClientResponse } from "effect/http"
import { Session } from "@/session/session"
import { resetDatabase } from "../fixture/db"
import { disposeAllInstances, TestInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { httpApiLayer, requestInDirectory } from "./httpapi-layer"

const it = testEffect(Layer.mergeAll(LayerNode.compile(LayerNode.group([Session.node, Database.node])), httpApiLayer))

const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
const html = Buffer.from("<!doctype html><script>alert(1)</script>").toString("base64")
const hash = (base64: string) => createHash("sha256").update(Buffer.from(base64, "base64")).digest("hex")
const dataUrl = (mime: string, base64: string) => `data:${mime};base64,${base64}`

function json<T>(response: HttpClientResponse.HttpClientResponse) {
  return response.json.pipe(Effect.map((value) => value as T))
}

afterEach(async () => {
  await disposeAllInstances()
  await resetDatabase()
})

describe("experimental media route", () => {
  it.instance(
    "stores prompt attachments and serves them by content hash with refs for opted-in clients",
    () =>
      Effect.gen(function* () {
        const tmp = yield* TestInstance
        const directory = tmp.directory
        const headers = { "content-type": "application/json" }
        const session = yield* Session.use.create({ title: "media test" })

        const image = dataUrl("image/png", png)
        const prompted = yield* requestInDirectory(`/api/session/${session.id}/prompt`, directory, {
          method: "POST",
          headers,
          body: JSON.stringify({
            prompt: {
              text: "See attached",
              files: [
                { uri: image, name: "shot.png" },
                { uri: dataUrl("text/html", html), name: "xss.html" },
              ],
            },
            resume: false,
          }),
        })
        expect(prompted.status).toBe(200)

        // Opted-in reads return media:<hash> refs while plain reads keep inline bytes.
        const opted = yield* requestInDirectory(`/api/session/${session.id}/inbox`, directory, {
          headers: { "x-opencode-capabilities": "other, Experimental-Media-URI" },
        })
        expect(opted.status).toBe(200)
        const optedFiles = (yield* json<{ data: Array<{ payload: { files: Array<{ uri: string }> } }> }>(opted)).data[0]
          ?.payload.files
        expect(optedFiles?.map((file) => file.uri)).toEqual([`media:${hash(png)}`, `media:${hash(html)}`])

        const plain = yield* requestInDirectory(`/api/session/${session.id}/inbox`, directory)
        expect(plain.status).toBe(200)
        const plainFiles = (yield* json<{ data: Array<{ payload: { files: Array<{ uri: string }> } }> }>(plain)).data[0]
          ?.payload.files
        expect(plainFiles?.map((file) => file.uri)).toEqual([image, dataUrl("text/html", html)])

        const served = yield* requestInDirectory(`/api/experimental/media/${hash(png)}`, directory)
        expect(served.status).toBe(200)
        expect(served.headers["content-type"]).toBe("image/png")
        expect(served.headers["cache-control"]).toBe("private, max-age=31536000, immutable")
        expect(served.headers["etag"]).toBe(`"${hash(png)}"`)
        expect(served.headers["x-content-type-options"]).toBe("nosniff")
        expect(served.headers["content-disposition"]).toBeUndefined()
        expect(Buffer.from(yield* served.arrayBuffer).toString("base64")).toBe(png)

        const cached = yield* requestInDirectory(`/api/experimental/media/${hash(png)}`, directory, {
          headers: { "if-none-match": `W/"${hash(png)}"` },
        })
        expect(cached.status).toBe(304)
        expect(cached.headers["etag"]).toBe(`"${hash(png)}"`)

        const unsafe = yield* requestInDirectory(`/api/experimental/media/${hash(html)}`, directory)
        expect(unsafe.status).toBe(200)
        expect(unsafe.headers["content-type"]).toBe("application/octet-stream")
        expect(unsafe.headers["content-disposition"]).toBe("attachment")
        expect(Buffer.from(yield* unsafe.arrayBuffer).toString("base64")).toBe(html)

        const invalid = yield* requestInDirectory("/api/experimental/media/deadbeef", directory)
        expect(invalid.status).toBe(400)

        const missing = yield* requestInDirectory(`/api/experimental/media/${"0".repeat(64)}`, directory)
        expect(missing.status).toBe(404)
        expect(yield* json(missing)).toMatchObject({ _tag: "FileNotFoundError" })
      }),
    30_000,
  )
})
