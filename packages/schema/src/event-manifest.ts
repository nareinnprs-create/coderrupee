export * as EventManifest from "./event-manifest.js"

import { Agent } from "./agent.js"
import { Artifact } from "./artifact.js"
import { Config } from "./config.js"
import { Credential } from "./credential.js"
import { Catalog } from "./catalog.js"
import { Command } from "./command.js"
import { Model } from "./model.js"
import { Provider } from "./provider.js"
import { Skill } from "./skill.js"
import { WebSearch } from "./websearch.js"
import { Push } from "./push.js"
import { SessionExtraEvent } from "./session-extra-event.js"
import { Durable } from "./durable-event-manifest.js"
import { Event } from "./event.js"
import { FileSystem } from "./filesystem.js"
import { FileSystemWatcher } from "./filesystem-watcher.js"
import { Form } from "./form.js"
import { Goal } from "./goal.js"
import { InstallationEvent } from "./installation-event.js"
import { Integration } from "./integration.js"
import { Job } from "./job.js"
import { LegacyEvent } from "./legacy-event.js"
import { LspEvent } from "./lsp-event.js"
import { McpEvent } from "./mcp-event.js"
import { ModelsDev } from "./models-dev.js"
import { Permission } from "./permission.js"
import { PermissionV1 } from "./permission-v1.js"
import { Plugin } from "./plugin.js"
import { Project } from "./project.js"
import { ProjectDirectories } from "./project-directories.js"
import { Pty } from "./pty.js"
import { Question } from "./question.js"
import { QuestionV1 } from "./question-v1.js"
import { Reference } from "./reference.js"
import { ServerEvent } from "./server-event.js"
import { SessionCompactionEvent } from "./session-compaction-event.js"
import { SessionEvent } from "./session-event.js"
import { SessionEventAlias } from "./session-event-alias.js"
import { SessionStatusEvent } from "./session-status-event.js"
import { PersistentPty } from "./persistent-pty.js"
import { SessionTodo } from "./session-todo.js"
import { SessionV1 } from "./session-v1.js"
import { TuiEvent } from "./tui-event.js"
import { VcsEvent } from "./vcs-event.js"
import { WorkspaceEvent } from "./workspace-event.js"
import { WorktreeEvent } from "./worktree-event.js"
import { Worktree } from "./worktree.js"
import { Shell } from "./shell.js"

const sessionV1DurableDefinitions = SessionV1.Event.Definitions.filter((definition) => definition.durable !== undefined)
const sessionV1LiveDefinitions = SessionV1.Event.Definitions.filter((definition) => definition.durable === undefined)

const coreDefinitions = Event.inventory(...sessionV1DurableDefinitions, ...SessionEvent.Definitions)

const foundationDefinitions = Event.inventory(
  ...ModelsDev.Event.Definitions,
  ...Integration.Event.Definitions,
  ...Catalog.Event.Definitions,
  ...coreDefinitions,
)

const featureDefinitions = Event.inventory(
  ...FileSystem.Event.Definitions,
  ...Reference.Event.Definitions,
  ...Permission.Event.Definitions,
  ...Plugin.Event.Definitions,
  ...ProjectDirectories.Event.Definitions,
  ...FileSystemWatcher.Event.Definitions,
  ...Pty.Event.Definitions,
  ...Question.Event.Definitions,
  ...Job.Event.Definitions,
  ...Form.Event.Definitions,
  ...Model.Event.Definitions,
  ...Provider.Event.Definitions,
  ...Agent.Event.Definitions,
  ...Command.Event.Definitions,
  ...Skill.Event.Definitions,
  ...WebSearch.Event.Definitions,
  ...Push.Event.Definitions,
  ...SessionExtraEvent.Event.Definitions,
  ...SessionEventAlias.Definitions,
  ...Credential.Event.Definitions,
  ...Artifact.Event.Definitions,
  ...Config.Event.Definitions,
  ...Worktree.Event.Definitions,
  ...Shell.Event.Definitions,
  ...PersistentPty.Event.Definitions,
)

export const ServerDefinitions = Event.inventory(
  ...foundationDefinitions,
  ...featureDefinitions,
  ...SessionTodo.Event.Definitions,
  ...Goal.Event.Definitions,
  // The app's working indicator and subagent panels follow the runner's run boundary.
  SessionStatusEvent.Status,
  // Session-scoped persistent terminals drive the desktop terminal panel.
  ...PersistentPty.Event.Definitions,
  ...McpEvent.Definitions,
  ServerEvent.LocationShutdown,
)

export const Definitions = Event.inventory(
  ...foundationDefinitions,
  ...sessionV1LiveDefinitions,
  ...InstallationEvent.Definitions,
  ...featureDefinitions,
  ...SessionTodo.Event.Definitions,
  ...Goal.Event.Definitions,
  ...LspEvent.Definitions,
  ...PermissionV1.Event.Definitions,
  ...TuiEvent.Definitions,
  ...McpEvent.Definitions,
  ...LegacyEvent.Definitions,
  ...Project.Event.Definitions,
  ...SessionStatusEvent.Definitions,
  ...QuestionV1.Event.Definitions,
  ...SessionCompactionEvent.Definitions,
  ...VcsEvent.Definitions,
  ...WorkspaceEvent.Definitions,
  ...WorktreeEvent.Definitions,
  ...ServerEvent.Definitions,
)
export const Latest = Event.latest(Definitions)
export { Durable }
