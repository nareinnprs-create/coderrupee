import type { OpenCode } from "./client.js"

export { ClientError, type ClientErrorReason } from "./client-error.js"
export * from "./types.js"
export { OpenCode } from "./client.js"
export { mediaHashFromUri, withMediaRefs, type MediaRequestOptions } from "./media.js"
export type {
  AgentApi,
  CommandApi,
  ConfigApi,
  EventApi,
  IntegrationApi,
  ModelApi,
  PluginApi,
  ProviderApi,
  ReferenceApi,
  RpcApi,
  RpcCallOptions,
  RpcClient,
  RpcEventPayload,
  WebSearchApi,
  SessionApi,
  SkillApi,
} from "./api.js"
export type { CoderRupeeEventFork as OpenCodeEvent } from "./legacy.js"
export type { CoderRupeeEventFork as CoderRupeeEvent } from "./legacy.js"
export type {
  MediaFileAttachment as PromptMediaFileAttachment,
  Attachment as PromptAttachment,
} from "@coderrupee/schema/prompt"
export type OpenCodeClient = ReturnType<typeof OpenCode.make>
export { OpenCode as CoderRupee } from "./client.js"
export type CoderRupeeClient = OpenCodeClient
// Fork-era types; the named re-exports below take precedence over the generated star export.
export type {
  CatalogApi,
  ProjectCurrent,
  ProjectCurrentInput,
  ProjectCurrentOutput,
  SessionPendingMessage,
  SessionInputAdmitted,
  SessionInputPromoted,
  SessionMessageProviderState,
  SessionMessageAssistantReasoning,
  SessionMessageCompactionRunning,
  SessionMessageCompactionCompleted,
  SessionMessageAssistant,
  SessionMessageCompaction,
  SessionMessageInfo,
  SessionPendingUser,
  SessionPendingCompaction,
  SessionPromptOutput,
  SessionCommandInput,
  SessionCommandOutput,
  SessionCompactOutput,
} from "./legacy.js"
