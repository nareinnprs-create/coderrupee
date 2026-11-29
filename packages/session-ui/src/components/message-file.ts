import { bundledLanguagesInfo } from "shiki"
import { getFilename } from "@coderrupee/core/util/path"
import type { FilePart } from "@coderrupee/sdk/v2"
import type { PromptFileAttachment } from "@coderrupee/client/promise"

// Parts flow as TUI content parts (url-based) or message attachments (data-based).
// A file: URI without a mention is a file reference (context chip), not an attachment.
export function attached(part: FilePart | PromptFileAttachment) {
  if (!("data" in part)) return part.url.startsWith("data:") && !inline(part)
  if (part.mention) return false
  return part.source.type === "inline" || !part.source.uri.startsWith("file:")
}

export function inline(part: FilePart) {
  return part.source?.text?.start !== undefined && part.source?.text?.end !== undefined
}

export function kind(part: FilePart) {
  return part.mime.startsWith("image/") ? "image" : "file"
}

// language metadata only; grammars stay behind shiki's lazy imports
const LANGUAGE_NAMES = new Map<string, string>(
  bundledLanguagesInfo.flatMap((info) =>
    [info.id, ...(info.aliases ?? [])].map((alias) => [alias, info.name] as [string, string]),
  ),
)

// attachments carry text/plain for all text files, so the label comes from the extension;
// filename may be an absolute path, so extract the basename before looking for one
export function typeLabel(filename: string, mime: string, fallback: string) {
  if (mime === "application/pdf") return "PDF"
  const base = getFilename(filename)
  // idx 0 is a dotfile like .gitignore, not an extension
  const idx = base.lastIndexOf(".")
  const suffix = idx <= 0 ? "" : base.slice(idx + 1).toLowerCase()
  if (!suffix) return fallback
  return LANGUAGE_NAMES.get(suffix) ?? suffix.toUpperCase()
}


// Upstream 2.2.7 additions (image attachment placeholders) — kept alongside the fork API
// (attached/inline/kind) that fork-only surfaces (message-part, prompt-input) import.
export const MIN_IMAGE_PLACEHOLDER_PX = 96

export function imageAttachmentPlaceholderStyle(input: {
  readonly width?: number
  readonly height?: number
  readonly loaded: boolean
}) {
  if (input.width && input.height && input.loaded) return { "aspect-ratio": `${input.width} / ${input.height}` }

  if (input.width && input.height) {
    return {
      "aspect-ratio": `${input.width} / ${input.height}`,
      "min-width": `${Math.min(input.width, MIN_IMAGE_PLACEHOLDER_PX)}px`,
      "min-height": `${Math.min(input.height, MIN_IMAGE_PLACEHOLDER_PX)}px`,
    }
  }

  return input.loaded
    ? undefined
    : {
        "min-width": `${MIN_IMAGE_PLACEHOLDER_PX}px`,
        "min-height": `${MIN_IMAGE_PLACEHOLDER_PX}px`,
      }
}
