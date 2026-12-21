import type { SessionMessageInfo } from "@coderrupee/client/promise"
import type { SessionAsset } from "./assets"

export type MediaKind = "audio" | "video" | "document" | "image" | "other"

export type MediaFilter = "all" | "audio" | "documents" | "videos" | "generated"

export const MEDIA_FILTERS: readonly MediaFilter[] = ["all", "audio", "documents", "videos", "generated"]

export type MediaItem = {
  readonly id: string
  readonly kind: MediaKind
  readonly mime: string
  readonly name: string
  /** Inline data URL, `media:<hash>` ref, or backend asset URL. */
  readonly uri: string | undefined
  readonly messageID: string | undefined
  /** The user message that opened the turn; undefined for assets without one. */
  readonly turnID: string | undefined
  readonly turnIndex: number
  readonly messageIndex: number
  readonly time: number | undefined
  readonly description: string | undefined
  readonly generated: boolean
  readonly source: "user" | "generated" | "asset"
  readonly bytes: number | undefined
}

/** Classifies a media mime type (with a filename fallback) into the gallery's kinds. */
export function mediaKind(mime: string | undefined, name?: string): MediaKind {
  const type = (mime ?? "").toLowerCase()

  if (type.startsWith("audio/")) return "audio"
  if (type.startsWith("video/")) return "video"
  if (type.startsWith("image/")) return "image"
  if (
    type === "application/pdf" ||
    type === "application/msword" ||
    type === "application/rtf" ||
    type.startsWith("application/vnd.openxmlformats-officedocument.") ||
    type.startsWith("application/vnd.oasis.") ||
    type.startsWith("text/")
  )
    return "document"

  const extension = name?.toLowerCase().split(".").pop() ?? ""

  if (/^(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba)$/.test(extension)) return "audio"
  if (/^(mp4|m4v|webm|mov|ogv|mkv)$/.test(extension)) return "video"
  if (/^(png|jpe?g|gif|webp|avif|bmp|svg|tiff?|heic)$/.test(extension)) return "image"
  if (/^(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|txt|md|csv|tsv)$/.test(extension)) return "document"

  return "other"
}

/**
 * Collects media from a session's messages: user attachments, and files tools returned (generated media). Backend
 * assets, when the server offers them, join the same list.
 */
export function collectSessionMedia(
  messages: readonly SessionMessageInfo[],
  assets: readonly SessionAsset[] = [],
): MediaItem[] {
  const items: MediaItem[] = []
  const turns = new Map<string, { readonly turnID: string; readonly turnIndex: number }>()
  let turnID: string | undefined
  let turnIndex = -1

  messages.forEach((message, messageIndex) => {
    if (message.type === "user") {
      turnID = message.id
      turnIndex += 1
      turns.set(message.id, { turnID, turnIndex })
      ;(message.files ?? []).forEach((file, index) => {
        const uri = file.source.type === "uri" ? file.source.uri : `data:${file.mime};base64,${file.data}`
        const name = file.name?.trim() || `attachment-${index + 1}`

        items.push({
          id: `user:${message.id}:${index}`,
          kind: mediaKind(file.mime, name),
          mime: file.mime,
          name,
          uri,
          messageID: message.id,
          turnID,
          turnIndex,
          messageIndex,
          time: message.time.created,
          description: file.description,
          generated: false,
          source: "user",
          bytes: undefined,
        })
      })
    }

    if (message.type !== "assistant") return
    if (turnID) turns.set(message.id, { turnID, turnIndex })

    for (const part of message.content) {
      if (part.type !== "tool" || !("content" in part.state) || !part.state.content) continue
      part.state.content.forEach((content, index) => {
        if (content.type !== "file") return
        const name = content.name?.trim() || `generated-${index + 1}`

        items.push({
          id: `tool:${message.id}:${part.id}:${index}`,
          kind: mediaKind(content.mime, name),
          mime: content.mime,
          name,
          uri: content.uri,
          messageID: message.id,
          turnID,
          turnIndex,
          messageIndex,
          time: message.time.created,
          description: part.name,
          generated: true,
          source: "generated",
          bytes: undefined,
        })
      })
    }
  })

  for (const asset of assets) {
    const mime = asset.mime ?? ""
    const name = asset.name?.trim() || asset.id
    const uri = asset.uri ?? asset.url
    const turn = asset.turnID
      ? undefined
      : asset.messageID
        ? turns.get(asset.messageID)
        : undefined
    const resolvedTurnID = asset.turnID ?? turn?.turnID
    const resolvedTurnIndex = asset.turnID ? (turns.get(asset.turnID)?.turnIndex ?? -1) : (turn?.turnIndex ?? -1)
    const existing = items.findIndex(
      (item) =>
        item.messageID !== undefined &&
        item.messageID === asset.messageID &&
        item.mime === mime &&
        item.uri !== undefined &&
        uri !== undefined,
    )

    if (existing >= 0 && items[existing]) {
      const item = items[existing]

      items[existing] = {
        ...item,
        uri: item.uri?.startsWith("media:") ? item.uri : uri,
        bytes: asset.size ?? item.bytes,
        turnID: item.turnID ?? resolvedTurnID,
      }
      continue
    }

    items.push({
      id: `asset:${asset.id}`,
      kind: asset.kind ?? mediaKind(mime, name),
      mime,
      name,
      uri,
      messageID: asset.messageID,
      turnID: resolvedTurnID,
      turnIndex: resolvedTurnIndex,
      messageIndex: resolvedTurnID ? messages.findIndex((message) => message.id === resolvedTurnID) : messages.length,
      time: asset.time,
      description: asset.description,
      generated: asset.generated ?? false,
      source: "asset",
      bytes: asset.size,
    })
  }

  return items
}

/** Applies the gallery's All turns/Audio/Documents/Videos/Generated filters. */
export function filterMedia(items: readonly MediaItem[], filter: MediaFilter): readonly MediaItem[] {
  switch (filter) {
    case "all":
      return items
    case "audio":
      return items.filter((item) => item.kind === "audio")
    case "documents":
      return items.filter((item) => item.kind === "document")
    case "videos":
      return items.filter((item) => item.kind === "video")
    case "generated":
      return items.filter((item) => item.generated)
    default:
      return items
  }
}

/** The app's timeline anchor for a turn's user message. */
export function turnAnchor(turnID: string) {
  return `message-${turnID}`
}
