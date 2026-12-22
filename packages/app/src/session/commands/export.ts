import type { SessionInfo, SessionMessageInfo } from "@coderrupee/client/promise"
import type { ServerApi } from "@/runtime/server/api"
import type { Platform } from "@/runtime/platform/platform"
import {
  buildSessionExportMarkdown,
  type SessionExportMarkdownData,
  type SessionExportMarkdownPart,
} from "@/utils/session-export"

export type SessionExportFormat = "json" | "markdown"

export type SessionExportData = {
  info: SessionInfo
  messages: SessionMessageInfo[]
}

/** Bounds each request rather than the whole export, so a long history with large media still exports. */
export const EXPORT_REQUEST_TIMEOUT_MS = 60_000

export async function fetchSessionExport(input: {
  sessionID: string
  api: Pick<ServerApi, "session" | "message">
  signal?: AbortSignal
}): Promise<SessionExportData> {
  const signal = () =>
    input.signal
      ? AbortSignal.any([input.signal, AbortSignal.timeout(EXPORT_REQUEST_TIMEOUT_MS)])
      : AbortSignal.timeout(EXPORT_REQUEST_TIMEOUT_MS)

  const [info, first] = await Promise.all([
    input.api.session.get({ sessionID: input.sessionID }, { signal: signal() }),
    input.api.message.list(
      { sessionID: input.sessionID, limit: 200, order: "asc" },
      { mediaRefs: false, signal: signal() },
    ),
  ])

  const pages = [first]

  while (pages.at(-1)?.cursor.next) {
    pages.push(
      await input.api.message.list(
        {
          sessionID: input.sessionID,
          limit: 200,
          cursor: pages.at(-1)!.cursor.next ?? undefined,
        },
        { mediaRefs: false, signal: signal() },
      ),
    )
  }

  return {
    info,
    messages: pages.flatMap((page) => page.data),
  }
}

export function sessionExportFilename(
  session: { id: string; title?: string; slug?: string },
  format: SessionExportFormat = "json",
) {
  const name = session.title || session.slug || session.id

  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/gi, "-")
    .slice(0, 250)
    .replace(/^-+|-+$/g, "")

  return `${clean || session.id}.${format === "markdown" ? "md" : "json"}`
}

export function sessionExportMarkdown(data: SessionExportData) {
  return buildSessionExportMarkdown(markdownData(data))
}

export function sessionExportContent(data: SessionExportData, format: SessionExportFormat = "json") {
  return format === "markdown" ? sessionExportMarkdown(data) : JSON.stringify(data, null, 2)
}

export function downloadSessionExport(filename: string, data: SessionExportData, format: SessionExportFormat = "json") {
  const blob = new Blob([sessionExportContent(data, format)], {
    type: format === "markdown" ? "text/markdown;charset=utf-8" : "application/json",
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export async function saveSessionExport(
  filename: string,
  data: SessionExportData,
  platform: Pick<Platform, "saveFile">,
  format: SessionExportFormat = "json",
) {
  if (!platform.saveFile) {
    downloadSessionExport(filename, data, format)

    return true
  }

  return platform.saveFile({ defaultPath: filename }, sessionExportContent(data, format))
}

function markdownData(data: SessionExportData): SessionExportMarkdownData {
  return {
    info: {
      id: data.info.id,
      title: data.info.title,
      time: data.info.time,
      model: data.info.model,
      agent: data.info.agent,
      cost: data.info.cost,
    },
    messages: data.messages.flatMap((message) => {
      const entry = markdownMessage(message)

      return entry ? [entry] : []
    }),
  }
}

function markdownMessage(message: SessionMessageInfo): SessionExportMarkdownData["messages"][number] | undefined {
  if (message.type === "user") {
    return {
      info: { role: "user", time: message.time },
      parts: [{ type: "text", text: message.text }],
    }
  }

  if (message.type === "assistant") {
    return {
      info: { role: "assistant", time: message.time },
      parts: message.content.flatMap((part): SessionExportMarkdownPart[] => {
        if (part.type === "text") return [{ type: "text", text: part.text }]
        if (part.type === "reasoning") return [{ type: "reasoning", text: part.text }]

        const output = part.state.status === "completed"
          ? part.state.content
              .filter((item) => item.type === "text")
              .map((item) => item.text)
              .join("\n")
          : undefined

        return [
          {
            type: "tool",
            tool: part.name,
            state: {
              status:
                part.state.status === "completed"
                  ? "completed"
                  : part.state.status === "error"
                    ? "error"
                    : "pending",
              title: part.name,
              output,
              error: part.state.status === "error" ? part.state.error.message : undefined,
            },
          },
        ]
      }),
    }
  }

  if (message.type === "shell") {
    return {
      info: { role: "assistant", time: message.time },
      parts: [
        {
          type: "tool",
          tool: "shell",
          state: {
            status: message.status === "exited" ? "completed" : "error",
            title: message.command,
            output: message.output?.output ?? "",
            error: message.status === "exited" ? undefined : message.status,
          },
        },
      ],
    }
  }

  if (message.type === "system" || message.type === "synthetic" || message.type === "skill") {
    return {
      info: { role: "assistant", time: message.time },
      parts: [{ type: "text", text: message.text }],
    }
  }

  if (message.type === "compaction" && message.status === "completed") {
    return {
      info: { role: "assistant", time: message.time },
      parts: [{ type: "text", text: message.summary }],
    }
  }

  return undefined
}
