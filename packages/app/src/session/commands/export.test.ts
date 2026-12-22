import { describe, expect, test } from "bun:test"
import type { SessionInfo, SessionMessageInfo } from "@coderrupee/client/promise"
import type { ServerApi, ServerRequestOptions } from "@/runtime/server/api"
import type { Platform } from "@/runtime/platform/platform"
import {
  fetchSessionExport,
  saveSessionExport,
  sessionExportContent,
  sessionExportFilename,
  type SessionExportData,
} from "./export"

/* oxlint-disable anti-slop/require-safety-comment-for-type-assertion, anti-slop/no-chained-type-assertions -- partial fixtures stand in for API records the export only passes through */

describe("sessionExportFilename", () => {
  test.each([
    [{ id: "ses_123", title: "Clone PR in worktree from fork" }, "clone-pr-in-worktree-from-fork.json"],
    [{ id: "ses_123", slug: "my-session-slug" }, "my-session-slug.json"],
    [{ id: "ses_123" }, "ses_123.json"],
  ])("names %o as %s", (session, filename) => {
    expect(sessionExportFilename(session)).toBe(filename)
  })

  test("shortens long titles to fit the filename limit", () => {
    expect(sessionExportFilename({ id: "ses_123", title: "a".repeat(300) })).toBe(`${"a".repeat(250)}.json`)
  })
})

describe("fetchSessionExport", () => {
  test("fetches every native message page with inline media and without exporting cursors", async () => {
    const info = { id: "ses_1", title: "Test Session" } as SessionInfo
    const first = { id: "msg_1", type: "model-selected" } as unknown as SessionMessageInfo
    const second = { id: "msg_2", type: "user" } as SessionMessageInfo
    const calls: unknown[] = []

    const api = {
      session: { get: async () => info },
      message: {
        list: async (input: { cursor?: string }, options: ServerRequestOptions) => {
          calls.push([input, options])

          if (!input.cursor) return { data: [first], cursor: { next: "page-2" } }

          return { data: [second], cursor: {} }
        },
      },
    } as unknown as Pick<ServerApi, "session" | "message">

    const result = await fetchSessionExport({ sessionID: "ses_1", api })

    expect(result).toEqual({ info, messages: [first, second] })
    expect(result).not.toHaveProperty("cursor")
    expect(calls).toEqual([
      [
        { sessionID: "ses_1", limit: 200, order: "asc" },
        { mediaRefs: false, signal: expect.any(AbortSignal) },
      ],
      [
        { sessionID: "ses_1", limit: 200, cursor: "page-2" },
        { mediaRefs: false, signal: expect.any(AbortSignal) },
      ],
    ])
  })

  test("cancelling the export aborts every request it sent", async () => {
    const controller = new AbortController()
    const signals: AbortSignal[] = []

    const api = {
      session: {
        get: async (_input: { sessionID: string }, options: { signal: AbortSignal }) => {
          signals.push(options.signal)

          return { id: "ses_1" }
        },
      },
      message: {
        list: async (input: { cursor?: string }, options: ServerRequestOptions & { signal: AbortSignal }) => {
          signals.push(options.signal)

          return input.cursor ? { data: [], cursor: {} } : { data: [], cursor: { next: "page-2" } }
        },
      },
    } as unknown as Pick<ServerApi, "session" | "message">

    await fetchSessionExport({ sessionID: "ses_1", api, signal: controller.signal })
    controller.abort()

    expect(signals).toHaveLength(3)
    expect(signals.map((signal) => signal.aborted)).toEqual([true, true, true])
  })
})

describe("Markdown session export", () => {
  test("uses the shared formatter and the .md extension", () => {
    const data = {
      info: {
        id: "ses_1",
        title: "Demo",
        time: { created: 0, updated: 0 },
        model: { providerID: "provider", id: "model" },
      } as SessionInfo,
      messages: [
        { id: "msg_1", type: "user", time: { created: 0 }, text: "Hello" },
        {
          id: "msg_2",
          type: "assistant",
          time: { created: 1 },
          agent: "build",
          model: { providerID: "provider", id: "model" },
          content: [{ type: "text", text: "Hi **there**" }],
        },
      ] as unknown as SessionExportData["messages"],
    }

    const markdown = sessionExportContent(data, "markdown")

    expect(markdown).toContain("# Demo")
    expect(markdown).toContain("Hello")
    expect(markdown).toContain("Hi **there**")
    expect(sessionExportFilename({ id: "ses_1", title: "Demo" }, "markdown")).toBe("demo.md")
    expect(sessionExportFilename({ id: "ses_1", title: "Demo" })).toBe("demo.json")
  })
})

describe("saveSessionExport", () => {
  test("writes Markdown to the native save dialog with the requested extension", async () => {
    const writes: string[][] = []
    const platform: Pick<Platform, "saveFile"> = {
      saveFile: async (options, content) => {
        writes.push([options.defaultPath ?? "", content])

        return true
      },
    }
    const data = { info: { id: "ses_1", title: "Demo" } as SessionInfo, messages: [] }

    expect(await saveSessionExport("demo.md", data, platform, "markdown")).toBe(true)
    expect(writes[0]?.[0]).toBe("demo.md")
    expect(writes[0]?.[1]).toContain("# Demo")
  })

  test.each([true, false])("writes pretty JSON to the native save dialog and returns %p", async (saved) => {
    const writes: string[][] = []

    const platform: Pick<Platform, "saveFile"> = {
      saveFile: async (options, content) => {
        writes.push([options.defaultPath ?? "", content])

        return saved
      },
    }

    const data = { info: { id: "ses_1" } as SessionInfo, messages: [] }

    expect(await saveSessionExport("session.json", data, platform)).toBe(saved)
    expect(writes).toEqual([["session.json", '{\n  "info": {\n    "id": "ses_1"\n  },\n  "messages": []\n}']])
  })
})
