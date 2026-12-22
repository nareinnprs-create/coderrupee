// Fork-era types dropped when the promise client was re-based onto 2.2.7, kept additively
// for the app's legacy code paths. Shapes copied from packages/app/vendor/coderrupee-ai-client-1.17.13-v2.tgz.
import type { OpenCode } from "./client.js"
import type {
  EventSubscribeOutput,
  JobInfo,
  JsonValue,
  LocationRef,
  PromptAgentAttachment,
  PromptFileAttachment,
  SessionInfo,
} from "./types.js"

type PromiseClient = ReturnType<typeof OpenCode.make>

// The fork client's catalog aggregate (provider + model namespaces).
export interface CatalogApi {
  readonly provider: PromiseClient["provider"]
  readonly model: PromiseClient["model"]
}

export type ProjectCurrent = { id: string; directory: string }

export type ProjectCurrentInput = {
  readonly location?: {
    readonly directory?: string | undefined
    readonly workspace?: string | undefined
  } | undefined
}

export type ProjectCurrentOutput = ProjectCurrent

// Prompt admission events (fork-era; the re-based server speaks session.next.* instead).
export type SessionPendingUserData = {
  text: string
  files?: Array<PromptFileAttachment>
  agents?: Array<PromptAgentAttachment>
  metadata?: { [x: string]: any }
}

export type SessionPendingSyntheticData = {
  text: string
  description?: string
  metadata?: { [x: string]: any }
}

export type SessionPendingMessage =
  | { type: "user"; data: SessionPendingUserData; delivery: "steer" | "queue" }
  | { type: "synthetic"; data: SessionPendingSyntheticData; delivery: "steer" | "queue" }

export type SessionInputAdmitted = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "session.input.admitted"
  durable: { aggregateID: string; seq: number; version: 1 }
  location?: LocationRef
  data: { sessionID: string; inputID: string; input: SessionPendingMessage }
}

export type SessionInputPromoted = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "session.input.promoted"
  durable: { aggregateID: string; seq: number; version: 1 }
  location?: LocationRef
  data: { sessionID: string; inputID: string }
}

// Fields the 2.2.7 protocol dropped but the app's reducer still reads/writes.
export type SessionMessageProviderState = { [x: string]: JsonValue }

export type SessionMessageAssistantReasoning = import("./types.js").SessionMessageAssistantReasoning & {
  state?: SessionMessageProviderState
}

export type SessionMessageCompactionRunning = import("./types.js").SessionMessageCompactionRunning & {
  recent?: string
}

export type SessionMessageCompactionCompleted = import("./types.js").SessionMessageCompactionCompleted & {
  recent?: string
}

export type SessionMessageAssistant = Omit<import("./types.js").SessionMessageAssistant, "content"> & {
  content: Array<
    | import("./types.js").SessionMessageAssistantText
    | SessionMessageAssistantReasoning
    | import("./types.js").SessionMessageAssistantTool
  >
}

export type SessionMessageCompaction =
  | SessionMessageCompactionRunning
  | SessionMessageCompactionCompleted
  | import("./types.js").SessionMessageCompactionFailed

export type SessionMessageInfo =
  | import("./types.js").SessionMessageAgentSelected
  | import("./types.js").SessionMessageModelSelected
  | import("./types.js").SessionMessageLocationSwitched
  | import("./types.js").SessionMessageUser
  | import("./types.js").SessionMessageSynthetic
  | import("./types.js").SessionMessageSystem
  | import("./types.js").SessionMessageSkill
  | import("./types.js").SessionMessageShell
  | SessionMessageAssistant
  | SessionMessageCompaction
  | import("./types.js").SessionMessageIdle

// Fork-era v2 events the 2.2.7 event union dropped; the fork server still emits them.
export type PermissionV2Source = { type: "tool"; messageID: string; callID: string }
export type PermissionV2Reply = "once" | "always" | "reject"
export type QuestionV2Option = { label: string; description: string }
export type QuestionV2Tool = { messageID: string; callID: string }
export type QuestionV2Answer = Array<string>
export type QuestionV2Info = {
  question: string
  header: string
  options: Array<QuestionV2Option>
  multiple?: boolean
  custom?: boolean
}

export type PermissionV2Asked = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "permission.v2.asked"
  location?: LocationRef
  data: {
    id: string
    sessionID: string
    action: string
    resources: Array<string>
    save?: Array<string>
    metadata?: { [x: string]: any }
    source?: PermissionV2Source
  }
}

export type PermissionV2Replied = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "permission.v2.replied"
  location?: LocationRef
  data: { sessionID: string; requestID: string; reply: PermissionV2Reply }
}

export type QuestionV2Asked = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "question.v2.asked"
  location?: LocationRef
  data: { id: string; sessionID: string; questions: Array<QuestionV2Info>; tool?: QuestionV2Tool }
}

export type QuestionV2Replied = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "question.v2.replied"
  location?: LocationRef
  data: { sessionID: string; requestID: string; answers: Array<QuestionV2Answer> }
}

export type QuestionV2Rejected = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "question.v2.rejected"
  location?: LocationRef
  data: { sessionID: string; requestID: string }
}

// Event data fields the 2.2.7 types dropped; the fork server still sends them.
type EventDataExtras = {
  callID?: string
  state?: SessionMessageProviderState
  resultState?: SessionMessageProviderState
  recent?: string
}

type WithExtras<E> = E extends { data: infer D } ? E & { data: D & EventDataExtras } : E

// Fork-era SessionInfo: location carries workspaceID, fork uses messageID (2.2.7 renamed it to boundary).
export type SessionInfoFork = Omit<SessionInfo, "fork" | "location"> & {
  fork?: { sessionID: string; messageID?: string }
  location: { directory: string; workspaceID?: string }
}

export type SessionsResponseFork = {
  data: Array<SessionInfoFork>
  cursor: { previous?: string | null; next?: string | null }
}

export type ExperimentalJobUpdated = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "experimental.job.updated"
  location?: LocationRef
  data: { info: JobInfo }
}

export type CatalogUpdated = {
  id: string
  created: number
  metadata?: { [x: string]: any }
  type: "catalog.updated"
  location?: LocationRef
  data: {}
}

export type CoderRupeeEventFork =
  | WithExtras<EventSubscribeOutput>
  | ExperimentalJobUpdated
  | CatalogUpdated
  | PermissionV2Asked
  | PermissionV2Replied
  | QuestionV2Asked
  | QuestionV2Replied
  | QuestionV2Rejected

// Fork-era prompt admission records; the 2.2.7 client replaced them with the inbox model.
export type SessionPendingUser = {
  admittedSeq: number
  id: string
  sessionID: string
  timeCreated: number
  type: "user"
  data: SessionPendingUserData
  delivery: "steer" | "queue"
}

export type SessionPendingCompaction = {
  admittedSeq: number
  id: string
  sessionID: string
  timeCreated: number
  type: "compaction"
}

export type SessionPromptOutput = SessionPendingUser
export type SessionCommandOutput = SessionPendingUser
export type SessionCompactOutput = SessionPendingCompaction

export type SessionCommandInput = {
  sessionID: string
  id?: string | null
  command: string
  arguments?: string | null
  agent?: string | null
  model?: { id: string; providerID: string; variant?: string } | null
  files?: Array<{ uri: string; name?: string; description?: string; mention?: { start: number; end: number; text: string } }>
  delivery?: "steer" | "queue" | null
}
