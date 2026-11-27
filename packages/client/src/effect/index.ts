// TODO: Keep additional network capabilities inside Schema and Protocol as the client grows; /effect must never import
// Core or Server. Preserve these datatype exports so internal model reorganizations do not require caller migrations.
import type { Effect } from "effect"
import type { OpenCode } from "./client.js"

export * from "./generated/index"
export { OpenCode } from "./client.js"
export type {
  AgentApi,
  AppApi,
  CommandApi,
  ConfigApi,
  EventApi,
  IntegrationApi,
  ModelApi,
  PluginApi,
  ProviderApi,
  ReferenceApi,
  RpcApi,
  RpcClient,
  WebSearchApi,
  SessionApi,
  SkillApi,
} from "./api.js"
export { Agent } from "@coderrupee/schema/agent"
export { Command } from "@coderrupee/schema/command"
export { Config } from "@coderrupee/schema/config"
export { Credential } from "@coderrupee/schema/credential"
export { Event } from "@coderrupee/schema/event"
export { EventLog } from "@coderrupee/schema/event-log"
export { FileSystem } from "@coderrupee/schema/filesystem"
export { Form } from "@coderrupee/schema/form"
export { Integration } from "@coderrupee/schema/integration"
export { Location } from "@coderrupee/schema/location"
export { Model } from "@coderrupee/schema/model"
export { Permission } from "@coderrupee/schema/permission"
export { PermissionSaved } from "@coderrupee/schema/permission-saved"
export { Project } from "@coderrupee/schema/project"
export { Worktree } from "@coderrupee/schema/worktree"
export { Vcs } from "@coderrupee/schema/vcs"
export { Provider } from "@coderrupee/schema/provider"
export { Pty } from "@coderrupee/schema/pty"
export { Question } from "@coderrupee/schema/question"
export { Reference } from "@coderrupee/schema/reference"
export { WebSearch } from "@coderrupee/schema/websearch"
export { AbsolutePath, RelativePath } from "@coderrupee/schema/schema"
export { Session } from "@coderrupee/schema/session"
export { SessionInbox } from "@coderrupee/schema/session-inbox"
export { SessionMessage } from "@coderrupee/schema/session-message"
export { Skill } from "@coderrupee/schema/skill"
export { Prompt } from "@coderrupee/schema/prompt"
export { PromptInput } from "@coderrupee/schema/prompt-input"
export type { CoderRupeeEvent as OpenCodeEvent } from "@coderrupee/protocol/groups/event"
export type OpenCodeClient = Effect.Success<ReturnType<typeof OpenCode.make>>
