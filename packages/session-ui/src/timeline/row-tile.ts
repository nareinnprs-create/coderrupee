import { Predicate } from "effect"
import type { IconName } from "@coderrupee/ui/icons/catalog"
import type { TimelineRow } from "./timeline-row"

export type RowTileState = "running" | "success" | "error" | "pending"

export type RowTileSpec = {
  readonly icon: IconName
  readonly state?: RowTileState
}

export type RowTileContent = {
  readonly type: "text" | "reasoning" | "tool"
  readonly name?: string
  readonly status?: string
}

const toolIcons: Readonly<Record<string, IconName>> = {
  shell: "terminal",
  bash: "terminal",
  read: "eye",
  glob: "magnifying-glass",
  grep: "magnifying-glass",
  list: "magnifying-glass",
  edit: "edit",
  write: "edit",
  patch: "edit",
  apply_patch: "edit",
  task: "task",
  subagent: "task",
  webfetch: "globe",
  websearch: "magnifying-glass",
  skill: "post-skill",
  todowrite: "checklist",
  todoread: "checklist",
}

/** The 22 pt icon tile and optional status pip shown beside a row when Timeline icon tiles is on. */
export function rowTileSpec(
  row: TimelineRow.TimelineRow,
  options: { content?: RowTileContent; state?: RowTileState; pending?: boolean } = {},
): RowTileSpec | undefined {
  if (Predicate.isTagged(row, "TurnGap")) return undefined
  if (Predicate.isTagged(row, "UserMessage"))
    return { icon: "prompt", ...(options.pending ? { state: "pending" } : {}) }
  if (Predicate.isTagged(row, "Shell")) return { icon: "terminal", ...(options.state ? { state: options.state } : {}) }
  if (Predicate.isTagged(row, "Notice")) return { icon: "comment" }
  if (Predicate.isTagged(row, "TurnDivider")) return { icon: "stop" }
  if (Predicate.isTagged(row, "Thinking")) return { icon: "brain", state: "running" }
  if (Predicate.isTagged(row, "Error")) return { icon: "circle-x", state: "error" }
  if (Predicate.isTagged(row, "Retry")) return { icon: "circle-ban-sign", state: "pending" }
  if (Predicate.isTagged(row, "CompactionQueued")) return { icon: "archive", state: "pending" }
  if (Predicate.isTagged(row, "TurnDiff")) return { icon: "edit" }
  if (Predicate.isTagged(row, "Worked")) return { icon: "check" }
  if (Predicate.isTagged(row, "Activity")) return { icon: "status", state: "running" }

  const group = row.group

  if (group.type === "context") return { icon: "glasses", ...(options.state ? { state: options.state } : {}) }
  if (group.type === "thought") return { icon: "brain", ...(options.state ? { state: options.state } : {}) }
  if (group.type === "events" || group.type === "subagent")
    return { icon: "task", ...(options.state ? { state: options.state } : {}) }
  if (group.type === "read") return { icon: "eye", ...(options.state ? { state: options.state } : {}) }
  if (group.type === "file") return { icon: "edit", ...(options.state ? { state: options.state } : {}) }

  const content = options.content
  const icon =
    content?.type === "reasoning"
      ? "brain"
      : content?.type === "tool"
        ? (toolIcons[content.name?.toLowerCase() ?? ""] ?? "mcp")
        : "prompt"
  const state =
    options.state ??
    (content?.type === "tool" && (content.status === "streaming" || content.status === "running")
      ? "running"
      : content?.type === "tool" && content.status === "error"
        ? "error"
        : undefined)

  return { icon, ...(state ? { state } : {}) }
}
