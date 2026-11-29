import type { FileSelection } from "@/context/file"

export type PromptComment = {
  path: string
  selection?: FileSelection
  comment: string
  preview?: string
  origin?: "review" | "file"
}

export type QuoteComment = {
  type: "quote"
  text: string
  comment?: string
  source?: { label: string; icon: string; subject: string }
}

function selection(selection: unknown) {
  if (!selection || typeof selection !== "object") return undefined
  const startLine = Number((selection as FileSelection).startLine)
  const startChar = Number((selection as FileSelection).startChar)
  const endLine = Number((selection as FileSelection).endLine)
  const endChar = Number((selection as FileSelection).endChar)
  if (![startLine, startChar, endLine, endChar].every(Number.isFinite)) return undefined
  return {
    startLine,
    startChar,
    endLine,
    endChar,
  } satisfies FileSelection
}

export function createCommentMetadata(input: PromptComment) {
  return {
    coderrupeeComment: {
      path: input.path,
      selection: input.selection,
      comment: input.comment,
      preview: input.preview,
      origin: input.origin,
    },
  }
}

export function createQuoteMetadata(input: QuoteComment) {
  return {
    coderrupeeQuote: {
      type: input.type,
      text: input.text,
      comment: input.comment,
      source: input.source,
    },
  }
}

export function readQuoteMetadata(value: unknown): QuoteComment | undefined {
  if (!value || typeof value !== "object") return
  const meta = (value as { coderrupeeQuote?: unknown }).coderrupeeQuote
  if (!meta || typeof meta !== "object") return
  const text = (meta as { text?: unknown }).text
  if (typeof text !== "string") return
  const comment = (meta as { comment?: unknown }).comment
  const source = (meta as { source?: unknown }).source
  return {
    type: "quote",
    text,
    comment: typeof comment === "string" && comment.trim() ? comment : undefined,
    source:
      source && typeof source === "object"
        ? {
            label: typeof (source as { label?: unknown }).label === "string" ? (source as { label: string }).label : "",
            icon: typeof (source as { icon?: unknown }).icon === "string" ? (source as { icon: string }).icon : "",
            subject:
              typeof (source as { subject?: unknown }).subject === "string"
                ? (source as { subject: string }).subject
                : "",
          }
        : undefined,
  }
}

export function readCommentMetadata(value: unknown) {
  if (!value || typeof value !== "object") return
  const meta = (value as { coderrupeeComment?: unknown }).coderrupeeComment
  if (!meta || typeof meta !== "object") return
  const path = (meta as { path?: unknown }).path
  const comment = (meta as { comment?: unknown }).comment
  if (typeof path !== "string" || typeof comment !== "string") return
  const preview = (meta as { preview?: unknown }).preview
  const origin = (meta as { origin?: unknown }).origin
  return {
    path,
    selection: selection((meta as { selection?: unknown }).selection),
    comment,
    preview: typeof preview === "string" ? preview : undefined,
    origin: origin === "review" || origin === "file" ? origin : undefined,
  } satisfies PromptComment
}

export function formatCommentNote(input: { path: string; selection?: FileSelection; comment: string }) {
  const start = input.selection ? Math.min(input.selection.startLine, input.selection.endLine) : undefined
  const end = input.selection ? Math.max(input.selection.startLine, input.selection.endLine) : undefined
  const range =
    start === undefined || end === undefined
      ? "this file"
      : start === end
        ? `line ${start}`
        : `lines ${start} through ${end}`
  return `The user made the following comment regarding ${range} of ${input.path}: ${input.comment}`
}

/** Each quoted line is prefixed, so quoted text cannot end the quote early and read as the user's own words. */
export function formatQuoteComment(input: QuoteComment) {
  const quote = `The user quoted the following from ${input.source?.subject ?? "earlier in the conversation"}:\n${input.text
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n")}`

  if (!input.comment) return quote

  return `${quote}\n\nThe user made the following comment regarding this quote: ${input.comment}`
}

export function parseCommentNote(text: string) {
  const match = text.match(
    /^The user made the following comment regarding (this file|line (\d+)|lines (\d+) through (\d+)) of (.+?): ([\s\S]+)$/,
  )
  if (!match) return
  const start = match[2] ? Number(match[2]) : match[3] ? Number(match[3]) : undefined
  const end = match[2] ? Number(match[2]) : match[4] ? Number(match[4]) : undefined
  return {
    path: match[5],
    selection:
      start !== undefined && end !== undefined
        ? {
            startLine: start,
            startChar: 0,
            endLine: end,
            endChar: 0,
          }
        : undefined,
    comment: match[6],
  } satisfies PromptComment
}
