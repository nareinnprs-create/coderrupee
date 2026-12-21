import { describe, expect, test } from "bun:test"
import type { SessionMessageInfo } from "@coderrupee/client/promise"
import { collectSessionMedia, filterMedia, mediaKind, turnAnchor } from "./gallery"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, typescript-eslint/no-unsafe-type-assertion -- partial message fixtures stand in for the client union */
const message = (value: Record<string, unknown>) => value as unknown as SessionMessageInfo

const messages = [
  message({
    id: "u1",
    type: "user",
    time: { created: 1 },
    text: "listen and read",
    files: [
      { data: "QUJD", mime: "audio/mpeg", source: { type: "inline" }, name: "clip.mp3" },
      { data: "REVG", mime: "application/pdf", source: { type: "inline" }, name: "report.pdf" },
    ],
  }),
  message({
    id: "a1",
    type: "assistant",
    time: { created: 2 },
    agent: "build",
    model: { providerID: "p", id: "m" },
    content: [
      {
        type: "tool",
        id: "t1",
        name: "render",
        state: {
          status: "completed",
          input: {},
          content: [{ type: "file", uri: "data:image/png;base64,UE5H", mime: "image/png", name: "chart.png" }],
        },
      },
    ],
  }),
]

describe("session media gallery", () => {
  test("classifies mime types and filename fallbacks", () => {
    expect(mediaKind("audio/ogg")).toBe("audio")
    expect(mediaKind("video/mp4")).toBe("video")
    expect(mediaKind("application/pdf")).toBe("document")
    expect(mediaKind("image/png")).toBe("image")
    expect(mediaKind(undefined, "notes.docx")).toBe("document")
    expect(mediaKind("application/octet-stream", "unknown.bin")).toBe("other")
  })

  test("collects user attachments and generated tool media with turn positions", () => {
    const items = collectSessionMedia(messages)

    expect(items.map((item) => [item.id, item.kind, item.source, item.generated, item.turnID])).toEqual([
      ["user:u1:0", "audio", "user", false, "u1"],
      ["user:u1:1", "document", "user", false, "u1"],
      ["tool:a1:t1:0", "image", "generated", true, "u1"],
    ])
    expect(items[0]).toMatchObject({ uri: "data:audio/mpeg;base64,QUJD", name: "clip.mp3", turnIndex: 0 })
    expect(items[2]?.uri).toBe("data:image/png;base64,UE5H")
  })

  test("merges backend assets and filters by kind or generated origin", () => {
    const items = collectSessionMedia(messages, [
      { id: "v1", mime: "video/mp4", name: "demo.mp4", url: "/asset/v1", turnID: "u1", generated: false },
    ])

    expect(filterMedia(items, "all")).toHaveLength(4)
    expect(filterMedia(items, "audio").map((item) => item.name)).toEqual(["clip.mp3"])
    expect(filterMedia(items, "documents").map((item) => item.name)).toEqual(["report.pdf"])
    expect(filterMedia(items, "videos").map((item) => item.name)).toEqual(["demo.mp4"])
    expect(filterMedia(items, "generated").map((item) => item.name)).toEqual(["chart.png"])
    expect(turnAnchor("u1")).toBe("message-u1")
  })

  test("resolves real assets to their turn and upgrades matching message media to the blob uri", () => {
    const hash = "c".repeat(64)
    const items = collectSessionMedia(messages, [
      {
        id: hash,
        hash,
        sessionID: "ses_1",
        messageID: "u1",
        uri: `media:${hash}`,
        mime: "audio/mpeg",
        size: 3,
        name: "clip.mp3",
      },
      {
        id: "asset-2",
        sessionID: "ses_1",
        uri: "media:" + "d".repeat(64),
        mime: "video/mp4",
        name: "clip.mp4",
      },
    ])

    expect(items).toHaveLength(4)
    expect(items[0]).toMatchObject({
      id: "user:u1:0",
      uri: `media:${hash}`,
      bytes: 3,
      turnID: "u1",
      turnIndex: 0,
    })
    expect(items[3]).toMatchObject({ id: "asset:asset-2", kind: "video", turnIndex: -1 })
  })
})
