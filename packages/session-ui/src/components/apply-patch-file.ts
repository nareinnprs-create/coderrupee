/* oxlint-disable anti-slop/no-runtime-typeof, anti-slop/no-unknown-parameters, anti-slop-effect/prefer-effect-match --
   this file parses tool metadata as it did before the New timeline, which only added the optional `context`; the
   parsing is shared with the current timeline and keeps its shape until it is rewritten on its own. */
import type { FileDiffInfo } from "@coderrupee/client/promise"
import { completePatchContents, normalize, type ViewDiff } from "./session-diff"

type Kind = "add" | "update" | "delete" | "move"

type Raw = {
  filePath?: string
  relativePath?: string
  type?: Kind
  patch?: string
  diff?: string
  before?: string
  after?: string
  additions?: number
  deletions?: number
  movePath?: string
}

export type ApplyPatchFile = {
  filePath: string
  relativePath: string
  type: Kind
  additions: number
  deletions: number
  movePath?: string
  view: ViewDiff
}

function kind(value: unknown) {
  if (value === "add" || value === "update" || value === "delete" || value === "move") return value
}

function status(type: Kind): "added" | "deleted" | "modified" {
  if (type === "add") return "added"
  if (type === "delete") return "deleted"
  return "modified"
}

/** `context` is how many unchanged lines the diff keeps around each change. */
export function patchFile(raw: unknown, context?: number): ApplyPatchFile | undefined {
  if (!raw || typeof raw !== "object") return

  const value = raw as Raw
  const type = kind(value.type)
  const filePath = typeof value.filePath === "string" ? value.filePath : undefined
  const relativePath = typeof value.relativePath === "string" ? value.relativePath : filePath
  const patch = typeof value.patch === "string" ? value.patch : typeof value.diff === "string" ? value.diff : undefined
  const before = typeof value.before === "string" ? value.before : undefined
  const after = typeof value.after === "string" ? value.after : undefined

  if (!type || !filePath || !relativePath) return
  if (!patch && before === undefined && after === undefined) return

  const additions = typeof value.additions === "number" ? value.additions : 0
  const deletions = typeof value.deletions === "number" ? value.deletions : 0
  const movePath = typeof value.movePath === "string" ? value.movePath : undefined

  return {
    filePath,
    relativePath,
    type,
    additions,
    deletions,
    movePath,
    view: normalize(
      {
        file: relativePath,
        patch,
        before,
        after,
        additions,
        deletions,
        status: status(type),
      },
      context,
    ),
  }
}

export function patchFiles(raw: unknown, context?: number) {
  if (!Array.isArray(raw)) return []
  return raw.map((file) => patchFile(file, context)).filter((file): file is ApplyPatchFile => !!file)
}

// Compat for the FileDiffInfo-based tool renderers (`patch`/`edit`/`write`): the persisted
// metadata shape is `{file, patch, additions, deletions, status}`, not the fork `{filePath, type}` shape.
type FileDiffPatchFile = {
  path: string
  type: "add" | "update" | "delete"
  additions: number
  deletions: number
  view: ViewDiff
  contents?: { before: string; after: string }
}

export type ApplyPatchFileGroup = Omit<FileDiffPatchFile, "view" | "contents"> & { views: ViewDiff[] }

export function changedFileDiff(value: unknown): value is FileDiffInfo {
  if (!value || typeof value !== "object") return false

  if (!("file" in value) || typeof value.file !== "string") return false

  if (!("patch" in value) || typeof value.patch !== "string") return false

  if (!("additions" in value) || typeof value.additions !== "number") return false

  if (!("deletions" in value) || typeof value.deletions !== "number") return false

  if (!("status" in value)) return false

  if (value.status !== "added" && value.status !== "deleted" && value.status !== "modified") return false

  return value.additions > 0 || value.deletions > 0
}

function fileDiffPatchFile(value: FileDiffInfo, context?: number): FileDiffPatchFile {
  let view: ViewDiff | undefined

  return {
    path: value.file,
    type: value.status === "added" ? "add" : value.status === "deleted" ? "delete" : "update",
    additions: value.additions,
    deletions: value.deletions,
    get view() {
      return (view ??= normalize(value, context))
    },
    contents: completePatchContents(value.patch),
  }
}

export function patchFileGroups(value: unknown, context?: number): ApplyPatchFileGroup[] {
  const files = (Array.isArray(value) ? value : []).filter(changedFileDiff).map((file) => fileDiffPatchFile(file, context))

  const groups = files.reduce((result, file) => {
    const entries = result.get(file.path)

    if (entries) entries.push(file)

    if (!entries) result.set(file.path, [file])

    return result
  }, new Map<string, FileDiffPatchFile[]>())

  return [...groups].map(([path, entries]) => {
    const first = entries[0]!
    const last = entries.at(-1)!
    const type = last.type === "delete" ? "delete" : first.type === "add" ? "add" : "update"

    const chained = entries.every(
      (file, index) => !!file.contents && (index === 0 || entries[index - 1]?.contents?.after === file.contents.before),
    )

    if (!chained) {
      return {
        path,
        type,
        additions: entries.reduce((total, file) => total + file.additions, 0),
        deletions: entries.reduce((total, file) => total + file.deletions, 0),
        views: entries.map((file) => file.view),
      }
    }

    const view =
      entries.length === 1
        ? first.view
        : normalize(
            {
              file: path,
              before: first.contents!.before,
              after: last.contents!.after,
              status: type === "add" ? "added" : type === "delete" ? "deleted" : "modified",
              additions: 0,
              deletions: 0,
            },
            context,
          )

    // Parsed hunks already contain net change counts, excluding unchanged context.
    const counts = view.fileDiff.hunks.reduce(
      (result, hunk) => ({
        additions: result.additions + hunk.additionLines,
        deletions: result.deletions + hunk.deletionLines,
      }),
      { additions: 0, deletions: 0 },
    )

    return {
      path,
      type,
      ...counts,
      views: [{ ...view, ...counts }],
    }
  })
}
