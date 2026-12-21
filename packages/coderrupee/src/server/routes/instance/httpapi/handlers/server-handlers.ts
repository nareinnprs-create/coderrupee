import { Layer } from "effect"
import { HealthHandler } from "@coderrupee/server/handlers/health"
import { LocationHandler } from "@coderrupee/server/handlers/location"
import { DebugHandler } from "@coderrupee/server/handlers/debug"
import { SessionHandler } from "@coderrupee/server/handlers/session"
import { FormHandler } from "@coderrupee/server/handlers/form"
import { StatsHandler } from "@coderrupee/server/handlers/stats"
import { MessageHandler } from "@coderrupee/server/handlers/message"
import { IntegrationHandler } from "@coderrupee/server/handlers/integration"
import { CredentialHandler } from "@coderrupee/server/handlers/credential"
import { PermissionHandler } from "@coderrupee/server/handlers/permission"
import { FileSystemHandler } from "@coderrupee/server/handlers/fs"
import { CommandHandler } from "@coderrupee/server/handlers/command"
import { SkillHandler } from "@coderrupee/server/handlers/skill"
import { EventHandler } from "@coderrupee/server/handlers/event"
import { PtyHandler } from "@coderrupee/server/handlers/pty"
import { QuestionHandler } from "@coderrupee/server/handlers/question"
import { ReferenceHandler } from "@coderrupee/server/handlers/reference"
import { ProjectCopyHandler } from "@coderrupee/server/handlers/project-copy"
import { UsageHandler } from "@coderrupee/server/handlers/usage"
import { VoiceHandler } from "@coderrupee/server/handlers/voice"
import { PersistentPtyHandler, PersistentPtySessionHandler } from "@coderrupee/server/handlers/persistent-pty"
import { WebSearchHandler } from "@coderrupee/server/handlers/websearch"
import { ExperimentalHandler } from "@coderrupee/server/handlers/experimental"
import { SecretHandler } from "@coderrupee/server/handlers/secret"
import { PushHandler } from "@coderrupee/server/handlers/push"
import { GenerateHandler } from "@coderrupee/server/handlers/generate"
import { agentV2Handlers } from "./agent-v2"
import { providerV2Handlers } from "./provider-v2"
import { modelV2Handlers } from "./model-v2"
import { jobV2Handlers } from "./job-v2"

// Agent, provider and model are served from this package's runtime services instead of the
// catalog-backed handlers in @coderrupee/server, so configured providers, their models and the
// built-in agents reach the v2 API the desktop reads.
export const handlers = Layer.mergeAll(
  HealthHandler,
  LocationHandler,
  DebugHandler,
  SessionHandler,
  FormHandler,
  StatsHandler,
  MessageHandler,
  IntegrationHandler,
  CredentialHandler,
  PermissionHandler,
  FileSystemHandler,
  CommandHandler,
  SkillHandler,
  EventHandler,
  PtyHandler,
  QuestionHandler,
  ReferenceHandler,
  ProjectCopyHandler,
  UsageHandler,
  VoiceHandler,
  PersistentPtySessionHandler,
  PersistentPtyHandler,
  WebSearchHandler,
  SecretHandler,
  PushHandler,
  GenerateHandler,
  ExperimentalHandler,
  agentV2Handlers,
  providerV2Handlers,
  modelV2Handlers,
  jobV2Handlers,
)
