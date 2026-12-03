import { Schema } from "effect"
import { HttpApi } from "effect/http-api"
import { EventV2 } from "@coderrupee/core/event"
import { EventManifest } from "@/event-manifest"
import { Credential } from "@coderrupee/core/credential"
import { Integration } from "@coderrupee/core/integration"
import { SkillV2 } from "@coderrupee/core/skill"
import { InstanceDisposed } from "@/server/event"
import { Question } from "@/question"
import { ConfigApi } from "./groups/config"
import { ControlApi } from "./groups/control"
import { ControlPlaneApi } from "./groups/control-plane"
import { EventApi } from "./groups/event"
import { ExperimentalApi } from "./groups/experimental"
import { FileApi } from "./groups/file"
import { InstanceApi } from "./groups/instance"
import { McpApi } from "./groups/mcp"
import { PermissionApi } from "./groups/permission"
import { makeConfigGroup } from "@coderrupee/protocol/groups/config"
import { makeFormGroup } from "@coderrupee/protocol/groups/form"
import { McpGroup } from "@coderrupee/protocol/groups/mcp"
import { ProjectGroup } from "@coderrupee/protocol/groups/project"
import { VcsGroup } from "@coderrupee/protocol/groups/vcs"
import { ShellGroup } from "@coderrupee/protocol/groups/shell"
import { WorktreeGroup } from "@coderrupee/protocol/groups/worktree"
import { ProjectApi } from "./groups/project"
import { ProjectCopyApi } from "./groups/project-copy"
import { ProviderApi } from "./groups/provider"
import { PtyApi, PtyConnectApi } from "./groups/pty"
import { QuestionApi } from "./groups/question"
import { SessionApi } from "./groups/session"
import { ScheduleApi } from "./groups/schedule"
import { SyncApi } from "./groups/sync"
import { TuiApi } from "./groups/tui"
import { WorkspaceApi } from "./groups/workspace"
import { makeApi } from "@coderrupee/protocol/api"
import { LocationMiddleware } from "@coderrupee/server/location"
import { SessionLocationMiddleware } from "@coderrupee/server/middleware/session-location"
import { GlobalApi } from "./groups/global"
import { Authorization } from "./middleware/authorization"
import { SchemaErrorMiddleware } from "./middleware/schema-error"

const EventSchema = Schema.Union([
  ...EventManifest.Latest.values()
    .map((definition) =>
      Schema.Struct({
        id: EventV2.ID,
        type: Schema.Literal(definition.type),
        properties: definition.data,
      }).annotate({ identifier: `Event.${definition.type}` }),
    )
    .toArray(),
  InstanceDisposed,
]).annotate({ identifier: "Event" })

export const ServerApi = makeApi({
  definitions: EventManifest.Latest.values().toArray(),
  locationMiddleware: LocationMiddleware,
  sessionLocationMiddleware: SessionLocationMiddleware,
})
  // Groups whose handlers need services that live in this package (project list/update, VCS info).
  .add(ProjectGroup)
  .add(VcsGroup.middleware(LocationMiddleware))
  .add(McpGroup.middleware(LocationMiddleware))
  .add(makeConfigGroup(LocationMiddleware))
  .add(makeFormGroup(LocationMiddleware))
  .add(WorktreeGroup)
  .add(ShellGroup.middleware(LocationMiddleware))

export const RootHttpApi = HttpApi.make("coderrupee-root")
  .addHttpApi(ControlApi)
  .addHttpApi(ControlPlaneApi)
  .addHttpApi(GlobalApi)
  .middleware(SchemaErrorMiddleware)
  .middleware(Authorization)

export const InstanceHttpApi = HttpApi.make("coderrupee-instance")
  .addHttpApi(ConfigApi)
  .addHttpApi(ExperimentalApi)
  .addHttpApi(FileApi)
  .addHttpApi(InstanceApi)
  .addHttpApi(McpApi)
  .addHttpApi(ProjectApi)
  .addHttpApi(ProjectCopyApi)
  .addHttpApi(PtyApi)
  .addHttpApi(QuestionApi)
  .addHttpApi(PermissionApi)
  .addHttpApi(ProviderApi)
  .addHttpApi(SessionApi)
  .addHttpApi(ScheduleApi)
  .addHttpApi(SyncApi)
  .addHttpApi(TuiApi)
  .addHttpApi(WorkspaceApi)
  .middleware(SchemaErrorMiddleware)

export const CoderRupeeHttpApi = HttpApi.make("coderrupee")
  .addHttpApi(RootHttpApi)
  .addHttpApi(EventApi)
  .addHttpApi(InstanceHttpApi)
  .addHttpApi(ServerApi)
  .addHttpApi(PtyConnectApi)
  .annotate(HttpApi.AdditionalSchemas, [
    EventSchema,
    Question.Replied,
    Question.Rejected,
    Credential.Value,
    Integration.Inputs,
    Integration.Method,
    Integration.Ref,
    SkillV2.Source,
  ])

export type RootHttpApiType = typeof RootHttpApi
export type InstanceHttpApiType = typeof InstanceHttpApi
