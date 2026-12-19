import type { Job } from "@coderrupee/schema/job"

export type BackgroundJobInfo = {
  readonly id: string
  readonly type: string
  readonly title?: string
  readonly status: "running" | "completed" | "error" | "cancelled"
  readonly started_at: number
  readonly completed_at?: number
  readonly metadata?: Record<string, unknown>
}

const KINDS = new Set<Job.Kind>(["shell", "subagent", "image", "video", "codemode"])

const text = (value: unknown) => (typeof value === "string" && value.length > 0 ? value : undefined)

/** Projects a fork BackgroundJob record onto the public Job.Info wire union. */
export function toJobInfo(info: BackgroundJobInfo): Job.Info | undefined {
  const metadata = info.metadata ?? {}
  const declared = text(metadata.kind)
  const kind =
    declared && KINDS.has(declared as Job.Kind)
      ? (declared as Job.Kind)
      : info.type === "bash" || info.type === "shell"
        ? "shell"
        : info.type === "task" || info.type === "subagent"
          ? "subagent"
          : info.type === "generate_image" || info.type === "image"
            ? "image"
            : info.type === "generate_video" || info.type === "video"
              ? "video"
              : info.type === "codemode"
                ? "codemode"
                : undefined
  if (!kind) return undefined
  const time: Job.Time = {
    started: info.started_at,
    ...(info.completed_at !== undefined ? { completed: info.completed_at } : {}),
  }
  const title = info.title
  const base = {
    id: info.id,
    status: info.status,
    ...(title !== undefined ? { title } : {}),
    time,
  }
  if (kind === "shell") {
    const sessionID = text(metadata.sessionID) ?? text(metadata.sessionId)
    if (!sessionID) return undefined
    return {
      kind: "shell",
      ...base,
      sessionID: sessionID as Job.Info["sessionID"],
      shellID: text(metadata.shellID) ?? info.id,
      command: text(metadata.command) ?? title ?? info.id,
    }
  }
  if (kind === "subagent") {
    const sessionID = text(metadata.parentSessionId) ?? text(metadata.parentSessionID) ?? text(metadata.sessionID)
    if (!sessionID) return undefined
    return {
      kind: "subagent",
      ...base,
      sessionID: sessionID as Job.Info["sessionID"],
      childSessionID: (text(metadata.childSessionID) ??
        text(metadata.sessionId) ??
        text(metadata.sessionID) ??
        info.id) as Job.Info["sessionID"],
      agent: text(metadata.agent) ?? "subagent",
      description: text(metadata.description) ?? title ?? "Subagent",
    }
  }
  const sessionID = text(metadata.sessionID) ?? text(metadata.sessionId)
  if (!sessionID) return undefined
  if (kind === "image")
    return {
      kind: "image",
      ...base,
      sessionID: sessionID as Job.Info["sessionID"],
      path: text(metadata.path) ?? title ?? "",
      model: text(metadata.model) ?? "",
    }
  if (kind === "video")
    return {
      kind: "video",
      ...base,
      sessionID: sessionID as Job.Info["sessionID"],
      path: text(metadata.path) ?? title ?? "",
    }
  return {
    kind: "codemode",
    ...base,
    sessionID: sessionID as Job.Info["sessionID"],
  }
}
