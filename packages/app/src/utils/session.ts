import type { SessionApi, SessionInfo, SessionListInput } from "@coderrupee/client/promise"
import type { SessionInfoFork, SessionsResponseFork } from "@coderrupee/client/promise/legacy"
import type { Session } from "@coderrupee/sdk/v2/client"
import { withTimestampedFallback } from "./session-title"

type ListApi =
  | Pick<SessionApi, "list">
  | {
      list: (
        input?: SessionListInput,
        options?: Parameters<SessionApi["list"]>[1],
      ) => Promise<SessionsResponseFork>
    }

export function normalizeSessionInfo(input: SessionInfo | Session | SessionInfoFork): Session {
  if (!("location" in input)) return input
  return {
    id: input.id,
    slug: input.id,
    projectID: input.projectID,
    // Fork sessions carry only a public location ref; the promise client adds an optional workspaceID.
    workspaceID: "workspaceID" in input.location ? input.location.workspaceID : undefined,
    directory: input.location.directory,
    path: input.subpath,
    parentID: input.parentID,
    cost: input.cost,
    tokens: input.tokens,
    title: withTimestampedFallback(input),
    agent: input.agent,
    model: input.model,
    version: "",
    time: input.time,
    revert: input.revert && {
      messageID: input.revert.messageID,
      partID: input.revert.partID,
      snapshot: input.revert.snapshot,
    },
  }
}

export async function listAllSessions(api: ListApi, input: Omit<SessionListInput, "cursor">) {
  const load = async (cursor?: string): Promise<Session[]> => {
    const result = await api.list({ ...input, limit: input.limit ?? 100, cursor })
    const sessions = result.data.map(normalizeSessionInfo)
    if (result.data.length === 0 || !result.cursor.next) return sessions
    return [...sessions, ...(await load(result.cursor.next))]
  }
  return load()
}
