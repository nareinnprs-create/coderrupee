import { Layer } from "effect"
import { MessageHandler } from "./handlers/message"
import { ModelHandler } from "./handlers/model"
import { ProviderHandler } from "./handlers/provider"
import { SessionHandler } from "./handlers/session"
import { StatsHandler } from "./handlers/stats"
import { PermissionHandler } from "./handlers/permission"
import { FileSystemHandler } from "./handlers/fs"
import { CommandHandler } from "./handlers/command"
import { SkillHandler } from "./handlers/skill"
import { EventHandler } from "./handlers/event"
import { AgentHandler } from "./handlers/agent"
import { HealthHandler } from "./handlers/health"
import { PtyHandler } from "./handlers/pty"
import { QuestionHandler } from "./handlers/question"
import { ReferenceHandler } from "./handlers/reference"
import { LocationHandler } from "./handlers/location"
import { DebugHandler } from "./handlers/debug"
import { IntegrationHandler } from "./handlers/integration"
import { CredentialHandler } from "./handlers/credential"
import { ProjectCopyHandler } from "./handlers/project-copy"
import { UsageHandler } from "./handlers/usage"
import { VoiceHandler } from "./handlers/voice"
import { JobHandler } from "./handlers/job"
import { PersistentPtyHandler, PersistentPtySessionHandler } from "./handlers/persistent-pty"
import { FormHandler } from "./handlers/form"
import { PluginHandler } from "./handlers/plugin"
import { WebSearchHandler } from "./handlers/websearch"
import { ExperimentalHandler } from "./handlers/experimental"
import { SecretHandler } from "./handlers/secret"
import { PushHandler } from "./handlers/push"
import { GenerateHandler } from "./handlers/generate"
import { AutomationFallbackHandler } from "./handlers/automation-fallback"
import { ConfigHandler } from "./handlers/config"

export const handlers = Layer.mergeAll(
  HealthHandler,
  LocationHandler,
  DebugHandler,
  AgentHandler,
  SessionHandler,
  StatsHandler,
  MessageHandler,
  ModelHandler,
  ProviderHandler,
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
  JobHandler,
  PersistentPtySessionHandler,
  PersistentPtyHandler,
  FormHandler,
  PluginHandler,
  WebSearchHandler,
  SecretHandler,
  PushHandler,
  GenerateHandler,
  AutomationFallbackHandler,
  ConfigHandler,
  ExperimentalHandler,
)
