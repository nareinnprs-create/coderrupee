import type { CoderRupeeEventEncoded } from "@coderrupee/protocol/groups/event"

export type JsonValue =
  | null
  | boolean
  | number
  | string
  | ReadonlyArray<JsonValue>
  | { readonly [key: string]: JsonValue }

export type UnauthorizedError = { readonly _tag: "UnauthorizedError"; readonly message: string }
export const isUnauthorizedError = (value: unknown): value is UnauthorizedError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "UnauthorizedError"

export type InvalidRequestError = {
  readonly _tag: "InvalidRequestError"
  readonly message: string
  readonly kind?: string | undefined
  readonly field?: string | undefined
}
export const isInvalidRequestError = (value: unknown): value is InvalidRequestError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "InvalidRequestError"

export type UnknownError = {
  readonly _tag: "UnknownError"
  readonly message: string
  readonly ref?: string | undefined
}
export const isUnknownError = (value: unknown): value is UnknownError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "UnknownError"

export type ResourceNotFoundError = {
  readonly _tag: "ResourceNotFoundError"
  readonly resource: string
  readonly id: string
  readonly message: string
}
export const isResourceNotFoundError = (value: unknown): value is ResourceNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "ResourceNotFoundError"

export type InvalidCursorError = { readonly _tag: "InvalidCursorError"; readonly message: string }
export const isInvalidCursorError = (value: unknown): value is InvalidCursorError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "InvalidCursorError"

export type SessionNotFoundError = {
  readonly _tag: "SessionNotFoundError"
  readonly sessionID: string
  readonly message: string
}
export const isSessionNotFoundError = (value: unknown): value is SessionNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "SessionNotFoundError"

export type LocationNotFoundError = {
  readonly _tag: "LocationNotFoundError"
  readonly location: { readonly directory: string }
  readonly message: string
}
export const isLocationNotFoundError = (value: unknown): value is LocationNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "LocationNotFoundError"

export type MessageNotFoundError = {
  readonly _tag: "MessageNotFoundError"
  readonly sessionID: string
  readonly messageID: string
  readonly message: string
}
export const isMessageNotFoundError = (value: unknown): value is MessageNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "MessageNotFoundError"

export type ServiceUnavailableError = {
  readonly _tag: "ServiceUnavailableError"
  readonly message: string
  readonly service?: string | undefined
}
export const isServiceUnavailableError = (value: unknown): value is ServiceUnavailableError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "ServiceUnavailableError"

export type ConflictError = {
  readonly _tag: "ConflictError"
  readonly message: string
  readonly resource?: string | undefined
}
export const isConflictError = (value: unknown): value is ConflictError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "ConflictError"

export type FormNotFoundError = { readonly _tag: "FormNotFoundError"; readonly id: string; readonly message: string }
export const isFormNotFoundError = (value: unknown): value is FormNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "FormNotFoundError"

export type FormAlreadySettledError = {
  readonly _tag: "FormAlreadySettledError"
  readonly id: string
  readonly message: string
}
export const isFormAlreadySettledError = (value: unknown): value is FormAlreadySettledError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "FormAlreadySettledError"

export type FormInvalidAnswerError = {
  readonly _tag: "FormInvalidAnswerError"
  readonly id: string
  readonly message: string
}
export const isFormInvalidAnswerError = (value: unknown): value is FormInvalidAnswerError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "FormInvalidAnswerError"

export type ProviderNotFoundError = {
  readonly _tag: "ProviderNotFoundError"
  readonly providerID: string
  readonly message: string
}
export const isProviderNotFoundError = (value: unknown): value is ProviderNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "ProviderNotFoundError"

export type PermissionNotFoundError = {
  readonly _tag: "PermissionNotFoundError"
  readonly requestID: string
  readonly message: string
}
export const isPermissionNotFoundError = (value: unknown): value is PermissionNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "PermissionNotFoundError"

export type FileNotFoundError = { readonly _tag: "FileNotFoundError"; readonly path: string; readonly message: string }
export const isFileNotFoundError = (value: unknown): value is FileNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "FileNotFoundError"

export type PtyNotFoundError = { readonly _tag: "PtyNotFoundError"; readonly ptyID: string; readonly message: string }
export const isPtyNotFoundError = (value: unknown): value is PtyNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "PtyNotFoundError"

export type QuestionNotFoundError = {
  readonly _tag: "QuestionNotFoundError"
  readonly requestID: string
  readonly message: string
}
export const isQuestionNotFoundError = (value: unknown): value is QuestionNotFoundError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "QuestionNotFoundError"

export type ProjectCopyError = {
  readonly name: "ProjectCopyError"
  readonly data: { readonly message: string; readonly forceRequired?: boolean | undefined }
}
export const isProjectCopyError = (value: unknown): value is ProjectCopyError =>
  typeof value === "object" && value !== null && "name" in value && value["name"] === "ProjectCopyError"

export type ForbiddenError = { readonly _tag: "ForbiddenError"; readonly message: string }
export const isForbiddenError = (value: unknown): value is ForbiddenError =>
  typeof value === "object" && value !== null && "_tag" in value && value["_tag"] === "ForbiddenError"

export type HealthGetOutput = { readonly healthy: true }

export type HealthInfoOutput = {
  readonly version: string
  readonly pid: number
  readonly hostname?: string | undefined
  readonly urls: ReadonlyArray<string>
  readonly paths: { readonly tmp: string }
}

export type HealthPairOutput = { readonly code: string; readonly expires_in: number }

export type HealthConnectInput = { readonly code: { readonly code: string }["code"] }

export type HealthConnectOutput = { readonly token: string }

export type DebugHeapDumpInput = { readonly directory?: { readonly directory?: string | undefined }["directory"] }

export type DebugHeapDumpOutput = {
  readonly path: string
  readonly pid: number
  readonly memory: {
    readonly rss: number
    readonly heapTotal: number
    readonly heapUsed: number
    readonly external: number
    readonly arrayBuffers: number
  }
}

export type DebugLocationListOutput = ReadonlyArray<{
  readonly directory: string
  readonly workspaceID?: string | undefined
}>

export type DebugLocationDeleteInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type DebugLocationDeleteOutput = void

export type DebugLocationEvictInput = {
  readonly directory: { readonly directory: string; readonly workspaceID?: string | undefined }["directory"]
  readonly workspaceID?: { readonly directory: string; readonly workspaceID?: string | undefined }["workspaceID"]
}

export type DebugLocationEvictOutput = { readonly evicted: boolean }

export type DebugListOutput = ReadonlyArray<{
  readonly kind: string
  readonly message: string
  readonly stack?: string | undefined
  readonly at: string
  readonly app_version: string
  readonly platform: string
}>

export type LocationGetInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type LocationGetOutput = {
  readonly directory: string
  readonly workspaceID?: string
  readonly project: { readonly id: string; readonly directory: string }
}

export type LocationReloadInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type LocationReloadOutput = {}

export type AgentsListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type AgentsListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly request: {
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
    }
    readonly system?: string
    readonly description?: string
    readonly mode: "subagent" | "primary" | "all"
    readonly hidden: boolean
    readonly color?: string | "primary" | "secondary" | "accent" | "success" | "warning" | "error" | "info"
    readonly steps?: number
    readonly permissions: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
  }>
}

export type AgentsGetInput = {
  readonly agentID: { readonly agentID: string }["agentID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type AgentsGetOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly request: {
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
    }
    readonly system?: string
    readonly description?: string
    readonly mode: "subagent" | "primary" | "all"
    readonly hidden: boolean
    readonly color?: string | "primary" | "secondary" | "accent" | "success" | "warning" | "error" | "info"
    readonly steps?: number
    readonly permissions: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
  }
}

export type SessionsListInput = {
  readonly workspace?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["workspace"]
  readonly limit?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["limit"]
  readonly order?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["order"]
  readonly search?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["search"]
  readonly parentID?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["parentID"]
  readonly archived?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["archived"]
  readonly directory?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["directory"]
  readonly project?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["project"]
  readonly subpath?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["subpath"]
  readonly cursor?: {
    readonly workspace?: string | undefined
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly search?: string | undefined
    readonly parentID?: string | null | undefined
    readonly archived?: boolean | undefined
    readonly directory?: string | undefined
    readonly project?: string | undefined
    readonly subpath?: string | undefined
    readonly cursor?: string | undefined
  }["cursor"]
}

export type SessionsListOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly parentID?: string
    readonly projectID: string
    readonly agent?: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly cost: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly time: {
      readonly created: number
      readonly updated: number
      readonly viewed?: number
      readonly archived?: number
    }
    readonly title: string
    readonly location: { readonly directory: string; readonly workspaceID?: string }
    readonly subpath?: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
    readonly revert?: {
      readonly messageID: string
      readonly partID?: string
      readonly snapshot?: string
      readonly diff?: string
      readonly files?: ReadonlyArray<{
        readonly path: string
        readonly status: "added" | "modified" | "deleted"
        readonly additions: number
        readonly deletions: number
        readonly patch: string
      }>
    }
  }>
  readonly cursor: { readonly previous?: string | null; readonly next?: string | null }
}

export type SessionsCreateInput = {
  readonly id?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["id"]
  readonly parentID?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["parentID"]
  readonly title?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["title"]
  readonly agent?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["agent"]
  readonly model?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["model"]
  readonly location?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["location"]
  readonly metadata?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["metadata"]
  readonly permissions?: {
    readonly id?: string | null
    readonly parentID?: string | null
    readonly title?: string | null
    readonly agent?: string | null
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }> | null
  }["permissions"]
}

export type SessionsCreateOutput = {
  readonly data: {
    readonly id: string
    readonly parentID?: string
    readonly projectID: string
    readonly agent?: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly cost: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly time: {
      readonly created: number
      readonly updated: number
      readonly viewed?: number
      readonly archived?: number
    }
    readonly title: string
    readonly location: { readonly directory: string; readonly workspaceID?: string }
    readonly subpath?: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
    readonly revert?: {
      readonly messageID: string
      readonly partID?: string
      readonly snapshot?: string
      readonly diff?: string
      readonly files?: ReadonlyArray<{
        readonly path: string
        readonly status: "added" | "modified" | "deleted"
        readonly additions: number
        readonly deletions: number
        readonly patch: string
      }>
    }
  }
}["data"]

export type SessionsActiveOutput = { readonly data: { readonly [x: string]: { readonly type: "running" } } }["data"]

export type SessionsGetInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsGetOutput = {
  readonly data: {
    readonly id: string
    readonly parentID?: string
    readonly projectID: string
    readonly agent?: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly cost: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly time: {
      readonly created: number
      readonly updated: number
      readonly viewed?: number
      readonly archived?: number
    }
    readonly title: string
    readonly location: { readonly directory: string; readonly workspaceID?: string }
    readonly subpath?: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
    readonly revert?: {
      readonly messageID: string
      readonly partID?: string
      readonly snapshot?: string
      readonly diff?: string
      readonly files?: ReadonlyArray<{
        readonly path: string
        readonly status: "added" | "modified" | "deleted"
        readonly additions: number
        readonly deletions: number
        readonly patch: string
      }>
    }
  }
}["data"]

export type SessionsInboxListInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsInboxListOutput = {
  readonly data: ReadonlyArray<
    | {
        readonly id: string
        readonly sessionID: string
        readonly time: { readonly created: number }
        readonly type: "user"
        readonly payload: {
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
        readonly delivery: "steer" | "queue"
      }
    | {
        readonly id: string
        readonly sessionID: string
        readonly time: { readonly created: number }
        readonly type: "synthetic"
        readonly payload: {
          readonly text: string
          readonly description?: string
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
        readonly delivery: "steer" | "queue"
      }
    | {
        readonly id: string
        readonly sessionID: string
        readonly time: { readonly created: number }
        readonly type: "compaction"
        readonly payload: {}
        readonly delivery: "steer" | "queue"
      }
    | {
        readonly id: string
        readonly sessionID: string
        readonly time: { readonly created: number }
        readonly type: "move"
        readonly payload: {
          readonly location: { readonly directory: string; readonly workspaceID?: string }
          readonly projectID: string
          readonly subpath?: string
        }
        readonly delivery: "steer" | "queue"
      }
  >
}["data"]

export type SessionsSwitchAgentInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly agent: { readonly agent: string }["agent"]
}

export type SessionsSwitchAgentOutput = void

export type SessionsSwitchModelInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly model: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
  }["model"]
}

export type SessionsSwitchModelOutput = void

export type SessionsUpdateInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly title?: {
    readonly title?: string | undefined
    readonly metadata?: { readonly [x: string]: JsonValue } | undefined
    readonly permissions?:
      | ReadonlyArray<{ readonly action: string; readonly resource: string; readonly effect: "allow" | "deny" | "ask" }>
      | undefined
    readonly archived?: boolean | undefined
    readonly time?: { readonly archived?: number | undefined } | undefined
  }["title"]
  readonly metadata?: {
    readonly title?: string | undefined
    readonly metadata?: { readonly [x: string]: JsonValue } | undefined
    readonly permissions?:
      | ReadonlyArray<{ readonly action: string; readonly resource: string; readonly effect: "allow" | "deny" | "ask" }>
      | undefined
    readonly archived?: boolean | undefined
    readonly time?: { readonly archived?: number | undefined } | undefined
  }["metadata"]
  readonly permissions?: {
    readonly title?: string | undefined
    readonly metadata?: { readonly [x: string]: JsonValue } | undefined
    readonly permissions?:
      | ReadonlyArray<{ readonly action: string; readonly resource: string; readonly effect: "allow" | "deny" | "ask" }>
      | undefined
    readonly archived?: boolean | undefined
    readonly time?: { readonly archived?: number | undefined } | undefined
  }["permissions"]
  readonly archived?: {
    readonly title?: string | undefined
    readonly metadata?: { readonly [x: string]: JsonValue } | undefined
    readonly permissions?:
      | ReadonlyArray<{ readonly action: string; readonly resource: string; readonly effect: "allow" | "deny" | "ask" }>
      | undefined
    readonly archived?: boolean | undefined
    readonly time?: { readonly archived?: number | undefined } | undefined
  }["archived"]
  readonly time?: {
    readonly title?: string | undefined
    readonly metadata?: { readonly [x: string]: JsonValue } | undefined
    readonly permissions?:
      | ReadonlyArray<{ readonly action: string; readonly resource: string; readonly effect: "allow" | "deny" | "ask" }>
      | undefined
    readonly archived?: boolean | undefined
    readonly time?: { readonly archived?: number | undefined } | undefined
  }["time"]
}

export type SessionsUpdateOutput = void

export type SessionsMoveInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly directory: { readonly directory: string; readonly delivery?: ("steer" | "queue") | undefined }["directory"]
  readonly delivery?: { readonly directory: string; readonly delivery?: ("steer" | "queue") | undefined }["delivery"]
}

export type SessionsMoveOutput = void

export type SessionsForkInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly before?: { readonly before?: string | undefined }["before"]
}

export type SessionsForkOutput = {
  readonly data: {
    readonly id: string
    readonly parentID?: string
    readonly projectID: string
    readonly agent?: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly cost: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly time: {
      readonly created: number
      readonly updated: number
      readonly viewed?: number
      readonly archived?: number
    }
    readonly title: string
    readonly location: { readonly directory: string; readonly workspaceID?: string }
    readonly subpath?: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
    readonly revert?: {
      readonly messageID: string
      readonly partID?: string
      readonly snapshot?: string
      readonly diff?: string
      readonly files?: ReadonlyArray<{
        readonly path: string
        readonly status: "added" | "modified" | "deleted"
        readonly additions: number
        readonly deletions: number
        readonly patch: string
      }>
    }
  }
}["data"]

export type SessionsDiffInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly from?: {
    readonly from?: string | undefined
    readonly to?: string | undefined
    readonly context?: number | undefined
  }["from"]
  readonly to?: {
    readonly from?: string | undefined
    readonly to?: string | undefined
    readonly context?: number | undefined
  }["to"]
  readonly context?: {
    readonly from?: string | undefined
    readonly to?: string | undefined
    readonly context?: number | undefined
  }["context"]
}

export type SessionsDiffOutput = {
  readonly data: ReadonlyArray<{
    readonly file?: string
    readonly patch?: string
    readonly additions: number
    readonly deletions: number
    readonly status?: "added" | "deleted" | "modified"
  }>
}["data"]

export type SessionsViewInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly idle: { readonly idle: number }["idle"]
}

export type SessionsViewOutput = void

export type SessionsGenerateInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly prompt: { readonly prompt: string }["prompt"]
}

export type SessionsGenerateOutput = {
  readonly data: {
    readonly text: string
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly cost: number
  }
}["data"]

export type SessionsSyntheticInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly id?: {
    readonly id?: string | undefined
    readonly text: string
    readonly description?: string | undefined
    readonly metadata?: { readonly [x: string]: unknown } | undefined
    readonly delivery?: ("steer" | "queue") | undefined
    readonly resume?: boolean | undefined
  }["id"]
  readonly text: {
    readonly id?: string | undefined
    readonly text: string
    readonly description?: string | undefined
    readonly metadata?: { readonly [x: string]: unknown } | undefined
    readonly delivery?: ("steer" | "queue") | undefined
    readonly resume?: boolean | undefined
  }["text"]
  readonly description?: {
    readonly id?: string | undefined
    readonly text: string
    readonly description?: string | undefined
    readonly metadata?: { readonly [x: string]: unknown } | undefined
    readonly delivery?: ("steer" | "queue") | undefined
    readonly resume?: boolean | undefined
  }["description"]
  readonly metadata?: {
    readonly id?: string | undefined
    readonly text: string
    readonly description?: string | undefined
    readonly metadata?: { readonly [x: string]: unknown } | undefined
    readonly delivery?: ("steer" | "queue") | undefined
    readonly resume?: boolean | undefined
  }["metadata"]
  readonly delivery?: {
    readonly id?: string | undefined
    readonly text: string
    readonly description?: string | undefined
    readonly metadata?: { readonly [x: string]: unknown } | undefined
    readonly delivery?: ("steer" | "queue") | undefined
    readonly resume?: boolean | undefined
  }["delivery"]
  readonly resume?: {
    readonly id?: string | undefined
    readonly text: string
    readonly description?: string | undefined
    readonly metadata?: { readonly [x: string]: unknown } | undefined
    readonly delivery?: ("steer" | "queue") | undefined
    readonly resume?: boolean | undefined
  }["resume"]
}

export type SessionsSyntheticOutput = {
  readonly data: {
    readonly id: string
    readonly sessionID: string
    readonly time: { readonly created: number }
    readonly type: "synthetic"
    readonly payload: {
      readonly text: string
      readonly description?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
    }
    readonly delivery: "steer" | "queue"
  }
}["data"]

export type SessionsInboxCancelInput = {
  readonly sessionID: { readonly sessionID: string; readonly inboxID: string }["sessionID"]
  readonly inboxID: { readonly sessionID: string; readonly inboxID: string }["inboxID"]
}

export type SessionsInboxCancelOutput = void

export type SessionsInboxUpdateInput = {
  readonly sessionID: { readonly sessionID: string; readonly inboxID: string }["sessionID"]
  readonly inboxID: { readonly sessionID: string; readonly inboxID: string }["inboxID"]
  readonly delivery: { readonly delivery: "steer" | "queue" }["delivery"]
}

export type SessionsInboxUpdateOutput = void

export type SessionsFormListInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsFormListOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly sessionID: string
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
  }>
}["data"]

export type SessionsFormCreateInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly id?: {
    readonly id?: string | null
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
  }["id"]
  readonly title: {
    readonly id?: string | null
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
  }["title"]
  readonly metadata?: {
    readonly id?: string | null
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
  }["metadata"]
  readonly fields: {
    readonly id?: string | null
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
  }["fields"]
}

export type SessionsFormCreateOutput = {
  readonly data: {
    readonly id: string
    readonly sessionID: string
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
  }
}["data"]

export type SessionsFormGetInput = {
  readonly sessionID: { readonly sessionID: string; readonly formID: string }["sessionID"]
  readonly formID: { readonly sessionID: string; readonly formID: string }["formID"]
}

export type SessionsFormGetOutput = {
  readonly data: {
    readonly id: string
    readonly sessionID: string
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
    readonly state:
      | { readonly status: "pending" }
      | {
          readonly status: "answered"
          readonly answer: {
            readonly [x: string]: string | number | "Infinity" | "-Infinity" | "NaN" | boolean | ReadonlyArray<string>
          }
        }
      | { readonly status: "cancelled"; readonly message?: string }
  }
}["data"]

export type SessionsFormReplyInput = {
  readonly sessionID: { readonly sessionID: string; readonly formID: string }["sessionID"]
  readonly formID: { readonly sessionID: string; readonly formID: string }["formID"]
  readonly answer: {
    readonly answer: { readonly [x: string]: string | number | boolean | ReadonlyArray<string> }
  }["answer"]
}

export type SessionsFormReplyOutput = void

export type SessionsFormCancelInput = {
  readonly sessionID: { readonly sessionID: string; readonly formID: string }["sessionID"]
  readonly formID: { readonly sessionID: string; readonly formID: string }["formID"]
  readonly message?: { readonly message?: string | undefined }["message"]
}

export type SessionsFormCancelOutput = void

export type SessionsPromptInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly id?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["id"]
  readonly prompt?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["prompt"]
  readonly text?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["text"]
  readonly files?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["files"]
  readonly agents?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["agents"]
  readonly skills?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["skills"]
  readonly metadata?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["metadata"]
  readonly delivery?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["delivery"]
  readonly resume?: {
    readonly id?: string | null
    readonly prompt?: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    } | null
    readonly text?: string | null
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }>
    readonly metadata?: { readonly [x: string]: JsonValue } | null
    readonly delivery?: "steer" | "queue" | null
    readonly resume?: boolean | null
  }["resume"]
}

export type SessionsPromptOutput = {
  readonly data: {
    readonly admittedSeq: number
    readonly id: string
    readonly sessionID: string
    readonly prompt: {
      readonly text: string
      readonly files?: ReadonlyArray<{
        readonly uri: string
        readonly mime: string
        readonly name?: string
        readonly description?: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly agents?: ReadonlyArray<{
        readonly name: string
        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
      }>
      readonly skills?: ReadonlyArray<{
        readonly id: string
        readonly name: string
        readonly text?: string
        readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
      }>
    }
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly delivery: "steer" | "queue"
    readonly timeCreated: number
    readonly promotedSeq?: number
  }
}["data"]

export type SessionsShellInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly id?: {
    readonly id?: string | undefined
    readonly command: string
    readonly resume?: boolean | undefined
  }["id"]
  readonly command: {
    readonly id?: string | undefined
    readonly command: string
    readonly resume?: boolean | undefined
  }["command"]
  readonly resume?: {
    readonly id?: string | undefined
    readonly command: string
    readonly resume?: boolean | undefined
  }["resume"]
}

export type SessionsShellOutput = void

export type SessionsCommandInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly name: {
    readonly name: string
    readonly text: string
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly delivery?: "steer" | "queue" | null
  }["name"]
  readonly text: {
    readonly name: string
    readonly text: string
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly delivery?: "steer" | "queue" | null
  }["text"]
  readonly files?: {
    readonly name: string
    readonly text: string
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly delivery?: "steer" | "queue" | null
  }["files"]
  readonly agents?: {
    readonly name: string
    readonly text: string
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly delivery?: "steer" | "queue" | null
  }["agents"]
  readonly skills?: {
    readonly name: string
    readonly text: string
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly delivery?: "steer" | "queue" | null
  }["skills"]
  readonly delivery?: {
    readonly name: string
    readonly text: string
    readonly files?: ReadonlyArray<{
      readonly uri: string
      readonly name?: string
      readonly description?: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly agents?: ReadonlyArray<{
      readonly name: string
      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly skills?: ReadonlyArray<{
      readonly id: string
      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
    }> | null
    readonly delivery?: "steer" | "queue" | null
  }["delivery"]
}

export type SessionsCommandOutput = void

export type SessionsCompactInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsCompactOutput = void

export type SessionsEnvironmentInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly variables: { readonly variables: { readonly [x: string]: string } }["variables"]
}

export type SessionsEnvironmentOutput = void

export type SessionsWaitInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsWaitOutput = void

export type SessionsStageInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly messageID: { readonly messageID: string; readonly files?: boolean | undefined }["messageID"]
  readonly files?: { readonly messageID: string; readonly files?: boolean | undefined }["files"]
}

export type SessionsStageOutput = {
  readonly data: {
    readonly messageID: string
    readonly partID?: string
    readonly snapshot?: string
    readonly diff?: string
    readonly files?: ReadonlyArray<{
      readonly path: string
      readonly status: "added" | "modified" | "deleted"
      readonly additions: number
      readonly deletions: number
      readonly patch: string
    }>
  }
}["data"]

export type SessionsDeleteInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsDeleteOutput = void

export type SessionsClearInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsClearOutput = void

export type SessionsCommitInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsCommitOutput = void

export type SessionsCheckpointListInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsCheckpointListOutput = {
  readonly data: ReadonlyArray<{ readonly id: string; readonly messageID: string; readonly created: number }>
}["data"]

export type SessionsCheckpointRestoreInput = {
  readonly sessionID: { readonly sessionID: string; readonly markerID: string }["sessionID"]
  readonly markerID: { readonly sessionID: string; readonly markerID: string }["markerID"]
  readonly confirmed?: { readonly confirmed?: boolean | undefined }["confirmed"]
}

export type SessionsCheckpointRestoreOutput = void

export type SessionsContextInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsContextOutput = {
  readonly data: ReadonlyArray<
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "agent-switched"
        readonly agent: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "model-switched"
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly text: string
        readonly files?: ReadonlyArray<{
          readonly uri: string
          readonly mime: string
          readonly name?: string
          readonly description?: string
          readonly source?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly agents?: ReadonlyArray<{
          readonly name: string
          readonly source?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly skills?: ReadonlyArray<{
          readonly id: string
          readonly name: string
          readonly text?: string
          readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly type: "user"
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly sessionID: string
        readonly text: string
        readonly description?: string
        readonly type: "synthetic"
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "system"
        readonly text: string
        readonly description?: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number; readonly completed?: number }
        readonly type: "shell"
        readonly callID: string
        readonly command: string
        readonly output: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
        readonly type: "assistant"
        readonly agent: string
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        readonly content: ReadonlyArray<
          | { readonly type: "text"; readonly id: string; readonly text: string }
          | {
              readonly type: "reasoning"
              readonly id: string
              readonly text: string
              readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
              readonly time?: { readonly created: number; readonly completed?: number }
            }
          | {
              readonly type: "tool"
              readonly id: string
              readonly name: string
              readonly provider?: {
                readonly executed: boolean
                readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
              }
              readonly state:
                | { readonly status: "pending"; readonly input: string }
                | {
                    readonly status: "running"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                  }
                | {
                    readonly status: "completed"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly attachments?: ReadonlyArray<{
                      readonly uri: string
                      readonly mime: string
                      readonly name?: string
                      readonly description?: string
                      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                    readonly outputPaths?: ReadonlyArray<string>
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly result: JsonValue
                  }
                | {
                    readonly status: "error"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly error: { readonly type: "unknown"; readonly message: string }
                    readonly result: JsonValue
                  }
              readonly time: {
                readonly created: number
                readonly ran?: number
                readonly completed?: number
                readonly pruned?: number
              }
            }
        >
        readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
        readonly finish?: string
        readonly cost?: number
        readonly tokens?: {
          readonly input: number
          readonly output: number
          readonly reasoning: number
          readonly cache: { readonly read: number; readonly write: number }
        }
        readonly error?: { readonly type: "unknown"; readonly message: string }
      }
    | {
        readonly type: "compaction"
        readonly reason: "auto" | "manual"
        readonly summary: string
        readonly recent: string
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
      }
  >
}["data"]

export type SessionsHistoryInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly limit?: { readonly limit?: number | undefined; readonly after?: number | undefined }["limit"]
  readonly after?: { readonly limit?: number | undefined; readonly after?: number | undefined }["after"]
}

export type SessionsHistoryOutput = {
  readonly data: ReadonlyArray<
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.agent.switched"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly agent: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.model.switched"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.moved"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly location: { readonly directory: string; readonly workspaceID?: string }
          readonly subdirectory?: string
          readonly projectID?: string
          readonly subpath?: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.renamed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string; readonly title: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.metadata.updated"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly metadata: { readonly [x: string]: JsonValue }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.permissions"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly permissions: ReadonlyArray<{
            readonly action: string
            readonly resource: string
            readonly effect: "allow" | "deny" | "ask"
          }>
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.viewed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string; readonly idle: number }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.archived"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.unarchived"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.forked"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly parentID: string
          readonly boundary:
            | { readonly type: "before"; readonly messageID: string }
            | { readonly type: "through"; readonly messageID: string }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.inbox.enqueued"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly inboxID: string
          readonly item:
            | {
                readonly type: "user"
                readonly payload: {
                  readonly text: string
                  readonly files?: ReadonlyArray<{
                    readonly uri: string
                    readonly mime: string
                    readonly name?: string
                    readonly description?: string
                    readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                  }>
                  readonly agents?: ReadonlyArray<{
                    readonly name: string
                    readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                  }>
                  readonly skills?: ReadonlyArray<{
                    readonly id: string
                    readonly name: string
                    readonly text?: string
                    readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
                  }>
                  readonly metadata?: { readonly [x: string]: JsonValue }
                }
                readonly delivery: "steer" | "queue"
              }
            | {
                readonly type: "synthetic"
                readonly payload: {
                  readonly text: string
                  readonly description?: string
                  readonly metadata?: { readonly [x: string]: JsonValue }
                }
                readonly delivery: "steer" | "queue"
              }
            | { readonly type: "compaction"; readonly payload: {}; readonly delivery: "steer" | "queue" }
            | {
                readonly type: "move"
                readonly payload: {
                  readonly location: { readonly directory: string; readonly workspaceID?: string }
                  readonly projectID: string
                  readonly subpath?: string
                }
                readonly delivery: "steer" | "queue"
              }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.inbox.cancelled"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.inbox.delivery.changed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly inboxID: string
          readonly delivery: "steer" | "queue"
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.inbox.delivered"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.prompted"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly prompt: {
            readonly text: string
            readonly files?: ReadonlyArray<{
              readonly uri: string
              readonly mime: string
              readonly name?: string
              readonly description?: string
              readonly source?: { readonly start: number; readonly end: number; readonly text: string }
            }>
            readonly agents?: ReadonlyArray<{
              readonly name: string
              readonly source?: { readonly start: number; readonly end: number; readonly text: string }
            }>
            readonly skills?: ReadonlyArray<{
              readonly id: string
              readonly name: string
              readonly text?: string
              readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
            }>
          }
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly delivery: "steer" | "queue"
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.prompt.admitted"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly prompt: {
            readonly text: string
            readonly files?: ReadonlyArray<{
              readonly uri: string
              readonly mime: string
              readonly name?: string
              readonly description?: string
              readonly source?: { readonly start: number; readonly end: number; readonly text: string }
            }>
            readonly agents?: ReadonlyArray<{
              readonly name: string
              readonly source?: { readonly start: number; readonly end: number; readonly text: string }
            }>
            readonly skills?: ReadonlyArray<{
              readonly id: string
              readonly name: string
              readonly text?: string
              readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
            }>
          }
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly delivery: "steer" | "queue"
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.context.updated"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly text: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.synthetic"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly text: string
          readonly description?: string
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.shell.started"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly callID: string
          readonly command: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.shell.ended"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly callID: string
          readonly output: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.step.started"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly snapshot?: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.step.first-token"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.step.streamed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.step.ended"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly finish: string
          readonly cost: number
          readonly tokens: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly snapshot?: string
          readonly files?: ReadonlyArray<string>
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.step.failed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly error: { readonly type: "unknown"; readonly message: string }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.text.started"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly textID: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.text.ended"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly textID: string
          readonly text: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.tool.input.started"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly callID: string
          readonly name: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.tool.input.ended"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly callID: string
          readonly text: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.tool.called"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly callID: string
          readonly tool: string
          readonly input: { readonly [x: string]: JsonValue }
          readonly provider: {
            readonly executed: boolean
            readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
          }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.tool.progress"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly callID: string
          readonly structured: { readonly [x: string]: JsonValue }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly text: string }
            | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
          >
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.tool.success"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly callID: string
          readonly structured: { readonly [x: string]: JsonValue }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly text: string }
            | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
          >
          readonly outputPaths?: ReadonlyArray<string>
          readonly result: JsonValue
          readonly provider: {
            readonly executed: boolean
            readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
          }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.tool.failed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly callID: string
          readonly error: { readonly type: "unknown"; readonly message: string }
          readonly result: JsonValue
          readonly provider: {
            readonly executed: boolean
            readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
          }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.reasoning.started"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly reasoningID: string
          readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.reasoning.ended"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly reasoningID: string
          readonly text: string
          readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.retried"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly attempt: number
          readonly error: {
            readonly message: string
            readonly statusCode?: number
            readonly isRetryable: boolean
            readonly responseHeaders?: { readonly [x: string]: string }
            readonly responseBody?: string
            readonly metadata?: { readonly [x: string]: string }
          }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.compaction.started"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly reason: "auto" | "manual"
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.compaction.ended"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly messageID: string
          readonly reason: "auto" | "manual"
          readonly text: string
          readonly recent: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.revert.staged"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly revert: {
            readonly messageID: string
            readonly partID?: string
            readonly snapshot?: string
            readonly diff?: string
            readonly files?: ReadonlyArray<{
              readonly path: string
              readonly status: "added" | "modified" | "deleted"
              readonly additions: number
              readonly deletions: number
              readonly patch: string
            }>
          }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.revert.cleared"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.next.revert.committed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string; readonly messageID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.execution.started"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.execution.succeeded"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly timestamp: number; readonly sessionID: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.execution.failed"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly error: {
            readonly type: string
            readonly message: string
            readonly status?: number
            readonly response?: { readonly body: string }
            readonly retryAfterMs?: number
          }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.execution.interrupted"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly reason: "user" | "shutdown" | "superseded" | "inactivity"
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.usage.recorded"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly timestamp: number
          readonly sessionID: string
          readonly source: "title" | "compaction" | "generate"
          readonly cost: number
          readonly tokens: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.tool.durable"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly id: string
          readonly data: JsonValue
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.instructions.updated"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly sessionID: string
          readonly delta: { readonly [x: string]: string | "removed" }
          readonly text?: string
        }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.skill.activated"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: { readonly sessionID: string; readonly id: string; readonly name: string; readonly text: string }
      }
    | {
        readonly id: string
        readonly created: number
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly type: "session.retry.scheduled"
        readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
        readonly location?: { readonly directory: string; readonly workspaceID?: string }
        readonly data: {
          readonly sessionID: string
          readonly assistantMessageID: string
          readonly attempt: number
          readonly at: number
          readonly error: {
            readonly type: string
            readonly message: string
            readonly status?: number
            readonly response?: { readonly body: string }
            readonly retryAfterMs?: number
          }
        }
      }
  >
  readonly hasMore: boolean
}

export type SessionsEventsInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly after?: { readonly after?: number | undefined }["after"]
}

export type SessionsEventsOutput =
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.agent.switched"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly agent: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.model.switched"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.moved"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly location: { readonly directory: string; readonly workspaceID?: string }
        readonly subdirectory?: string
        readonly projectID?: string
        readonly subpath?: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.renamed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string; readonly title: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.metadata.updated"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly metadata: { readonly [x: string]: JsonValue }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.permissions"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly permissions: ReadonlyArray<{
          readonly action: string
          readonly resource: string
          readonly effect: "allow" | "deny" | "ask"
        }>
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.viewed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string; readonly idle: number }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.archived"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.unarchived"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.forked"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly parentID: string
        readonly boundary:
          | { readonly type: "before"; readonly messageID: string }
          | { readonly type: "through"; readonly messageID: string }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.inbox.enqueued"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly inboxID: string
        readonly item:
          | {
              readonly type: "user"
              readonly payload: {
                readonly text: string
                readonly files?: ReadonlyArray<{
                  readonly uri: string
                  readonly mime: string
                  readonly name?: string
                  readonly description?: string
                  readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                }>
                readonly agents?: ReadonlyArray<{
                  readonly name: string
                  readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                }>
                readonly skills?: ReadonlyArray<{
                  readonly id: string
                  readonly name: string
                  readonly text?: string
                  readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
                }>
                readonly metadata?: { readonly [x: string]: unknown }
              }
              readonly delivery: "steer" | "queue"
            }
          | {
              readonly type: "synthetic"
              readonly payload: {
                readonly text: string
                readonly description?: string
                readonly metadata?: { readonly [x: string]: unknown }
              }
              readonly delivery: "steer" | "queue"
            }
          | { readonly type: "compaction"; readonly payload: {}; readonly delivery: "steer" | "queue" }
          | {
              readonly type: "move"
              readonly payload: {
                readonly location: { readonly directory: string; readonly workspaceID?: string }
                readonly projectID: string
                readonly subpath?: string
              }
              readonly delivery: "steer" | "queue"
            }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.inbox.cancelled"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.inbox.delivery.changed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly inboxID: string
        readonly delivery: "steer" | "queue"
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.inbox.delivered"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.prompted"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly prompt: {
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
        }
        readonly metadata?: { readonly [x: string]: unknown }
        readonly delivery: "steer" | "queue"
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.prompt.admitted"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly prompt: {
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
        }
        readonly metadata?: { readonly [x: string]: unknown }
        readonly delivery: "steer" | "queue"
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.context.updated"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly text: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.synthetic"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly text: string
        readonly description?: string
        readonly metadata?: { readonly [x: string]: unknown }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.shell.started"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly callID: string
        readonly command: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.shell.ended"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly callID: string
        readonly output: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.step.started"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly agent: string
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        readonly snapshot?: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.step.first-token"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.step.streamed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.step.ended"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly finish: string
        readonly cost: number
        readonly tokens: {
          readonly input: number
          readonly output: number
          readonly reasoning: number
          readonly cache: { readonly read: number; readonly write: number }
        }
        readonly snapshot?: string
        readonly files?: ReadonlyArray<string>
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.step.failed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly error: { readonly type: "unknown"; readonly message: string }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.text.started"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly textID: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.text.ended"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly textID: string
        readonly text: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.tool.input.started"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly callID: string
        readonly name: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.tool.input.ended"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly callID: string
        readonly text: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.tool.called"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly callID: string
        readonly tool: string
        readonly input: { readonly [x: string]: unknown }
        readonly provider: {
          readonly executed: boolean
          readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
        }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.tool.progress"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly callID: string
        readonly structured: { readonly [x: string]: unknown }
        readonly content: ReadonlyArray<
          | { readonly type: "text"; readonly text: string }
          | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
        >
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.tool.success"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly callID: string
        readonly structured: { readonly [x: string]: unknown }
        readonly content: ReadonlyArray<
          | { readonly type: "text"; readonly text: string }
          | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
        >
        readonly outputPaths?: ReadonlyArray<string>
        readonly result?: unknown
        readonly provider: {
          readonly executed: boolean
          readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
        }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.tool.failed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly callID: string
        readonly error: { readonly type: "unknown"; readonly message: string }
        readonly result?: unknown
        readonly provider: {
          readonly executed: boolean
          readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
        }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.reasoning.started"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly reasoningID: string
        readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.reasoning.ended"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly reasoningID: string
        readonly text: string
        readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.retried"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly attempt: number
        readonly error: {
          readonly message: string
          readonly statusCode?: number
          readonly isRetryable: boolean
          readonly responseHeaders?: { readonly [x: string]: string }
          readonly responseBody?: string
          readonly metadata?: { readonly [x: string]: string }
        }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.compaction.started"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly reason: "auto" | "manual"
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.compaction.ended"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly messageID: string
        readonly reason: "auto" | "manual"
        readonly text: string
        readonly recent: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.revert.staged"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly revert: {
          readonly messageID: string
          readonly partID?: string
          readonly snapshot?: string
          readonly diff?: string
          readonly files?: ReadonlyArray<{
            readonly path: string
            readonly status: "added" | "modified" | "deleted"
            readonly additions: number
            readonly deletions: number
            readonly patch: string
          }>
        }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.revert.cleared"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.next.revert.committed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string; readonly messageID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.execution.started"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.execution.succeeded"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly timestamp: number; readonly sessionID: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.execution.failed"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly error: {
          readonly type: string
          readonly message: string
          readonly status?: number
          readonly response?: { readonly body: string }
          readonly retryAfterMs?: number
        }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.execution.interrupted"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly reason: "user" | "shutdown" | "superseded" | "inactivity"
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.usage.recorded"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly timestamp: number
        readonly sessionID: string
        readonly source: "title" | "compaction" | "generate"
        readonly cost: number
        readonly tokens: {
          readonly input: number
          readonly output: number
          readonly reasoning: number
          readonly cache: { readonly read: number; readonly write: number }
        }
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.tool.durable"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly id: string
        readonly data: unknown
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.instructions.updated"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly sessionID: string
        readonly delta: { readonly [x: string]: string | "removed" }
        readonly text?: string
      }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.skill.activated"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: { readonly sessionID: string; readonly id: string; readonly name: string; readonly text: string }
    }
  | {
      readonly id: string
      readonly created: number
      readonly metadata?: { readonly [x: string]: unknown }
      readonly type: "session.retry.scheduled"
      readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
      readonly location?: { readonly directory: string; readonly workspaceID?: string }
      readonly data: {
        readonly sessionID: string
        readonly assistantMessageID: string
        readonly attempt: number
        readonly at: number
        readonly error: {
          readonly type: string
          readonly message: string
          readonly status?: number
          readonly response?: { readonly body: string }
          readonly retryAfterMs?: number
        }
      }
    }

export type SessionsLogInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly after?: { readonly after?: number | undefined; readonly follow?: boolean | undefined }["after"]
  readonly follow?: { readonly after?: number | undefined; readonly follow?: boolean | undefined }["follow"]
}

export type SessionsLogOutput =
  | (
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.agent.switched"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly agent: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.model.switched"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.moved"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly location: { readonly directory: string; readonly workspaceID?: string }
            readonly subdirectory?: string
            readonly projectID?: string
            readonly subpath?: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.renamed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly title: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.metadata.updated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly metadata: { readonly [x: string]: JsonValue }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.permissions"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly permissions: ReadonlyArray<{
              readonly action: string
              readonly resource: string
              readonly effect: "allow" | "deny" | "ask"
            }>
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.viewed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly idle: number }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.archived"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.unarchived"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.forked"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly parentID: string
            readonly boundary:
              | { readonly type: "before"; readonly messageID: string }
              | { readonly type: "through"; readonly messageID: string }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.inbox.enqueued"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly inboxID: string
            readonly item:
              | {
                  readonly type: "user"
                  readonly payload: {
                    readonly text: string
                    readonly files?: ReadonlyArray<{
                      readonly uri: string
                      readonly mime: string
                      readonly name?: string
                      readonly description?: string
                      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly agents?: ReadonlyArray<{
                      readonly name: string
                      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly skills?: ReadonlyArray<{
                      readonly id: string
                      readonly name: string
                      readonly text?: string
                      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly metadata?: { readonly [x: string]: unknown }
                  }
                  readonly delivery: "steer" | "queue"
                }
              | {
                  readonly type: "synthetic"
                  readonly payload: {
                    readonly text: string
                    readonly description?: string
                    readonly metadata?: { readonly [x: string]: unknown }
                  }
                  readonly delivery: "steer" | "queue"
                }
              | { readonly type: "compaction"; readonly payload: {}; readonly delivery: "steer" | "queue" }
              | {
                  readonly type: "move"
                  readonly payload: {
                    readonly location: { readonly directory: string; readonly workspaceID?: string }
                    readonly projectID: string
                    readonly subpath?: string
                  }
                  readonly delivery: "steer" | "queue"
                }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.inbox.cancelled"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.inbox.delivery.changed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly inboxID: string
            readonly delivery: "steer" | "queue"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.inbox.delivered"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.prompted"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly prompt: {
              readonly text: string
              readonly files?: ReadonlyArray<{
                readonly uri: string
                readonly mime: string
                readonly name?: string
                readonly description?: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly agents?: ReadonlyArray<{
                readonly name: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly skills?: ReadonlyArray<{
                readonly id: string
                readonly name: string
                readonly text?: string
                readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
              }>
            }
            readonly metadata?: { readonly [x: string]: unknown }
            readonly delivery: "steer" | "queue"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.prompt.admitted"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly prompt: {
              readonly text: string
              readonly files?: ReadonlyArray<{
                readonly uri: string
                readonly mime: string
                readonly name?: string
                readonly description?: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly agents?: ReadonlyArray<{
                readonly name: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly skills?: ReadonlyArray<{
                readonly id: string
                readonly name: string
                readonly text?: string
                readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
              }>
            }
            readonly metadata?: { readonly [x: string]: unknown }
            readonly delivery: "steer" | "queue"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.context.updated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.synthetic"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly text: string
            readonly description?: string
            readonly metadata?: { readonly [x: string]: unknown }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.shell.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly callID: string
            readonly command: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.shell.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly callID: string
            readonly output: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly agent: string
            readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
            readonly snapshot?: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.step.first-token"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.streamed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly finish: string
            readonly cost: number
            readonly tokens: {
              readonly input: number
              readonly output: number
              readonly reasoning: number
              readonly cache: { readonly read: number; readonly write: number }
            }
            readonly snapshot?: string
            readonly files?: ReadonlyArray<string>
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.failed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly error: { readonly type: "unknown"; readonly message: string }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.text.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly textID: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.text.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly textID: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.input.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly name: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.input.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.called"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly tool: string
            readonly input: { readonly [x: string]: unknown }
            readonly provider: {
              readonly executed: boolean
              readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.progress"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly structured: { readonly [x: string]: unknown }
            readonly content: ReadonlyArray<
              | { readonly type: "text"; readonly text: string }
              | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
            >
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.success"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly structured: { readonly [x: string]: unknown }
            readonly content: ReadonlyArray<
              | { readonly type: "text"; readonly text: string }
              | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
            >
            readonly outputPaths?: ReadonlyArray<string>
            readonly result?: unknown
            readonly provider: {
              readonly executed: boolean
              readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.failed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly error: { readonly type: "unknown"; readonly message: string }
            readonly result?: unknown
            readonly provider: {
              readonly executed: boolean
              readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.reasoning.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly reasoningID: string
            readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.reasoning.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly reasoningID: string
            readonly text: string
            readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.retried"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly attempt: number
            readonly error: {
              readonly message: string
              readonly statusCode?: number
              readonly isRetryable: boolean
              readonly responseHeaders?: { readonly [x: string]: string }
              readonly responseBody?: string
              readonly metadata?: { readonly [x: string]: string }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.compaction.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly reason: "auto" | "manual"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.compaction.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly reason: "auto" | "manual"
            readonly text: string
            readonly recent: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.revert.staged"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly revert: {
              readonly messageID: string
              readonly partID?: string
              readonly snapshot?: string
              readonly diff?: string
              readonly files?: ReadonlyArray<{
                readonly path: string
                readonly status: "added" | "modified" | "deleted"
                readonly additions: number
                readonly deletions: number
                readonly patch: string
              }>
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.revert.cleared"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.revert.committed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly messageID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.succeeded"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.failed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly error: {
              readonly type: string
              readonly message: string
              readonly status?: number
              readonly response?: { readonly body: string }
              readonly retryAfterMs?: number
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.interrupted"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly reason: "user" | "shutdown" | "superseded" | "inactivity"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.usage.recorded"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly source: "title" | "compaction" | "generate"
            readonly cost: number
            readonly tokens: {
              readonly input: number
              readonly output: number
              readonly reasoning: number
              readonly cache: { readonly read: number; readonly write: number }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.tool.durable"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly id: string
            readonly data: unknown
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.instructions.updated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly delta: { readonly [x: string]: string | "removed" }
            readonly text?: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.skill.activated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly id: string
            readonly name: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.retry.scheduled"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly attempt: number
            readonly at: number
            readonly error: {
              readonly type: string
              readonly message: string
              readonly status?: number
              readonly response?: { readonly body: string }
              readonly retryAfterMs?: number
            }
          }
        }
    )
  | { readonly type: "log.synced"; readonly aggregateID: string; readonly seq?: number }

export type SessionsBackgroundInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsBackgroundOutput = void

export type SessionsInterruptInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly resume?: { readonly resume?: boolean | undefined }["resume"]
}

export type SessionsInterruptOutput = void

export type SessionsMessageInput = {
  readonly sessionID: { readonly sessionID: string; readonly messageID: string }["sessionID"]
  readonly messageID: { readonly sessionID: string; readonly messageID: string }["messageID"]
}

export type SessionsMessageOutput = {
  readonly data:
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "agent-switched"
        readonly agent: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "model-switched"
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly text: string
        readonly files?: ReadonlyArray<{
          readonly uri: string
          readonly mime: string
          readonly name?: string
          readonly description?: string
          readonly source?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly agents?: ReadonlyArray<{
          readonly name: string
          readonly source?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly skills?: ReadonlyArray<{
          readonly id: string
          readonly name: string
          readonly text?: string
          readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly type: "user"
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly sessionID: string
        readonly text: string
        readonly description?: string
        readonly type: "synthetic"
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "system"
        readonly text: string
        readonly description?: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number; readonly completed?: number }
        readonly type: "shell"
        readonly callID: string
        readonly command: string
        readonly output: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
        readonly type: "assistant"
        readonly agent: string
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        readonly content: ReadonlyArray<
          | { readonly type: "text"; readonly id: string; readonly text: string }
          | {
              readonly type: "reasoning"
              readonly id: string
              readonly text: string
              readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
              readonly time?: { readonly created: number; readonly completed?: number }
            }
          | {
              readonly type: "tool"
              readonly id: string
              readonly name: string
              readonly provider?: {
                readonly executed: boolean
                readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
              }
              readonly state:
                | { readonly status: "pending"; readonly input: string }
                | {
                    readonly status: "running"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                  }
                | {
                    readonly status: "completed"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly attachments?: ReadonlyArray<{
                      readonly uri: string
                      readonly mime: string
                      readonly name?: string
                      readonly description?: string
                      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                    readonly outputPaths?: ReadonlyArray<string>
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly result: JsonValue
                  }
                | {
                    readonly status: "error"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly error: { readonly type: "unknown"; readonly message: string }
                    readonly result: JsonValue
                  }
              readonly time: {
                readonly created: number
                readonly ran?: number
                readonly completed?: number
                readonly pruned?: number
              }
            }
        >
        readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
        readonly finish?: string
        readonly cost?: number
        readonly tokens?: {
          readonly input: number
          readonly output: number
          readonly reasoning: number
          readonly cache: { readonly read: number; readonly write: number }
        }
        readonly error?: { readonly type: "unknown"; readonly message: string }
      }
    | {
        readonly type: "compaction"
        readonly reason: "auto" | "manual"
        readonly summary: string
        readonly recent: string
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
      }
}["data"]

export type SessionsRemoveInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type SessionsRemoveOutput = void

export type SessionsImportInput = {
  readonly info: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
  }["info"]
  readonly messages: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
  }["messages"]
  readonly location?: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
  }["location"]
}

export type SessionsImportOutput = {
  readonly data: {
    readonly id: string
    readonly parentID?: string
    readonly projectID: string
    readonly agent?: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly cost: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly time: {
      readonly created: number
      readonly updated: number
      readonly viewed?: number
      readonly archived?: number
    }
    readonly title: string
    readonly location: { readonly directory: string; readonly workspaceID?: string }
    readonly subpath?: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
    readonly revert?: {
      readonly messageID: string
      readonly partID?: string
      readonly snapshot?: string
      readonly diff?: string
      readonly files?: ReadonlyArray<{
        readonly path: string
        readonly status: "added" | "modified" | "deleted"
        readonly additions: number
        readonly deletions: number
        readonly patch: string
      }>
    }
  }
}["data"]

export type SessionsExportInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly sanitize?: { readonly sanitize?: boolean | undefined }["sanitize"]
}

export type SessionsExportOutput = {
  readonly data: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
  }
}["data"]

export type MessagesListInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly limit?: {
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly cursor?: string | undefined
  }["limit"]
  readonly order?: {
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly cursor?: string | undefined
  }["order"]
  readonly cursor?: {
    readonly limit?: number | undefined
    readonly order?: "asc" | "desc" | undefined
    readonly cursor?: string | undefined
  }["cursor"]
}

export type MessagesListOutput = {
  readonly data: ReadonlyArray<
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "agent-switched"
        readonly agent: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "model-switched"
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly text: string
        readonly files?: ReadonlyArray<{
          readonly uri: string
          readonly mime: string
          readonly name?: string
          readonly description?: string
          readonly source?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly agents?: ReadonlyArray<{
          readonly name: string
          readonly source?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly skills?: ReadonlyArray<{
          readonly id: string
          readonly name: string
          readonly text?: string
          readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
        }>
        readonly type: "user"
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly sessionID: string
        readonly text: string
        readonly description?: string
        readonly type: "synthetic"
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
        readonly type: "system"
        readonly text: string
        readonly description?: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number; readonly completed?: number }
        readonly type: "shell"
        readonly callID: string
        readonly command: string
        readonly output: string
      }
    | {
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
        readonly type: "assistant"
        readonly agent: string
        readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        readonly content: ReadonlyArray<
          | { readonly type: "text"; readonly id: string; readonly text: string }
          | {
              readonly type: "reasoning"
              readonly id: string
              readonly text: string
              readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
              readonly time?: { readonly created: number; readonly completed?: number }
            }
          | {
              readonly type: "tool"
              readonly id: string
              readonly name: string
              readonly provider?: {
                readonly executed: boolean
                readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
              }
              readonly state:
                | { readonly status: "pending"; readonly input: string }
                | {
                    readonly status: "running"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                  }
                | {
                    readonly status: "completed"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly attachments?: ReadonlyArray<{
                      readonly uri: string
                      readonly mime: string
                      readonly name?: string
                      readonly description?: string
                      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                    readonly outputPaths?: ReadonlyArray<string>
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly result: JsonValue
                  }
                | {
                    readonly status: "error"
                    readonly input: { readonly [x: string]: JsonValue }
                    readonly content: ReadonlyArray<
                      | { readonly type: "text"; readonly text: string }
                      | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                    >
                    readonly structured: { readonly [x: string]: JsonValue }
                    readonly error: { readonly type: "unknown"; readonly message: string }
                    readonly result: JsonValue
                  }
              readonly time: {
                readonly created: number
                readonly ran?: number
                readonly completed?: number
                readonly pruned?: number
              }
            }
        >
        readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
        readonly finish?: string
        readonly cost?: number
        readonly tokens?: {
          readonly input: number
          readonly output: number
          readonly reasoning: number
          readonly cache: { readonly read: number; readonly write: number }
        }
        readonly error?: { readonly type: "unknown"; readonly message: string }
      }
    | {
        readonly type: "compaction"
        readonly reason: "auto" | "manual"
        readonly summary: string
        readonly recent: string
        readonly id: string
        readonly metadata?: { readonly [x: string]: JsonValue }
        readonly time: { readonly created: number }
      }
  >
  readonly cursor: { readonly previous?: string | null; readonly next?: string | null }
}

export type ModelsListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ModelsListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly providerID: string
    readonly family?: string
    readonly name: string
    readonly api:
      | {
          readonly id: string
          readonly type: "aisdk"
          readonly package: string
          readonly url?: string
          readonly settings?: { readonly [x: string]: JsonValue }
        }
      | {
          readonly id: string
          readonly type: "native"
          readonly url?: string
          readonly settings: { readonly [x: string]: JsonValue }
        }
    readonly capabilities: {
      readonly tools: boolean
      readonly freeform?: ReadonlyArray<"text" | "regex" | "lark">
      readonly input: ReadonlyArray<string>
      readonly output: ReadonlyArray<string>
      readonly temperature?: boolean
    }
    readonly request: {
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
      readonly variant?: string
    }
    readonly variants: ReadonlyArray<{
      readonly id: string
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
    }>
    readonly experimental?: {
      readonly speed?: { readonly base: string; readonly id: string; readonly faster: boolean }
    }
    readonly time: { readonly released: number }
    readonly cost: ReadonlyArray<{
      readonly tier?: { readonly type: "context"; readonly size: number }
      readonly input: number
      readonly output: number
      readonly cache: { readonly read: number; readonly write: number }
    }>
    readonly status: "alpha" | "beta" | "deprecated" | "active"
    readonly enabled: boolean
    readonly limit: { readonly context: number; readonly input?: number; readonly output: number }
  }>
}

export type ModelsDefaultInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ModelsDefaultOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly providerID: string
    readonly family?: string
    readonly name: string
    readonly api:
      | {
          readonly id: string
          readonly type: "aisdk"
          readonly package: string
          readonly url?: string
          readonly settings?: { readonly [x: string]: JsonValue }
        }
      | {
          readonly id: string
          readonly type: "native"
          readonly url?: string
          readonly settings: { readonly [x: string]: JsonValue }
        }
    readonly capabilities: {
      readonly tools: boolean
      readonly freeform?: ReadonlyArray<"text" | "regex" | "lark">
      readonly input: ReadonlyArray<string>
      readonly output: ReadonlyArray<string>
      readonly temperature?: boolean
    }
    readonly request: {
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
      readonly variant?: string
    }
    readonly variants: ReadonlyArray<{
      readonly id: string
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
    }>
    readonly experimental?: {
      readonly speed?: { readonly base: string; readonly id: string; readonly faster: boolean }
    }
    readonly time: { readonly released: number }
    readonly cost: ReadonlyArray<{
      readonly tier?: { readonly type: "context"; readonly size: number }
      readonly input: number
      readonly output: number
      readonly cache: { readonly read: number; readonly write: number }
    }>
    readonly status: "alpha" | "beta" | "deprecated" | "active"
    readonly enabled: boolean
    readonly limit: { readonly context: number; readonly input?: number; readonly output: number }
  } | null
}

export type ProvidersListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ProvidersListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly integrationID?: string
    readonly name: string
    readonly disabled?: boolean
    readonly api:
      | {
          readonly type: "aisdk"
          readonly package: string
          readonly url?: string
          readonly settings?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "native"; readonly url?: string; readonly settings: { readonly [x: string]: JsonValue } }
    readonly request: {
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
    }
  }>
}

export type ProvidersGetInput = {
  readonly providerID: { readonly providerID: string }["providerID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ProvidersGetOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly integrationID?: string
    readonly name: string
    readonly disabled?: boolean
    readonly api:
      | {
          readonly type: "aisdk"
          readonly package: string
          readonly url?: string
          readonly settings?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "native"; readonly url?: string; readonly settings: { readonly [x: string]: JsonValue } }
    readonly request: {
      readonly headers: { readonly [x: string]: string }
      readonly body: { readonly [x: string]: JsonValue }
    }
  }
}

export type IntegrationsListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type IntegrationsListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly name: string
    readonly methods: ReadonlyArray<
      | {
          readonly id: string
          readonly type: "oauth"
          readonly label: string
          readonly prompts?: ReadonlyArray<
            | {
                readonly type: "text"
                readonly key: string
                readonly message: string
                readonly placeholder?: string
                readonly when?: { readonly key: string; readonly op: "eq" | "neq"; readonly value: string }
              }
            | {
                readonly type: "select"
                readonly key: string
                readonly message: string
                readonly options: ReadonlyArray<{
                  readonly label: string
                  readonly value: string
                  readonly hint?: string
                }>
                readonly when?: { readonly key: string; readonly op: "eq" | "neq"; readonly value: string }
              }
          >
        }
      | {
          readonly id: string
          readonly type: "command"
          readonly label: string
          readonly command: ReadonlyArray<string>
        }
      | { readonly type: "key"; readonly label?: string }
      | { readonly type: "env"; readonly names: ReadonlyArray<string> }
    >
    readonly connections: ReadonlyArray<
      | {
          readonly type: "credential"
          readonly id: string
          readonly label: string
          readonly method: "key" | "oauth" | "external"
        }
      | { readonly type: "env"; readonly name: string }
    >
  }>
}

export type IntegrationsGetInput = {
  readonly integrationID: { readonly integrationID: string }["integrationID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type IntegrationsGetOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly name: string
    readonly methods: ReadonlyArray<
      | {
          readonly id: string
          readonly type: "oauth"
          readonly label: string
          readonly prompts?: ReadonlyArray<
            | {
                readonly type: "text"
                readonly key: string
                readonly message: string
                readonly placeholder?: string
                readonly when?: { readonly key: string; readonly op: "eq" | "neq"; readonly value: string }
              }
            | {
                readonly type: "select"
                readonly key: string
                readonly message: string
                readonly options: ReadonlyArray<{
                  readonly label: string
                  readonly value: string
                  readonly hint?: string
                }>
                readonly when?: { readonly key: string; readonly op: "eq" | "neq"; readonly value: string }
              }
          >
        }
      | {
          readonly id: string
          readonly type: "command"
          readonly label: string
          readonly command: ReadonlyArray<string>
        }
      | { readonly type: "key"; readonly label?: string }
      | { readonly type: "env"; readonly names: ReadonlyArray<string> }
    >
    readonly connections: ReadonlyArray<
      | {
          readonly type: "credential"
          readonly id: string
          readonly label: string
          readonly method: "key" | "oauth" | "external"
        }
      | { readonly type: "env"; readonly name: string }
    >
  } | null
}

export type IntegrationsConnectKeyInput = {
  readonly integrationID: { readonly integrationID: string }["integrationID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly key: { readonly key: string; readonly label?: string | undefined }["key"]
  readonly label?: { readonly key: string; readonly label?: string | undefined }["label"]
}

export type IntegrationsConnectKeyOutput = void

export type IntegrationsConnectOauthInput = {
  readonly integrationID: { readonly integrationID: string }["integrationID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly methodID: {
    readonly methodID: string
    readonly inputs: { readonly [x: string]: string }
    readonly label?: string | undefined
  }["methodID"]
  readonly inputs: {
    readonly methodID: string
    readonly inputs: { readonly [x: string]: string }
    readonly label?: string | undefined
  }["inputs"]
  readonly label?: {
    readonly methodID: string
    readonly inputs: { readonly [x: string]: string }
    readonly label?: string | undefined
  }["label"]
}

export type IntegrationsConnectOauthOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly attemptID: string
    readonly url: string
    readonly instructions: string
    readonly mode: "auto" | "code"
    readonly time: {
      readonly created: number | "Infinity" | "-Infinity" | "NaN"
      readonly expires: number | "Infinity" | "-Infinity" | "NaN"
    }
  }
}

export type IntegrationsAttemptStatusInput = {
  readonly attemptID: { readonly attemptID: string }["attemptID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type IntegrationsAttemptStatusOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data:
    | {
        readonly status: "pending"
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
    | {
        readonly status: "complete"
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
    | {
        readonly status: "failed"
        readonly message: string
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
    | {
        readonly status: "expired"
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
}

export type IntegrationsAttemptCompleteInput = {
  readonly attemptID: { readonly attemptID: string }["attemptID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly code?: { readonly code?: string | undefined }["code"]
}

export type IntegrationsAttemptCompleteOutput = void

export type IntegrationsAttemptCancelInput = {
  readonly attemptID: { readonly attemptID: string }["attemptID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type IntegrationsAttemptCancelOutput = void

export type IntegrationsConnectCommandInput = {
  readonly integrationID: { readonly integrationID: string }["integrationID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly methodID: { readonly methodID: string; readonly label?: string | undefined }["methodID"]
  readonly label?: { readonly methodID: string; readonly label?: string | undefined }["label"]
}

export type IntegrationsConnectCommandOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly attemptID: string
    readonly time: {
      readonly created: number | "Infinity" | "-Infinity" | "NaN"
      readonly expires: number | "Infinity" | "-Infinity" | "NaN"
    }
  }
}

export type IntegrationsCommandStatusInput = {
  readonly integrationID: { readonly integrationID: string; readonly attemptID: string }["integrationID"]
  readonly attemptID: { readonly integrationID: string; readonly attemptID: string }["attemptID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type IntegrationsCommandStatusOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data:
    | {
        readonly status: "pending"
        readonly message?: string
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
    | {
        readonly status: "complete"
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
    | {
        readonly status: "failed"
        readonly message: string
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
    | {
        readonly status: "expired"
        readonly time: {
          readonly created: number | "Infinity" | "-Infinity" | "NaN"
          readonly expires: number | "Infinity" | "-Infinity" | "NaN"
        }
      }
}

export type IntegrationsCommandCancelInput = {
  readonly integrationID: { readonly integrationID: string; readonly attemptID: string }["integrationID"]
  readonly attemptID: { readonly integrationID: string; readonly attemptID: string }["attemptID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type IntegrationsCommandCancelOutput = void

export type CredentialsListOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly integrationID: string
    readonly label: string
    readonly active: boolean
    readonly value:
      | {
          readonly type: "oauth"
          readonly methodID: string
          readonly refresh: string
          readonly access: string
          readonly expires: number
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "key"; readonly key: string; readonly metadata?: { readonly [x: string]: JsonValue } }
  }>
}["data"]

export type CredentialsCreateInput = {
  readonly id?: {
    readonly id?: string
    readonly integrationID: string
    readonly label?: string
    readonly value:
      | {
          readonly type: "oauth"
          readonly methodID: string
          readonly refresh: string
          readonly access: string
          readonly expires: number
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "key"; readonly key: string; readonly metadata?: { readonly [x: string]: JsonValue } }
    readonly activate?: boolean
  }["id"]
  readonly integrationID: {
    readonly id?: string
    readonly integrationID: string
    readonly label?: string
    readonly value:
      | {
          readonly type: "oauth"
          readonly methodID: string
          readonly refresh: string
          readonly access: string
          readonly expires: number
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "key"; readonly key: string; readonly metadata?: { readonly [x: string]: JsonValue } }
    readonly activate?: boolean
  }["integrationID"]
  readonly label?: {
    readonly id?: string
    readonly integrationID: string
    readonly label?: string
    readonly value:
      | {
          readonly type: "oauth"
          readonly methodID: string
          readonly refresh: string
          readonly access: string
          readonly expires: number
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "key"; readonly key: string; readonly metadata?: { readonly [x: string]: JsonValue } }
    readonly activate?: boolean
  }["label"]
  readonly value: {
    readonly id?: string
    readonly integrationID: string
    readonly label?: string
    readonly value:
      | {
          readonly type: "oauth"
          readonly methodID: string
          readonly refresh: string
          readonly access: string
          readonly expires: number
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "key"; readonly key: string; readonly metadata?: { readonly [x: string]: JsonValue } }
    readonly activate?: boolean
  }["value"]
  readonly activate?: {
    readonly id?: string
    readonly integrationID: string
    readonly label?: string
    readonly value:
      | {
          readonly type: "oauth"
          readonly methodID: string
          readonly refresh: string
          readonly access: string
          readonly expires: number
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "key"; readonly key: string; readonly metadata?: { readonly [x: string]: JsonValue } }
    readonly activate?: boolean
  }["activate"]
}

export type CredentialsCreateOutput = {
  readonly data: {
    readonly id: string
    readonly integrationID: string
    readonly label: string
    readonly active: boolean
    readonly value:
      | {
          readonly type: "oauth"
          readonly methodID: string
          readonly refresh: string
          readonly access: string
          readonly expires: number
          readonly metadata?: { readonly [x: string]: JsonValue }
        }
      | { readonly type: "key"; readonly key: string; readonly metadata?: { readonly [x: string]: JsonValue } }
  }
}["data"]

export type CredentialsActivateInput = { readonly credentialID: { readonly credentialID: string }["credentialID"] }

export type CredentialsActivateOutput = void

export type CredentialsUpdateInput = {
  readonly credentialID: { readonly credentialID: string }["credentialID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly label: { readonly label: string }["label"]
}

export type CredentialsUpdateOutput = void

export type CredentialsRemoveInput = {
  readonly credentialID: { readonly credentialID: string }["credentialID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type CredentialsRemoveOutput = void

export type PermissionsListRequestsInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type PermissionsListRequestsOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly sessionID: string
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
  }>
}

export type PermissionsListSavedInput = {
  readonly projectID?: { readonly projectID?: string | undefined }["projectID"]
}

export type PermissionsListSavedOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly projectID: string
    readonly action: string
    readonly resource: string
  }>
}["data"]

export type PermissionsRemoveSavedInput = { readonly id: { readonly id: string }["id"] }

export type PermissionsRemoveSavedOutput = void

export type PermissionsUpdateInput = {
  readonly id: { readonly id: string }["id"]
  readonly action?: {
    readonly action?: string | null | undefined
    readonly resource?: string | null | undefined
  }["action"]
  readonly resource?: {
    readonly action?: string | null | undefined
    readonly resource?: string | null | undefined
  }["resource"]
}

export type PermissionsUpdateOutput = {
  readonly data: { readonly id: string; readonly projectID: string; readonly action: string; readonly resource: string }
}["data"]

export type PermissionsCreateInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly id?: {
    readonly id?: string | null
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
    readonly agent?: string | null
  }["id"]
  readonly action: {
    readonly id?: string | null
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
    readonly agent?: string | null
  }["action"]
  readonly resources: {
    readonly id?: string | null
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
    readonly agent?: string | null
  }["resources"]
  readonly save?: {
    readonly id?: string | null
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
    readonly agent?: string | null
  }["save"]
  readonly metadata?: {
    readonly id?: string | null
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
    readonly agent?: string | null
  }["metadata"]
  readonly source?: {
    readonly id?: string | null
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
    readonly agent?: string | null
  }["source"]
  readonly agent?: {
    readonly id?: string | null
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
    readonly agent?: string | null
  }["agent"]
}

export type PermissionsCreateOutput = {
  readonly data: { readonly id: string; readonly effect: "allow" | "deny" | "ask" }
}["data"]

export type PermissionsListInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type PermissionsListOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly sessionID: string
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
  }>
}["data"]

export type PermissionsGetInput = {
  readonly sessionID: { readonly sessionID: string; readonly requestID: string }["sessionID"]
  readonly requestID: { readonly sessionID: string; readonly requestID: string }["requestID"]
}

export type PermissionsGetOutput = {
  readonly data: {
    readonly id: string
    readonly sessionID: string
    readonly action: string
    readonly resources: ReadonlyArray<string>
    readonly save?: ReadonlyArray<string>
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly source?: { readonly type: "tool"; readonly messageID: string; readonly callID: string }
  }
}["data"]

export type PermissionsReplyInput = {
  readonly sessionID: { readonly sessionID: string; readonly requestID: string }["sessionID"]
  readonly requestID: { readonly sessionID: string; readonly requestID: string }["requestID"]
  readonly reply: { readonly reply: "once" | "always" | "reject"; readonly message?: string | undefined }["reply"]
  readonly message?: { readonly reply: "once" | "always" | "reject"; readonly message?: string | undefined }["message"]
}

export type PermissionsReplyOutput = void

export type FilesListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly path?: string | undefined
  }["location"]
  readonly path?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly path?: string | undefined
  }["path"]
}

export type FilesListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{ readonly path: string; readonly type: "file" | "directory" }>
}

export type FilesFindInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly query: string
    readonly type?: "file" | "directory" | undefined
    readonly limit?: number | undefined
  }["location"]
  readonly query: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly query: string
    readonly type?: "file" | "directory" | undefined
    readonly limit?: number | undefined
  }["query"]
  readonly type?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly query: string
    readonly type?: "file" | "directory" | undefined
    readonly limit?: number | undefined
  }["type"]
  readonly limit?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly query: string
    readonly type?: "file" | "directory" | undefined
    readonly limit?: number | undefined
  }["limit"]
}

export type FilesFindOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{ readonly path: string; readonly type: "file" | "directory" }>
}

export type FilesWriteInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly path: { readonly path: string; readonly content: string }["path"]
  readonly content: { readonly path: string; readonly content: string }["content"]
}

export type FilesWriteOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: { readonly path: string }
}

export type FilesWatchInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly path: { readonly path: string }["path"]
}

export type FilesWatchOutput = void

export type FilesUnwatchInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly path: { readonly path: string }["path"]
}

export type FilesUnwatchOutput = void

export type CommandsListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type CommandsListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly name: string
    readonly template: string
    readonly description?: string
    readonly agent?: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly subtask?: boolean
  }>
}

export type SkillsListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type SkillsListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly name: string
    readonly description?: string
    readonly slash?: boolean
    readonly location: string
    readonly content: string
  }>
}

export type EventsSubscribeOutput = CoderRupeeEventEncoded

export type PtysListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type PtysListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
  }>
}

export type PtysCreateInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly command?: {
    readonly command?: string
    readonly args?: ReadonlyArray<string>
    readonly cwd?: string
    readonly title?: string
    readonly env?: { readonly [x: string]: string }
  }["command"]
  readonly args?: {
    readonly command?: string
    readonly args?: ReadonlyArray<string>
    readonly cwd?: string
    readonly title?: string
    readonly env?: { readonly [x: string]: string }
  }["args"]
  readonly cwd?: {
    readonly command?: string
    readonly args?: ReadonlyArray<string>
    readonly cwd?: string
    readonly title?: string
    readonly env?: { readonly [x: string]: string }
  }["cwd"]
  readonly title?: {
    readonly command?: string
    readonly args?: ReadonlyArray<string>
    readonly cwd?: string
    readonly title?: string
    readonly env?: { readonly [x: string]: string }
  }["title"]
  readonly env?: {
    readonly command?: string
    readonly args?: ReadonlyArray<string>
    readonly cwd?: string
    readonly title?: string
    readonly env?: { readonly [x: string]: string }
  }["env"]
}

export type PtysCreateOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
  }
}

export type PtysGetInput = {
  readonly ptyID: { readonly ptyID: string }["ptyID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type PtysGetOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
  }
}

export type PtysUpdateInput = {
  readonly ptyID: { readonly ptyID: string }["ptyID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly title?: {
    readonly title?: string
    readonly size?: { readonly rows: number; readonly cols: number }
  }["title"]
  readonly size?: { readonly title?: string; readonly size?: { readonly rows: number; readonly cols: number } }["size"]
}

export type PtysUpdateOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
  }
}

export type PtysRemoveInput = {
  readonly ptyID: { readonly ptyID: string }["ptyID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type PtysRemoveOutput = void

export type QuestionsListRequestsInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type QuestionsListRequestsOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly sessionID: string
    readonly questions: ReadonlyArray<{
      readonly question: string
      readonly header: string
      readonly options: ReadonlyArray<{ readonly label: string; readonly description: string }>
      readonly multiple?: boolean
      readonly custom?: boolean
    }>
    readonly tool?: { readonly messageID: string; readonly callID: string }
  }>
}

export type QuestionsListInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type QuestionsListOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly sessionID: string
    readonly questions: ReadonlyArray<{
      readonly question: string
      readonly header: string
      readonly options: ReadonlyArray<{ readonly label: string; readonly description: string }>
      readonly multiple?: boolean
      readonly custom?: boolean
    }>
    readonly tool?: { readonly messageID: string; readonly callID: string }
  }>
}["data"]

export type QuestionsReplyInput = {
  readonly sessionID: { readonly sessionID: string; readonly requestID: string }["sessionID"]
  readonly requestID: { readonly sessionID: string; readonly requestID: string }["requestID"]
  readonly answers: { readonly answers: ReadonlyArray<ReadonlyArray<string>> }["answers"]
}

export type QuestionsReplyOutput = void

export type QuestionsRejectInput = {
  readonly sessionID: { readonly sessionID: string; readonly requestID: string }["sessionID"]
  readonly requestID: { readonly sessionID: string; readonly requestID: string }["requestID"]
}

export type QuestionsRejectOutput = void

export type ServerFormListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ServerFormListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly sessionID: string
    readonly title: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly fields: readonly [
      (
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      ),
      ...Array<
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "string"
            readonly format?: "email" | "uri" | "date" | "date-time"
            readonly minLength?: number
            readonly maxLength?: number
            readonly pattern?: string
            readonly placeholder?: string
            readonly default?: string
            readonly options?: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly custom?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "number"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "integer"
            readonly minimum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly maximum?: number | "Infinity" | "-Infinity" | "NaN"
            readonly default?: number | "Infinity" | "-Infinity" | "NaN"
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "boolean"
            readonly default?: boolean
          }
        | {
            readonly key: string
            readonly title?: string
            readonly description?: string
            readonly required?: boolean
            readonly hidden?: boolean
            readonly when?: ReadonlyArray<{
              readonly key: string
              readonly op: "eq" | "neq"
              readonly value: string | number | "Infinity" | "-Infinity" | "NaN" | boolean
            }>
            readonly type: "multiselect"
            readonly options: ReadonlyArray<{
              readonly value: string
              readonly label: string
              readonly description?: string
            }>
            readonly minItems?: number
            readonly maxItems?: number
            readonly custom?: boolean
            readonly default?: ReadonlyArray<string>
          }
        | {
            readonly key: string
            readonly type: "external"
            readonly url: string
            readonly title?: string
            readonly description?: string
          }
      >,
    ]
  }>
}

export type ReferencesListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ReferencesListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly name: string
    readonly path: string
    readonly description?: string
    readonly hidden?: boolean
    readonly source:
      | { readonly type: "local"; readonly path: string; readonly description?: string; readonly hidden?: boolean }
      | {
          readonly type: "git"
          readonly repository: string
          readonly branch?: string
          readonly description?: string
          readonly hidden?: boolean
        }
  }>
}

export type ProjectCopiesCreateInput = {
  readonly projectID: { readonly projectID: string }["projectID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly strategy: { readonly strategy: string; readonly directory: string; readonly name?: string }["strategy"]
  readonly directory: { readonly strategy: string; readonly directory: string; readonly name?: string }["directory"]
  readonly name?: { readonly strategy: string; readonly directory: string; readonly name?: string }["name"]
}

export type ProjectCopiesCreateOutput = { readonly directory: string }

export type ProjectCopiesRemoveInput = {
  readonly projectID: { readonly projectID: string }["projectID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly directory: { readonly directory: string; readonly force: boolean }["directory"]
  readonly force: { readonly directory: string; readonly force: boolean }["force"]
}

export type ProjectCopiesRemoveOutput = void

export type ProjectCopiesRefreshInput = {
  readonly projectID: { readonly projectID: string }["projectID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ProjectCopiesRefreshOutput = void

export type StatsStatsInput = {
  readonly from?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["from"]
  readonly to?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["to"]
  readonly project?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["project"]
  readonly timezone?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["timezone"]
  readonly tools?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["tools"]
}

export type StatsStatsOutput = {
  readonly data: {
    readonly range: { readonly from: number; readonly to: number }
    readonly sessions: number
    readonly subagents: number
    readonly prompts: number
    readonly steps: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly cost: number
    readonly tools:
      | { readonly mode: "none" }
      | {
          readonly mode: "summary"
          readonly totals: {
            readonly calls: number
            readonly succeeded: number
            readonly failed: number
            readonly unfinished: number
          }
        }
      | {
          readonly mode: "detail"
          readonly totals: {
            readonly calls: number
            readonly succeeded: number
            readonly failed: number
            readonly unfinished: number
          }
          readonly usage: ReadonlyArray<{
            readonly name: string
            readonly calls: number
            readonly succeeded: number
            readonly failed: number
            readonly unfinished: number
            readonly durationP50?: number | null
          }>
        }
    readonly outcomes: { readonly completed: number; readonly failed: number }
    readonly activeDays: number
    readonly streak: number
    readonly activity: ReadonlyArray<{ readonly date: string; readonly steps: number }>
    readonly models: ReadonlyArray<{
      readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly steps: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly cost: number
    }>
  }
}["data"]

export type ServerUsageLimitsInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ServerUsageLimitsOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly workspace: { readonly id: string; readonly name?: string; readonly usageURL: string }
    readonly go?: {
      readonly rolling: { readonly percent: number; readonly limited: boolean; readonly resetsAt: number }
      readonly weekly: { readonly percent: number; readonly limited: boolean; readonly resetsAt: number }
      readonly monthly: { readonly percent: number; readonly limited: boolean; readonly resetsAt: number }
    }
    readonly budgets: ReadonlyArray<{
      readonly id: string
      readonly limit: number
      readonly spent: number
      readonly scope: "each" | "combined"
      readonly per: "set" | "model"
      readonly coverage: "all" | "models"
      readonly models: ReadonlyArray<{
        readonly providerID: string
        readonly modelID: string
        readonly name: string
        readonly spent?: number
      }>
      readonly vendors: ReadonlyArray<string>
      readonly inputPriceAtLeast?: number
      readonly picked: boolean
      readonly shared: boolean
      readonly resetsAt: number
    }>
  } | null
}

export type ServerVoiceModelsOutput = {
  readonly data: {
    readonly models: ReadonlyArray<{
      readonly model: string
      readonly name: string
      readonly engine: string
      readonly provider: string
      readonly transports: ReadonlyArray<"webrtc" | "websocket">
      readonly available: boolean
    }>
    readonly default?: string | undefined
  }
}["data"]

export type ServerVoiceSessionInput = {
  readonly model: {
    readonly model: string
    readonly session?: { readonly [x: string]: unknown } | undefined
    readonly transport:
      | { readonly type: "webrtc"; readonly sdp: string; readonly dcid?: number | undefined }
      | { readonly type: "websocket" }
  }["model"]
  readonly session?: {
    readonly model: string
    readonly session?: { readonly [x: string]: unknown } | undefined
    readonly transport:
      | { readonly type: "webrtc"; readonly sdp: string; readonly dcid?: number | undefined }
      | { readonly type: "websocket" }
  }["session"]
  readonly transport: {
    readonly model: string
    readonly session?: { readonly [x: string]: unknown } | undefined
    readonly transport:
      | { readonly type: "webrtc"; readonly sdp: string; readonly dcid?: number | undefined }
      | { readonly type: "websocket" }
  }["transport"]
}

export type ServerVoiceSessionOutput = {
  readonly data: {
    readonly transport:
      | { readonly type: "webrtc"; readonly sdp: string }
      | { readonly type: "websocket"; readonly url: string; readonly token: string; readonly expiresAt: number }
  }
}["data"]

export type JobsListInput = {
  readonly sessionID?: {
    readonly sessionID?: string | undefined
    readonly kind?: ("shell" | "subagent" | "image" | "video" | "codemode") | undefined
    readonly status?: ("running" | "completed" | "error" | "cancelled") | undefined
    readonly descendants?: boolean | undefined
  }["sessionID"]
  readonly kind?: {
    readonly sessionID?: string | undefined
    readonly kind?: ("shell" | "subagent" | "image" | "video" | "codemode") | undefined
    readonly status?: ("running" | "completed" | "error" | "cancelled") | undefined
    readonly descendants?: boolean | undefined
  }["kind"]
  readonly status?: {
    readonly sessionID?: string | undefined
    readonly kind?: ("shell" | "subagent" | "image" | "video" | "codemode") | undefined
    readonly status?: ("running" | "completed" | "error" | "cancelled") | undefined
    readonly descendants?: boolean | undefined
  }["status"]
  readonly descendants?: {
    readonly sessionID?: string | undefined
    readonly kind?: ("shell" | "subagent" | "image" | "video" | "codemode") | undefined
    readonly status?: ("running" | "completed" | "error" | "cancelled") | undefined
    readonly descendants?: boolean | undefined
  }["descendants"]
}

export type JobsListOutput = {
  readonly data: ReadonlyArray<
    | {
        readonly kind: "shell"
        readonly id: string
        readonly sessionID: string
        readonly status: "running" | "completed" | "error" | "cancelled"
        readonly title?: string
        readonly time: { readonly started: number; readonly completed?: number }
        readonly shellID: string
        readonly command: string
      }
    | {
        readonly kind: "subagent"
        readonly id: string
        readonly sessionID: string
        readonly status: "running" | "completed" | "error" | "cancelled"
        readonly title?: string
        readonly time: { readonly started: number; readonly completed?: number }
        readonly childSessionID: string
        readonly agent: string
        readonly description: string
      }
    | {
        readonly kind: "image"
        readonly id: string
        readonly sessionID: string
        readonly status: "running" | "completed" | "error" | "cancelled"
        readonly title?: string
        readonly time: { readonly started: number; readonly completed?: number }
        readonly path: string
        readonly model: string
      }
    | {
        readonly kind: "video"
        readonly id: string
        readonly sessionID: string
        readonly status: "running" | "completed" | "error" | "cancelled"
        readonly title?: string
        readonly time: { readonly started: number; readonly completed?: number }
        readonly path: string
      }
    | {
        readonly kind: "codemode"
        readonly id: string
        readonly sessionID: string
        readonly status: "running" | "completed" | "error" | "cancelled"
        readonly title?: string
        readonly time: { readonly started: number; readonly completed?: number }
      }
  >
}["data"]

export type JobsCancelInput = { readonly id: { readonly id: string }["id"] }

export type JobsCancelOutput = void

export type ServerPersistentPtySessionListInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type ServerPersistentPtySessionListOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
    readonly sessionID: string
    readonly userTitle: string | null
    readonly foregroundProcess: string | null
    readonly size: { readonly cols: number; readonly rows: number }
    readonly output: { readonly head: number; readonly tail: number }
  }>
}["data"]

export type ServerPersistentPtySessionCreateInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly command?: {
    readonly command?: string | undefined
    readonly args?: ReadonlyArray<string> | undefined
    readonly cwd?: string | undefined
    readonly title?: string | undefined
    readonly env?: { readonly [x: string]: string } | undefined
    readonly size?: { readonly cols: number; readonly rows: number } | undefined
  }["command"]
  readonly args?: {
    readonly command?: string | undefined
    readonly args?: ReadonlyArray<string> | undefined
    readonly cwd?: string | undefined
    readonly title?: string | undefined
    readonly env?: { readonly [x: string]: string } | undefined
    readonly size?: { readonly cols: number; readonly rows: number } | undefined
  }["args"]
  readonly cwd?: {
    readonly command?: string | undefined
    readonly args?: ReadonlyArray<string> | undefined
    readonly cwd?: string | undefined
    readonly title?: string | undefined
    readonly env?: { readonly [x: string]: string } | undefined
    readonly size?: { readonly cols: number; readonly rows: number } | undefined
  }["cwd"]
  readonly title?: {
    readonly command?: string | undefined
    readonly args?: ReadonlyArray<string> | undefined
    readonly cwd?: string | undefined
    readonly title?: string | undefined
    readonly env?: { readonly [x: string]: string } | undefined
    readonly size?: { readonly cols: number; readonly rows: number } | undefined
  }["title"]
  readonly env?: {
    readonly command?: string | undefined
    readonly args?: ReadonlyArray<string> | undefined
    readonly cwd?: string | undefined
    readonly title?: string | undefined
    readonly env?: { readonly [x: string]: string } | undefined
    readonly size?: { readonly cols: number; readonly rows: number } | undefined
  }["env"]
  readonly size?: {
    readonly command?: string | undefined
    readonly args?: ReadonlyArray<string> | undefined
    readonly cwd?: string | undefined
    readonly title?: string | undefined
    readonly env?: { readonly [x: string]: string } | undefined
    readonly size?: { readonly cols: number; readonly rows: number } | undefined
  }["size"]
}

export type ServerPersistentPtySessionCreateOutput = {
  readonly data: {
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
    readonly sessionID: string
    readonly userTitle: string | null
    readonly foregroundProcess: string | null
    readonly size: { readonly cols: number; readonly rows: number }
    readonly output: { readonly head: number; readonly tail: number }
  }
}["data"]

export type ServerPersistentPtySessionReadInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly lines?: { readonly lines?: number | undefined }["lines"]
}

export type ServerPersistentPtySessionReadOutput = {
  readonly data: {
    readonly ptyID: string
    readonly title: string
    readonly cwd: string
    readonly foregroundProcess: string | null
    readonly screen: {
      readonly text: string
      readonly cols: number
      readonly rows: number
      readonly cursor: { readonly x: number; readonly y: number }
    }
  } | null
}["data"]

export type ServerPersistentPtyGetInput = { readonly ptyID: { readonly ptyID: string }["ptyID"] }

export type ServerPersistentPtyGetOutput = {
  readonly data: {
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
    readonly sessionID: string
    readonly userTitle: string | null
    readonly foregroundProcess: string | null
    readonly size: { readonly cols: number; readonly rows: number }
    readonly output: { readonly head: number; readonly tail: number }
  }
}["data"]

export type ServerPersistentPtyUpdateInput = {
  readonly ptyID: { readonly ptyID: string }["ptyID"]
  readonly attachmentID?: {
    readonly attachmentID?: string
    readonly size?: { readonly cols: number; readonly rows: number }
    readonly title?: string | null
  }["attachmentID"]
  readonly size?: {
    readonly attachmentID?: string
    readonly size?: { readonly cols: number; readonly rows: number }
    readonly title?: string | null
  }["size"]
  readonly title?: {
    readonly attachmentID?: string
    readonly size?: { readonly cols: number; readonly rows: number }
    readonly title?: string | null
  }["title"]
}

export type ServerPersistentPtyUpdateOutput = {
  readonly data: {
    readonly id: string
    readonly title: string
    readonly command: string
    readonly args: ReadonlyArray<string>
    readonly cwd: string
    readonly status: "running" | "exited"
    readonly pid: number
    readonly exitCode?: number
    readonly sessionID: string
    readonly userTitle: string | null
    readonly foregroundProcess: string | null
    readonly size: { readonly cols: number; readonly rows: number }
    readonly output: { readonly head: number; readonly tail: number }
  }
}["data"]

export type ServerPersistentPtyRemoveInput = { readonly ptyID: { readonly ptyID: string }["ptyID"] }

export type ServerPersistentPtyRemoveOutput = void

export type ServerPersistentPtySnapshotInput = { readonly ptyID: { readonly ptyID: string }["ptyID"] }

export type ServerPersistentPtySnapshotOutput = {
  readonly data: {
    readonly info: {
      readonly id: string
      readonly title: string
      readonly command: string
      readonly args: ReadonlyArray<string>
      readonly cwd: string
      readonly status: "running" | "exited"
      readonly pid: number
      readonly exitCode?: number
      readonly sessionID: string
      readonly userTitle: string | null
      readonly foregroundProcess: string | null
      readonly size: { readonly cols: number; readonly rows: number }
      readonly output: { readonly head: number; readonly tail: number }
    }
    readonly text: string
    readonly checkpoint: string
    readonly cursor: { readonly x: number; readonly y: number }
  }
}["data"]

export type ServerPersistentPtyConnectTokenInput = {
  readonly ptyID: { readonly ptyID: string }["ptyID"]
  readonly "x-opencode-ticket"?: { readonly "x-opencode-ticket"?: string | undefined }["x-opencode-ticket"]
}

export type ServerPersistentPtyConnectTokenOutput = {
  readonly data: { readonly ticket: string; readonly expires_in: number }
}["data"]

export type ServerPersistentPtyConnectInput = { readonly ptyID: { readonly ptyID: string }["ptyID"] }

export type ServerPersistentPtyConnectOutput = boolean

export type ServerPersistentPtyShutdownOutput = void

export type ServerPersistentPtyHandoffOutput = {
  readonly handoff: {
    readonly directory: string
    readonly instanceID: string
    readonly ticket: string
    readonly expiresAt: number
  } | null
}

export type PluginListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly builtin?: boolean | undefined
  }["location"]
  readonly builtin?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly builtin?: boolean | undefined
  }["builtin"]
}

export type PluginListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id?: string
    readonly source:
      | { readonly type: "builtin" }
      | {
          readonly type: "package"
          readonly target: string
          readonly version?: string
          readonly outdated?: true
          readonly updating?: true
        }
      | { readonly type: "local"; readonly path: string }
      | { readonly type: "sdk" }
    readonly features: { readonly server?: true; readonly tui?: true; readonly rpc?: true; readonly gui?: true }
    readonly state:
      | { readonly status: "active" }
      | { readonly status: "failed"; readonly error: string; readonly ref?: string }
  }>
}

export type PluginGuiInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly id: string
    readonly include?: "files" | undefined
    readonly revision?: string | undefined
  }["location"]
  readonly id: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly id: string
    readonly include?: "files" | undefined
    readonly revision?: string | undefined
  }["id"]
  readonly include?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly id: string
    readonly include?: "files" | undefined
    readonly revision?: string | undefined
  }["include"]
  readonly revision?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly id: string
    readonly include?: "files" | undefined
    readonly revision?: string | undefined
  }["revision"]
}

export type PluginGuiOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly directory: string
    readonly manifest: string
    readonly revision: string
    readonly options: { readonly [x: string]: JsonValue }
    readonly files?: ReadonlyArray<{ readonly path: string; readonly content: string }> | null
    readonly filesError?: string | null
    readonly code?: string | null
  }
}

export type PluginCheckInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly target?: { readonly target?: string | undefined }["target"]
}

export type PluginCheckOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id?: string
    readonly source:
      | { readonly type: "builtin" }
      | {
          readonly type: "package"
          readonly target: string
          readonly version?: string
          readonly outdated?: true
          readonly updating?: true
        }
      | { readonly type: "local"; readonly path: string }
      | { readonly type: "sdk" }
    readonly features: { readonly server?: true; readonly tui?: true; readonly rpc?: true; readonly gui?: true }
    readonly state:
      | { readonly status: "active" }
      | { readonly status: "failed"; readonly error: string; readonly ref?: string }
  }>
}

export type PluginUpdateInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly targets: { readonly targets: ReadonlyArray<string> }["targets"]
}

export type PluginUpdateOutput = void

export type WebsearchProvidersInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type WebsearchProvidersOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{ readonly id: string; readonly name: string }>
}

export type WebsearchQueryInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly query: { readonly query: string; readonly providerID?: string }["query"]
  readonly providerID?: { readonly query: string; readonly providerID?: string }["providerID"]
}

export type WebsearchQueryOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly providerID: string
    readonly results: ReadonlyArray<{
      readonly url: string
      readonly title?: string
      readonly content?: string
      readonly time: { readonly published?: number }
    }>
  }
}

export type AutomationListInput = { readonly sessionID?: { readonly sessionID?: string | undefined }["sessionID"] }

export type AutomationListOutput = ReadonlyArray<{
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}>

export type AutomationCreateInput = {
  readonly sessionID?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["sessionID"]
  readonly directory?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["directory"]
  readonly state?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["state"]
  readonly name?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["name"]
  readonly trigger: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["trigger"]
  readonly action: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["action"]
  readonly timeout?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["timeout"]
  readonly expires?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["expires"]
  readonly ends?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["ends"]
}

export type AutomationCreateOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationGetInput = { readonly automationID: { readonly automationID: string }["automationID"] }

export type AutomationGetOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationUpdateInput = {
  readonly automationID: { readonly automationID: string }["automationID"]
  readonly name?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["name"]
  readonly trigger?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["trigger"]
  readonly action?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["action"]
  readonly timeout?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["timeout"]
  readonly expires?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["expires"]
}

export type AutomationUpdateOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationRemoveInput = { readonly automationID: { readonly automationID: string }["automationID"] }

export type AutomationRemoveOutput = void

export type AutomationPauseInput = { readonly automationID: { readonly automationID: string }["automationID"] }

export type AutomationPauseOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationResumeInput = { readonly automationID: { readonly automationID: string }["automationID"] }

export type AutomationResumeOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationRunInput = { readonly automationID: { readonly automationID: string }["automationID"] }

export type AutomationRunOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationExperimentalListInput = {
  readonly sessionID?: { readonly sessionID?: string | undefined }["sessionID"]
}

export type AutomationExperimentalListOutput = ReadonlyArray<{
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}>

export type AutomationExperimentalCreateInput = {
  readonly sessionID?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["sessionID"]
  readonly directory?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["directory"]
  readonly state?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["state"]
  readonly name?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["name"]
  readonly trigger: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["trigger"]
  readonly action: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["action"]
  readonly timeout?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["timeout"]
  readonly expires?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["expires"]
  readonly ends?: {
    readonly sessionID?: string
    readonly directory?: string
    readonly state: JsonValue
    readonly name?: string
    readonly trigger:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
    readonly ends?: { readonly after?: string; readonly at?: string; readonly times?: number }
  }["ends"]
}

export type AutomationExperimentalCreateOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationExperimentalGetInput = {
  readonly automationID: { readonly automationID: string }["automationID"]
}

export type AutomationExperimentalGetOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationExperimentalUpdateInput = {
  readonly automationID: { readonly automationID: string }["automationID"]
  readonly name?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["name"]
  readonly trigger?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["trigger"]
  readonly action?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["action"]
  readonly timeout?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["timeout"]
  readonly expires?: {
    readonly name?: string
    readonly trigger?:
      | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
      | { readonly type: "every"; readonly every: string; readonly tz?: string }
      | { readonly type: "at"; readonly at: string; readonly tz?: string }
      | {
          readonly type: "event"
          readonly server: string
          readonly event: string
          readonly args?: { readonly [x: string]: JsonValue }
        }
    readonly action?:
      | {
          readonly type: "prompt"
          readonly prompt: string
          readonly agent?: string
          readonly session?: string
          readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
        }
      | { readonly type: "code"; readonly code: string; readonly timeout?: number }
      | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
    readonly timeout?: number
    readonly expires?: number
  }["expires"]
}

export type AutomationExperimentalUpdateOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationExperimentalRemoveInput = {
  readonly automationID: { readonly automationID: string }["automationID"]
}

export type AutomationExperimentalRemoveOutput = void

export type AutomationExperimentalPauseInput = {
  readonly automationID: { readonly automationID: string }["automationID"]
}

export type AutomationExperimentalPauseOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationExperimentalResumeInput = {
  readonly automationID: { readonly automationID: string }["automationID"]
}

export type AutomationExperimentalResumeOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type AutomationExperimentalRunInput = {
  readonly automationID: { readonly automationID: string }["automationID"]
}

export type AutomationExperimentalRunOutput = {
  readonly id: string
  readonly projectID?: string
  readonly directory?: string
  readonly sessionID?: string
  readonly name?: string
  readonly trigger:
    | { readonly type: "cron"; readonly cron: string; readonly tz?: string }
    | { readonly type: "every"; readonly every: string; readonly tz?: string }
    | { readonly type: "at"; readonly at: string; readonly tz?: string }
    | {
        readonly type: "event"
        readonly server: string
        readonly event: string
        readonly args?: { readonly [x: string]: JsonValue }
      }
  readonly tz: string
  readonly action:
    | {
        readonly type: "prompt"
        readonly prompt: string
        readonly agent?: string
        readonly session?: string
        readonly to?: { readonly session: string } | { readonly subagent: string; readonly model?: string }
      }
    | { readonly type: "code"; readonly code: string; readonly timeout?: number }
    | { readonly type: "shell"; readonly command: string; readonly timeout?: number }
  readonly status: "active" | "paused" | "done"
  readonly nextDueAt?: number
  readonly expires?: number
  readonly timeout?: number
  readonly runCount: number
  readonly running: boolean
  readonly lastOutcome?: "fired" | "late" | "skipped" | "disabled" | "failed" | "expired"
  readonly lastFiredAt?: number
  readonly lastRunAt?: number
  readonly lastOutput?: string
  readonly state: JsonValue
  readonly audit?: ReadonlyArray<{
    readonly at: number
    readonly outcome: string
    readonly action: string
    readonly detail?: string
  }>
  readonly time: { readonly created: number; readonly updated: number }
}

export type PushGetOutput = {
  readonly devices: ReadonlyArray<{
    readonly id: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly name?: string
    readonly time: { readonly created: number; readonly updated: number }
  }>
  readonly sessions: ReadonlyArray<{
    readonly sessionID: string
    readonly level: "all" | "attention" | "none"
    readonly until?: number
  }>
  readonly settings: { readonly paused: boolean; readonly until?: number }
}

export type PushDeviceRegisterInput = {
  readonly id?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["id"]
  readonly platform: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["platform"]
  readonly token?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["token"]
  readonly endpoint?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["endpoint"]
  readonly callbackURL?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["callbackURL"]
  readonly expiresAt?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["expiresAt"]
  readonly publicKey?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["publicKey"]
  readonly settings?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["settings"]
  readonly name?: {
    readonly id?: string
    readonly platform: "android" | "ios" | "web" | "desktop"
    readonly token?: string
    readonly endpoint?: string
    readonly callbackURL?: string
    readonly expiresAt?: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey?: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
    readonly name?: string
  }["name"]
}

export type PushDeviceRegisterOutput = {
  readonly id: string
  readonly platform: "android" | "ios" | "web" | "desktop"
  readonly token?: string
  readonly endpoint?: string
  readonly name?: string
  readonly time: { readonly created: number; readonly updated: number }
}

export type PushDeviceRegisterUpstreamInput = {
  readonly deviceID: { readonly deviceID: string }["deviceID"]
  readonly callbackURL: {
    readonly callbackURL: string
    readonly expiresAt: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey: string
    readonly platform: "android" | "ios"
    readonly name: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["callbackURL"]
  readonly expiresAt: {
    readonly callbackURL: string
    readonly expiresAt: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey: string
    readonly platform: "android" | "ios"
    readonly name: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["expiresAt"]
  readonly publicKey: {
    readonly callbackURL: string
    readonly expiresAt: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey: string
    readonly platform: "android" | "ios"
    readonly name: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["publicKey"]
  readonly platform: {
    readonly callbackURL: string
    readonly expiresAt: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey: string
    readonly platform: "android" | "ios"
    readonly name: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["platform"]
  readonly name: {
    readonly callbackURL: string
    readonly expiresAt: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey: string
    readonly platform: "android" | "ios"
    readonly name: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["name"]
  readonly settings?: {
    readonly callbackURL: string
    readonly expiresAt: number | "Infinity" | "-Infinity" | "NaN"
    readonly publicKey: string
    readonly platform: "android" | "ios"
    readonly name: string
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["settings"]
}

export type PushDeviceRegisterUpstreamOutput = { readonly data: { readonly publicKey: string } }["data"]

export type PushDeviceUpdateInput = {
  readonly deviceID: { readonly deviceID: string }["deviceID"]
  readonly token?: {
    readonly token?: string
    readonly endpoint?: string
    readonly name?: string
    readonly platform?: "android" | "ios" | "web" | "desktop"
    readonly paused?: boolean
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["token"]
  readonly endpoint?: {
    readonly token?: string
    readonly endpoint?: string
    readonly name?: string
    readonly platform?: "android" | "ios" | "web" | "desktop"
    readonly paused?: boolean
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["endpoint"]
  readonly name?: {
    readonly token?: string
    readonly endpoint?: string
    readonly name?: string
    readonly platform?: "android" | "ios" | "web" | "desktop"
    readonly paused?: boolean
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["name"]
  readonly platform?: {
    readonly token?: string
    readonly endpoint?: string
    readonly name?: string
    readonly platform?: "android" | "ios" | "web" | "desktop"
    readonly paused?: boolean
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["platform"]
  readonly paused?: {
    readonly token?: string
    readonly endpoint?: string
    readonly name?: string
    readonly platform?: "android" | "ios" | "web" | "desktop"
    readonly paused?: boolean
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["paused"]
  readonly settings?: {
    readonly token?: string
    readonly endpoint?: string
    readonly name?: string
    readonly platform?: "android" | "ios" | "web" | "desktop"
    readonly paused?: boolean
    readonly settings?: { readonly default: "all" | "attention" | "none" }
  }["settings"]
}

export type PushDeviceUpdateOutput = {
  readonly id: string
  readonly platform: "android" | "ios" | "web" | "desktop"
  readonly token?: string
  readonly endpoint?: string
  readonly name?: string
  readonly time: { readonly created: number; readonly updated: number }
}

export type PushDeviceRemoveInput = { readonly deviceID: { readonly deviceID: string }["deviceID"] }

export type PushDeviceRemoveOutput = void

export type PushDeviceSessionSetInput = {
  readonly deviceID: { readonly deviceID: string; readonly sessionID: string }["deviceID"]
  readonly sessionID: { readonly deviceID: string; readonly sessionID: string }["sessionID"]
  readonly level: { readonly level: "all" | "attention" | "none"; readonly until?: number | undefined }["level"]
  readonly until?: { readonly level: "all" | "attention" | "none"; readonly until?: number | undefined }["until"]
}

export type PushDeviceSessionSetOutput = {
  readonly level: "all" | "attention" | "none"
  readonly until?: number | "Infinity" | "-Infinity" | "NaN"
}

export type PushDeviceSessionRemoveInput = {
  readonly deviceID: { readonly deviceID: string; readonly sessionID: string }["deviceID"]
  readonly sessionID: { readonly deviceID: string; readonly sessionID: string }["sessionID"]
}

export type PushDeviceSessionRemoveOutput = void

export type PushSessionSetInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly level: { readonly level: "all" | "attention" | "none"; readonly until?: number | undefined }["level"]
  readonly until?: { readonly level: "all" | "attention" | "none"; readonly until?: number | undefined }["until"]
}

export type PushSessionSetOutput = {
  readonly level: "all" | "attention" | "none"
  readonly until?: number | "Infinity" | "-Infinity" | "NaN"
}

export type PushSessionRemoveInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type PushSessionRemoveOutput = void

export type PushSettingsSetInput = {
  readonly paused: { readonly paused: boolean; readonly until?: number }["paused"]
  readonly until?: { readonly paused: boolean; readonly until?: number }["until"]
}

export type PushSettingsSetOutput = { readonly paused: boolean; readonly until?: number }

export type GenerateTranscriptionInput = {
  readonly audio: {
    readonly audio: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly model?: string | null
    readonly language?: string | null
    readonly prompt?: string | null
  }["audio"]
  readonly model?: {
    readonly audio: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly model?: string | null
    readonly language?: string | null
    readonly prompt?: string | null
  }["model"]
  readonly language?: {
    readonly audio: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly model?: string | null
    readonly language?: string | null
    readonly prompt?: string | null
  }["language"]
  readonly prompt?: {
    readonly audio: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly model?: string | null
    readonly language?: string | null
    readonly prompt?: string | null
  }["prompt"]
}

export type GenerateTranscriptionOutput = { readonly text: string; readonly language?: string | undefined }

export type GenerateSpeechInput = {
  readonly text: {
    readonly text: string
    readonly model?: string | undefined
    readonly voice?: string | undefined
    readonly format?: string | undefined
    readonly speed?: number | undefined
  }["text"]
  readonly model?: {
    readonly text: string
    readonly model?: string | undefined
    readonly voice?: string | undefined
    readonly format?: string | undefined
    readonly speed?: number | undefined
  }["model"]
  readonly voice?: {
    readonly text: string
    readonly model?: string | undefined
    readonly voice?: string | undefined
    readonly format?: string | undefined
    readonly speed?: number | undefined
  }["voice"]
  readonly format?: {
    readonly text: string
    readonly model?: string | undefined
    readonly voice?: string | undefined
    readonly format?: string | undefined
    readonly speed?: number | undefined
  }["format"]
  readonly speed?: {
    readonly text: string
    readonly model?: string | undefined
    readonly voice?: string | undefined
    readonly format?: string | undefined
    readonly speed?: number | undefined
  }["speed"]
}

export type GenerateSpeechOutput = {
  readonly audio: { readonly data: string; readonly mime: string; readonly name?: string }
}

export type GenerateImageInput = {
  readonly model: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly images?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly n?: number
    readonly aspect?: `${number}${":"}${number}`
    readonly resolution?: "1K" | "2K" | "4K" | string
  }["model"]
  readonly prompt: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly images?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly n?: number
    readonly aspect?: `${number}${":"}${number}`
    readonly resolution?: "1K" | "2K" | "4K" | string
  }["prompt"]
  readonly images?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly images?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly n?: number
    readonly aspect?: `${number}${":"}${number}`
    readonly resolution?: "1K" | "2K" | "4K" | string
  }["images"]
  readonly n?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly images?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly n?: number
    readonly aspect?: `${number}${":"}${number}`
    readonly resolution?: "1K" | "2K" | "4K" | string
  }["n"]
  readonly aspect?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly images?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly n?: number
    readonly aspect?: `${number}${":"}${number}`
    readonly resolution?: "1K" | "2K" | "4K" | string
  }["aspect"]
  readonly resolution?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly images?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly n?: number
    readonly aspect?: `${number}${":"}${number}`
    readonly resolution?: "1K" | "2K" | "4K" | string
  }["resolution"]
}

export type GenerateImageOutput = {
  readonly images: ReadonlyArray<{
    readonly type: "image"
    readonly data: string
    readonly mime: string
    readonly name?: string
  }>
  readonly cost?: number
  readonly tokens?: { readonly input?: number; readonly output?: number }
  readonly native?: { readonly [x: string]: JsonValue }
  readonly warnings?: ReadonlyArray<string>
}

export type GenerateTextLegacyInput = {
  readonly prompt: {
    readonly prompt: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null | null
  }["prompt"]
  readonly model?: {
    readonly prompt: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null | null
  }["model"]
}

export type GenerateTextLegacyOutput = { readonly data: { readonly text: string } }["data"]

export type GenerateTextInput = {
  readonly prompt: {
    readonly prompt: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null | null
  }["prompt"]
  readonly model?: {
    readonly prompt: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string } | null | null
  }["model"]
}

export type GenerateTextOutput = { readonly data: { readonly text: string } }["data"]

export type GenerateDecisionsInput = {
  readonly model: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly input: ReadonlyArray<
      | { readonly type: "text"; readonly text: string }
      | { readonly type: "json"; readonly value: JsonValue }
      | { readonly type: "file"; readonly data: string; readonly mime: string; readonly name?: string }
    >
    readonly questions: ReadonlyArray<
      | {
          readonly type: "predicate"
          readonly name: string
          readonly instructions: string
          readonly criteria?: { readonly true?: string; readonly false?: string }
        }
      | {
          readonly type: "choice"
          readonly name: string
          readonly instructions: string
          readonly choices: ReadonlyArray<{ readonly value: string | boolean; readonly description?: string }>
        }
      | {
          readonly type: "score"
          readonly name: string
          readonly instructions: string
          readonly levels: ReadonlyArray<{ readonly label: string; readonly description?: string }>
        }
    >
  }["model"]
  readonly input: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly input: ReadonlyArray<
      | { readonly type: "text"; readonly text: string }
      | { readonly type: "json"; readonly value: JsonValue }
      | { readonly type: "file"; readonly data: string; readonly mime: string; readonly name?: string }
    >
    readonly questions: ReadonlyArray<
      | {
          readonly type: "predicate"
          readonly name: string
          readonly instructions: string
          readonly criteria?: { readonly true?: string; readonly false?: string }
        }
      | {
          readonly type: "choice"
          readonly name: string
          readonly instructions: string
          readonly choices: ReadonlyArray<{ readonly value: string | boolean; readonly description?: string }>
        }
      | {
          readonly type: "score"
          readonly name: string
          readonly instructions: string
          readonly levels: ReadonlyArray<{ readonly label: string; readonly description?: string }>
        }
    >
  }["input"]
  readonly questions: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly input: ReadonlyArray<
      | { readonly type: "text"; readonly text: string }
      | { readonly type: "json"; readonly value: JsonValue }
      | { readonly type: "file"; readonly data: string; readonly mime: string; readonly name?: string }
    >
    readonly questions: ReadonlyArray<
      | {
          readonly type: "predicate"
          readonly name: string
          readonly instructions: string
          readonly criteria?: { readonly true?: string; readonly false?: string }
        }
      | {
          readonly type: "choice"
          readonly name: string
          readonly instructions: string
          readonly choices: ReadonlyArray<{ readonly value: string | boolean; readonly description?: string }>
        }
      | {
          readonly type: "score"
          readonly name: string
          readonly instructions: string
          readonly levels: ReadonlyArray<{ readonly label: string; readonly description?: string }>
        }
    >
  }["questions"]
}

export type GenerateDecisionsOutput = {
  readonly data: {
    readonly answers: ReadonlyArray<
      | { readonly type: "predicate"; readonly name: string; readonly probability: number }
      | {
          readonly type: "choice"
          readonly name: string
          readonly choice: string | boolean
          readonly probabilities: ReadonlyArray<{ readonly value: string | boolean; readonly probability: number }>
          readonly confidence: number
        }
      | {
          readonly type: "score"
          readonly name: string
          readonly score: number
          readonly probabilities: ReadonlyArray<{
            readonly value: number
            readonly label: string
            readonly probability: number
          }>
          readonly confidence: number
        }
      | { readonly type: "error"; readonly name: string; readonly reason: string; readonly message?: string }
    >
    readonly cost?: number
    readonly tokens?: { readonly input?: number; readonly output?: number }
    readonly native?: { readonly [x: string]: JsonValue }
  }
}["data"]

export type GenerateCreateInput = {
  readonly model: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["model"]
  readonly prompt: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["prompt"]
  readonly start?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["start"]
  readonly end?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["end"]
  readonly references?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["references"]
  readonly duration?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["duration"]
  readonly aspect?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["aspect"]
  readonly resolution?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["resolution"]
  readonly sound?: {
    readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly prompt: string
    readonly start?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly end?: { readonly data: string; readonly mime: string; readonly name?: string }
    readonly references?: ReadonlyArray<{ readonly data: string; readonly mime: string; readonly name?: string }>
    readonly duration?: number
    readonly aspect?: `${number}${":"}${number}` | "auto"
    readonly resolution?: "480p" | "720p" | "1080p" | "4k" | string
    readonly sound?: boolean
  }["sound"]
}

export type GenerateCreateOutput = { readonly data: { readonly id: string; readonly status: "running" } }["data"]

export type GenerateGetInput = { readonly id: { readonly id: string }["id"] }

export type GenerateGetOutput = {
  readonly data:
    | { readonly id: string; readonly status: "running" }
    | {
        readonly id: string
        readonly status: "completed"
        readonly blobs: ReadonlyArray<{ readonly id: string; readonly mime: string; readonly bytes: number }>
      }
    | {
        readonly id: string
        readonly status: "error"
        readonly error: string
        readonly reason: "failed" | "cancelled" | "expired" | "unknown"
      }
}["data"]

export type ConfigGetInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ConfigGetOutput = ReadonlyArray<
  | { readonly type: "document"; readonly path?: string | undefined; readonly info: unknown }
  | { readonly type: "directory"; readonly directory: string; readonly info: unknown }
>

export type ConfigShellsOutput = ReadonlyArray<{
  readonly path: string
  readonly name: string
  readonly acceptable: boolean
}>

export type ConfigUpdateInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly $schema?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["$schema"]
  readonly shell?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["shell"]
  readonly model?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["model"]
  readonly small_model?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["small_model"]
  readonly default_agent?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["default_agent"]
  readonly subagent_models?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["subagent_models"]
  readonly stack?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["stack"]
  readonly autoupdate?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["autoupdate"]
  readonly share?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["share"]
  readonly autoshare?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["autoshare"]
  readonly channel?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["channel"]
  readonly enterprise?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["enterprise"]
  readonly username?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["username"]
  readonly timezone?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["timezone"]
  readonly automations?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["automations"]
  readonly permissions?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["permissions"]
  readonly permission?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["permission"]
  readonly policies?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["policies"]
  readonly agents?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["agents"]
  readonly agent?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["agent"]
  readonly mode?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["mode"]
  readonly snapshots?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["snapshots"]
  readonly snapshot?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["snapshot"]
  readonly watcher?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["watcher"]
  readonly formatter?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["formatter"]
  readonly lsp?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["lsp"]
  readonly attachments?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["attachments"]
  readonly attachment?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["attachment"]
  readonly tool_output?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["tool_output"]
  readonly mcp?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["mcp"]
  readonly compaction?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["compaction"]
  readonly session?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["session"]
  readonly skills?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["skills"]
  readonly commands?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["commands"]
  readonly command?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["command"]
  readonly instructions?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["instructions"]
  readonly references?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["references"]
  readonly reference?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["reference"]
  readonly plugins?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["plugins"]
  readonly plugin?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["plugin"]
  readonly experimental?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["experimental"]
  readonly providers?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["providers"]
  readonly provider?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["provider"]
  readonly disabled_providers?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["disabled_providers"]
  readonly enabled_providers?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["enabled_providers"]
  readonly localModels?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["localModels"]
  readonly freeModel?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["freeModel"]
  readonly router?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["router"]
  readonly update?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["update"]
}

export type ConfigUpdateOutput = void

export type ExperimentalSessionLogInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly after?: { readonly after?: number | undefined; readonly follow?: boolean | undefined }["after"]
  readonly follow?: { readonly after?: number | undefined; readonly follow?: boolean | undefined }["follow"]
}

export type ExperimentalSessionLogOutput =
  | (
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.agent.switched"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly agent: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.model.switched"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.moved"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly location: { readonly directory: string; readonly workspaceID?: string }
            readonly subdirectory?: string
            readonly projectID?: string
            readonly subpath?: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.renamed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly title: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.metadata.updated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly metadata: { readonly [x: string]: JsonValue }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.permissions"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly permissions: ReadonlyArray<{
              readonly action: string
              readonly resource: string
              readonly effect: "allow" | "deny" | "ask"
            }>
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.viewed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly idle: number }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.archived"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.unarchived"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.forked"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly parentID: string
            readonly boundary:
              | { readonly type: "before"; readonly messageID: string }
              | { readonly type: "through"; readonly messageID: string }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.inbox.enqueued"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly inboxID: string
            readonly item:
              | {
                  readonly type: "user"
                  readonly payload: {
                    readonly text: string
                    readonly files?: ReadonlyArray<{
                      readonly uri: string
                      readonly mime: string
                      readonly name?: string
                      readonly description?: string
                      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly agents?: ReadonlyArray<{
                      readonly name: string
                      readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly skills?: ReadonlyArray<{
                      readonly id: string
                      readonly name: string
                      readonly text?: string
                      readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
                    }>
                    readonly metadata?: { readonly [x: string]: unknown }
                  }
                  readonly delivery: "steer" | "queue"
                }
              | {
                  readonly type: "synthetic"
                  readonly payload: {
                    readonly text: string
                    readonly description?: string
                    readonly metadata?: { readonly [x: string]: unknown }
                  }
                  readonly delivery: "steer" | "queue"
                }
              | { readonly type: "compaction"; readonly payload: {}; readonly delivery: "steer" | "queue" }
              | {
                  readonly type: "move"
                  readonly payload: {
                    readonly location: { readonly directory: string; readonly workspaceID?: string }
                    readonly projectID: string
                    readonly subpath?: string
                  }
                  readonly delivery: "steer" | "queue"
                }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.inbox.cancelled"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.inbox.delivery.changed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly inboxID: string
            readonly delivery: "steer" | "queue"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.inbox.delivered"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly inboxID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.prompted"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly prompt: {
              readonly text: string
              readonly files?: ReadonlyArray<{
                readonly uri: string
                readonly mime: string
                readonly name?: string
                readonly description?: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly agents?: ReadonlyArray<{
                readonly name: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly skills?: ReadonlyArray<{
                readonly id: string
                readonly name: string
                readonly text?: string
                readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
              }>
            }
            readonly metadata?: { readonly [x: string]: unknown }
            readonly delivery: "steer" | "queue"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.prompt.admitted"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly prompt: {
              readonly text: string
              readonly files?: ReadonlyArray<{
                readonly uri: string
                readonly mime: string
                readonly name?: string
                readonly description?: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly agents?: ReadonlyArray<{
                readonly name: string
                readonly source?: { readonly start: number; readonly end: number; readonly text: string }
              }>
              readonly skills?: ReadonlyArray<{
                readonly id: string
                readonly name: string
                readonly text?: string
                readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
              }>
            }
            readonly metadata?: { readonly [x: string]: unknown }
            readonly delivery: "steer" | "queue"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.context.updated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.synthetic"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly text: string
            readonly description?: string
            readonly metadata?: { readonly [x: string]: unknown }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.shell.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly callID: string
            readonly command: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.shell.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly callID: string
            readonly output: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly agent: string
            readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
            readonly snapshot?: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.step.first-token"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.streamed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly assistantMessageID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly finish: string
            readonly cost: number
            readonly tokens: {
              readonly input: number
              readonly output: number
              readonly reasoning: number
              readonly cache: { readonly read: number; readonly write: number }
            }
            readonly snapshot?: string
            readonly files?: ReadonlyArray<string>
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.step.failed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly error: { readonly type: "unknown"; readonly message: string }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.text.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly textID: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.text.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly textID: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.input.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly name: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.input.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.called"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly tool: string
            readonly input: { readonly [x: string]: unknown }
            readonly provider: {
              readonly executed: boolean
              readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.progress"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly structured: { readonly [x: string]: unknown }
            readonly content: ReadonlyArray<
              | { readonly type: "text"; readonly text: string }
              | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
            >
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.success"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly structured: { readonly [x: string]: unknown }
            readonly content: ReadonlyArray<
              | { readonly type: "text"; readonly text: string }
              | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
            >
            readonly outputPaths?: ReadonlyArray<string>
            readonly result?: unknown
            readonly provider: {
              readonly executed: boolean
              readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.tool.failed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly callID: string
            readonly error: { readonly type: "unknown"; readonly message: string }
            readonly result?: unknown
            readonly provider: {
              readonly executed: boolean
              readonly metadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.reasoning.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly reasoningID: string
            readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.reasoning.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly reasoningID: string
            readonly text: string
            readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: unknown } }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.retried"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly attempt: number
            readonly error: {
              readonly message: string
              readonly statusCode?: number
              readonly isRetryable: boolean
              readonly responseHeaders?: { readonly [x: string]: string }
              readonly responseBody?: string
              readonly metadata?: { readonly [x: string]: string }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.compaction.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly reason: "auto" | "manual"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.compaction.ended"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly messageID: string
            readonly reason: "auto" | "manual"
            readonly text: string
            readonly recent: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.revert.staged"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly revert: {
              readonly messageID: string
              readonly partID?: string
              readonly snapshot?: string
              readonly diff?: string
              readonly files?: ReadonlyArray<{
                readonly path: string
                readonly status: "added" | "modified" | "deleted"
                readonly additions: number
                readonly deletions: number
                readonly patch: string
              }>
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.revert.cleared"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.next.revert.committed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string; readonly messageID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.started"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.succeeded"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: { readonly timestamp: number; readonly sessionID: string }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.failed"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly error: {
              readonly type: string
              readonly message: string
              readonly status?: number
              readonly response?: { readonly body: string }
              readonly retryAfterMs?: number
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.execution.interrupted"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly reason: "user" | "shutdown" | "superseded" | "inactivity"
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.usage.recorded"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly timestamp: number
            readonly sessionID: string
            readonly source: "title" | "compaction" | "generate"
            readonly cost: number
            readonly tokens: {
              readonly input: number
              readonly output: number
              readonly reasoning: number
              readonly cache: { readonly read: number; readonly write: number }
            }
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.tool.durable"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly id: string
            readonly data: unknown
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.instructions.updated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly delta: { readonly [x: string]: string | "removed" }
            readonly text?: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.skill.activated"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly id: string
            readonly name: string
            readonly text: string
          }
        }
      | {
          readonly id: string
          readonly created: number
          readonly metadata?: { readonly [x: string]: unknown }
          readonly type: "session.retry.scheduled"
          readonly durable?: { readonly aggregateID: string; readonly seq: number; readonly version: number }
          readonly location?: { readonly directory: string; readonly workspaceID?: string }
          readonly data: {
            readonly sessionID: string
            readonly assistantMessageID: string
            readonly attempt: number
            readonly at: number
            readonly error: {
              readonly type: string
              readonly message: string
              readonly status?: number
              readonly response?: { readonly body: string }
              readonly retryAfterMs?: number
            }
          }
        }
    )
  | { readonly type: "log.synced"; readonly aggregateID: string; readonly seq?: number }

export type ExperimentalSessionAssetsInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly type?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["type"]
  readonly hash?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["hash"]
  readonly order?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["order"]
  readonly counts?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["counts"]
  readonly source?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["source"]
  readonly messageID?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["messageID"]
  readonly distinct?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["distinct"]
  readonly limit?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["limit"]
  readonly cursor?: {
    readonly type?: string | ReadonlyArray<string> | undefined
    readonly hash?: string | undefined
    readonly order?: ("asc" | "desc") | undefined
    readonly counts?: boolean | undefined
    readonly source?: ("user" | "tool" | "generated" | "reply" | "written") | undefined
    readonly messageID?: string | undefined
    readonly distinct?: boolean | undefined
    readonly limit?: number | undefined
    readonly cursor?: string | undefined
  }["cursor"]
}

export type ExperimentalSessionAssetsOutput = {
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly sessionID: string
    readonly messageID: string
    readonly callID?: string
    readonly source: "user" | "tool" | "generated" | "reply" | "written"
    readonly type: "image" | "video" | "audio" | "document"
    readonly mime: string
    readonly name?: string
    readonly key: string
    readonly blobID?: string
    readonly path?: string
    readonly environmentID?: string
    readonly bytes?: number | "Infinity" | "-Infinity" | "NaN"
    readonly size?: { readonly width: number; readonly height: number }
    readonly durationMs?: number | "Infinity" | "-Infinity" | "NaN"
    readonly text?: string
    readonly time: { readonly created: number; readonly updated: number }
    readonly hash?: string
    readonly uri?: string
  }>
  readonly cursor: { readonly next: string | null }
  readonly counts?: {
    readonly image: number | "Infinity" | "-Infinity" | "NaN"
    readonly video: number | "Infinity" | "-Infinity" | "NaN"
    readonly audio: number | "Infinity" | "-Infinity" | "NaN"
    readonly document: number | "Infinity" | "-Infinity" | "NaN"
  } | null
}

export type ExperimentalFileWriteInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly path: string
  }["location"]
  readonly path: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly path: string
  }["path"]
  readonly content: { readonly content: string }["content"]
}

export type ExperimentalFileWriteOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: { readonly path: string }
}

export type ExperimentalWellknownInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly url: { readonly url: string }["url"]
}

export type ExperimentalWellknownOutput = void

export type ExperimentalMigrationStatusOutput =
  | { readonly status: "required" | "completed" }
  | {
      readonly status: "running"
      readonly progress: {
        readonly label: string
        readonly numerator?: number | undefined
        readonly denominator?: number | undefined
      }
    }
  | { readonly status: "error"; readonly error: string }

export type ExperimentalConfigUpdateInput = {
  readonly $schema?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["$schema"]
  readonly shell?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["shell"]
  readonly model?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["model"]
  readonly small_model?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["small_model"]
  readonly default_agent?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["default_agent"]
  readonly subagent_models?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["subagent_models"]
  readonly stack?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["stack"]
  readonly autoupdate?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["autoupdate"]
  readonly share?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["share"]
  readonly autoshare?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["autoshare"]
  readonly channel?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["channel"]
  readonly enterprise?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["enterprise"]
  readonly username?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["username"]
  readonly timezone?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["timezone"]
  readonly automations?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["automations"]
  readonly permissions?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["permissions"]
  readonly permission?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["permission"]
  readonly policies?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["policies"]
  readonly agents?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["agents"]
  readonly agent?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["agent"]
  readonly mode?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["mode"]
  readonly snapshots?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["snapshots"]
  readonly snapshot?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["snapshot"]
  readonly watcher?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["watcher"]
  readonly formatter?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["formatter"]
  readonly lsp?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["lsp"]
  readonly attachments?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["attachments"]
  readonly attachment?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["attachment"]
  readonly tool_output?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["tool_output"]
  readonly mcp?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["mcp"]
  readonly compaction?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["compaction"]
  readonly session?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["session"]
  readonly skills?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["skills"]
  readonly commands?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["commands"]
  readonly command?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["command"]
  readonly instructions?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["instructions"]
  readonly references?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["references"]
  readonly reference?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["reference"]
  readonly plugins?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["plugins"]
  readonly plugin?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["plugin"]
  readonly experimental?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["experimental"]
  readonly providers?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["providers"]
  readonly provider?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["provider"]
  readonly disabled_providers?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["disabled_providers"]
  readonly enabled_providers?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["enabled_providers"]
  readonly localModels?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["localModels"]
  readonly freeModel?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["freeModel"]
  readonly router?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["router"]
  readonly update?: {
    readonly $schema?: string | undefined
    readonly shell?: string | undefined
    readonly model?: string | undefined
    readonly small_model?: string | undefined
    readonly default_agent?: string | undefined
    readonly subagent_models?: unknown | undefined
    readonly stack?: unknown | undefined
    readonly autoupdate?: unknown | undefined
    readonly share?: string | undefined
    readonly autoshare?: boolean | undefined
    readonly channel?: string | undefined
    readonly enterprise?: unknown | undefined
    readonly username?: string | undefined
    readonly timezone?: string | undefined
    readonly automations?: boolean | undefined
    readonly permissions?: unknown | undefined
    readonly permission?: unknown | undefined
    readonly policies?: unknown | undefined
    readonly agents?: unknown | undefined
    readonly agent?: unknown | undefined
    readonly mode?: unknown | undefined
    readonly snapshots?: boolean | undefined
    readonly snapshot?: boolean | undefined
    readonly watcher?: unknown | undefined
    readonly formatter?: unknown | undefined
    readonly lsp?: unknown | undefined
    readonly attachments?: unknown | undefined
    readonly attachment?: unknown | undefined
    readonly tool_output?: unknown | undefined
    readonly mcp?: unknown | undefined
    readonly compaction?: unknown | undefined
    readonly session?: unknown | undefined
    readonly skills?: unknown | undefined
    readonly commands?: unknown | undefined
    readonly command?: unknown | undefined
    readonly instructions?: unknown | undefined
    readonly references?: unknown | undefined
    readonly reference?: unknown | undefined
    readonly plugins?: unknown | undefined
    readonly plugin?: unknown | undefined
    readonly experimental?: unknown | undefined
    readonly providers?: unknown | undefined
    readonly provider?: unknown | undefined
    readonly disabled_providers?: ReadonlyArray<string> | undefined
    readonly enabled_providers?: ReadonlyArray<string> | undefined
    readonly localModels?: unknown | undefined
    readonly freeModel?: unknown | undefined
    readonly router?: unknown | undefined
    readonly update?: unknown | undefined
  }["update"]
}

export type ExperimentalConfigUpdateOutput = void

export type ExperimentalFlagGetInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ExperimentalFlagGetOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: { readonly [x: string]: boolean }
}

export type ExperimentalSessionInstructionsListInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
}

export type ExperimentalSessionInstructionsListOutput = {
  readonly data: ReadonlyArray<{ readonly key: string; readonly value: JsonValue }>
}["data"]

export type ExperimentalSessionInstructionsSetInput = {
  readonly sessionID: { readonly sessionID: string; readonly key: string }["sessionID"]
  readonly key: { readonly sessionID: string; readonly key: string }["key"]
  readonly value: { readonly value: JsonValue }["value"]
}

export type ExperimentalSessionInstructionsSetOutput = {
  readonly data: { readonly key: string; readonly value: JsonValue }
}["data"]

export type ExperimentalSessionInstructionsRemoveInput = {
  readonly sessionID: { readonly sessionID: string; readonly key: string }["sessionID"]
  readonly key: { readonly sessionID: string; readonly key: string }["key"]
}

export type ExperimentalSessionInstructionsRemoveOutput = void

export type ExperimentalSessionContextUsageInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly topItems?: { readonly topItems?: number | undefined; readonly includeText?: boolean | undefined }["topItems"]
  readonly includeText?: {
    readonly topItems?: number | undefined
    readonly includeText?: boolean | undefined
  }["includeText"]
}

export type ExperimentalSessionContextUsageOutput = {
  readonly data: {
    readonly sessionID: string
    readonly throughSeq: number
    readonly compacted: boolean
    readonly compactionCount: number
    readonly estimatedTotal: number
    readonly window: {
      readonly measured: number
      readonly limit: number
      readonly compactionTrigger?: number
      readonly reserve?: number
      readonly lastOutput: number
      readonly lastReasoning: number
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    }
    readonly cache: {
      readonly last: { readonly input: number; readonly cacheRead: number; readonly cacheWrite: number }
      readonly session: { readonly input: number; readonly cacheRead: number; readonly cacheWrite: number }
      readonly misses: number
    }
    readonly media: {
      readonly count: number
      readonly bytes: number
      readonly dims?: ReadonlyArray<{ readonly width: number; readonly height: number; readonly mime: string }>
    }
    readonly prompt: {
      readonly source: "live" | "estimated"
      readonly system: ReadonlyArray<{
        readonly label: string
        readonly source: string
        readonly chars: number
        readonly tokens: number
        readonly text?: string
      }>
      readonly tools: ReadonlyArray<{
        readonly label: string
        readonly source: string
        readonly chars: number
        readonly tokens: number
        readonly text?: string
      }>
    }
    readonly buckets: ReadonlyArray<{
      readonly id:
        | "codemode"
        | "files"
        | "shell"
        | "agents"
        | "media"
        | "compaction"
        | "notices"
        | "skills"
        | "agents_global"
        | "agents_local"
        | "mcp"
        | "cm_catalog"
        | "baseline"
        | "reasoning"
        | "chat"
      readonly tokens: number
      readonly count: number
      readonly items: ReadonlyArray<{
        readonly id: string
        readonly label: string
        readonly tokens: number
        readonly chars: number
        readonly ref?: {
          readonly kind: "system" | "tools" | "instruction" | "message" | "part" | "compaction"
          readonly source?: string
          readonly messageID?: string
          readonly partID?: string
          readonly index?: number
          readonly name?: string
          readonly toolName?: string
        }
        readonly inTok?: number
        readonly outTok?: number
      }>
      readonly inTok?: number
      readonly outTok?: number
    }>
    readonly steps: ReadonlyArray<{
      readonly seq: number
      readonly messageID: string
      readonly prompt: number
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cacheRead: number
      readonly cacheWrite: number
      readonly delta: number
      readonly primary?:
        | "codemode"
        | "files"
        | "shell"
        | "agents"
        | "media"
        | "compaction"
        | "notices"
        | "skills"
        | "agents_global"
        | "agents_local"
        | "mcp"
        | "cm_catalog"
        | "baseline"
        | "reasoning"
        | "chat"
      readonly label: string
    }>
    readonly messages?: number
    readonly tokens: JsonValue
    readonly contextTokens?: number
    readonly cost?: number | "Infinity" | "-Infinity" | "NaN"
  }
}["data"]

export type ExperimentalSessionContextRawInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly includePrompt?: { readonly includePrompt?: boolean | undefined }["includePrompt"]
}

export type ExperimentalSessionContextRawOutput = {
  readonly data: {
    readonly sessionID: string
    readonly throughSeq: number
    readonly source: "live" | "estimated"
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly measuredPrompt: number
    readonly parts: ReadonlyArray<{
      readonly index: number
      readonly slot: "system" | "tools" | "messages"
      readonly wire: string
      readonly role: "system" | "tools" | "user" | "assistant" | "tool"
      readonly category:
        | "codemode"
        | "files"
        | "shell"
        | "agents"
        | "media"
        | "compaction"
        | "notices"
        | "skills"
        | "agents_global"
        | "agents_local"
        | "mcp"
        | "cm_catalog"
        | "baseline"
        | "reasoning"
        | "chat"
      readonly title: string
      readonly chars: number
      readonly tokens: number
      readonly offsetTokens: number
      readonly meta?: string
      readonly ref?: {
        readonly kind: "system" | "tools" | "instruction" | "message" | "part" | "compaction"
        readonly source?: string
        readonly messageID?: string
        readonly partID?: string
        readonly index?: number
        readonly name?: string
        readonly toolName?: string
      }
      readonly text?: string
    }>
    readonly messages?: ReadonlyArray<JsonValue>
  }
}["data"]

export type ExperimentalSessionSkillInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly id: { readonly id: string; readonly resume?: boolean | undefined }["id"]
  readonly resume?: { readonly id: string; readonly resume?: boolean | undefined }["resume"]
}

export type ExperimentalSessionSkillOutput = void

export type ExperimentalBlobListOutput = {
  readonly data: ReadonlyArray<{ readonly id: string; readonly mime: string; readonly bytes: number }>
}["data"]

export type ExperimentalBlobGetInput = { readonly blobID: { readonly blobID: string }["blobID"] }

export type ExperimentalBlobGetOutput = {
  readonly data: { readonly id: string; readonly mime: string; readonly bytes: number }
}["data"]

export type ExperimentalBlobCreateInput = {
  readonly mime: { readonly mime: string; readonly data: string; readonly name?: string | undefined }["mime"]
  readonly data: { readonly mime: string; readonly data: string; readonly name?: string | undefined }["data"]
  readonly name?: { readonly mime: string; readonly data: string; readonly name?: string | undefined }["name"]
}

export type ExperimentalBlobCreateOutput = {
  readonly data: { readonly id: string; readonly mime: string; readonly bytes: number }
}["data"]

export type ExperimentalBlobUpdateInput = {
  readonly blobID: { readonly blobID: string }["blobID"]
  readonly mime?: { readonly mime?: string | undefined; readonly name?: string | undefined }["mime"]
  readonly name?: { readonly mime?: string | undefined; readonly name?: string | undefined }["name"]
}

export type ExperimentalBlobUpdateOutput = {
  readonly data: { readonly id: string; readonly mime: string; readonly bytes: number }
}["data"]

export type ExperimentalBlobRemoveInput = { readonly blobID: { readonly blobID: string }["blobID"] }

export type ExperimentalBlobRemoveOutput = void

export type ExperimentalScratchOutput = { readonly directory: string }

export type ExperimentalStatsInput = {
  readonly from?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["from"]
  readonly to?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["to"]
  readonly project?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["project"]
  readonly timezone?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["timezone"]
  readonly tools?: {
    readonly from?: number | undefined
    readonly to?: number | undefined
    readonly project?: string | undefined
    readonly timezone?: string | undefined
    readonly tools?: "none" | "summary" | "detail" | undefined
  }["tools"]
}

export type ExperimentalStatsOutput = {
  readonly data: {
    readonly range: { readonly from: number; readonly to: number }
    readonly sessions: number
    readonly subagents: number
    readonly prompts: number
    readonly steps: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly cost: number
    readonly tools:
      | { readonly mode: "none" }
      | {
          readonly mode: "summary"
          readonly totals: {
            readonly calls: number
            readonly succeeded: number
            readonly failed: number
            readonly unfinished: number
          }
        }
      | {
          readonly mode: "detail"
          readonly totals: {
            readonly calls: number
            readonly succeeded: number
            readonly failed: number
            readonly unfinished: number
          }
          readonly usage: ReadonlyArray<{
            readonly name: string
            readonly calls: number
            readonly succeeded: number
            readonly failed: number
            readonly unfinished: number
            readonly durationP50?: number | null
          }>
        }
    readonly outcomes: { readonly completed: number; readonly failed: number }
    readonly activeDays: number
    readonly streak: number
    readonly activity: ReadonlyArray<{ readonly date: string; readonly steps: number }>
    readonly models: ReadonlyArray<{
      readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly steps: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly cost: number
    }>
  }
}["data"]

export type ExperimentalImportInput = {
  readonly info: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
  }["info"]
  readonly messages: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
  }["messages"]
  readonly location?: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
    readonly location?: { readonly directory: string; readonly workspaceID?: string } | null
  }["location"]
}

export type ExperimentalImportOutput = {
  readonly data: {
    readonly id: string
    readonly parentID?: string
    readonly projectID: string
    readonly agent?: string
    readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
    readonly cost: number
    readonly tokens: {
      readonly input: number
      readonly output: number
      readonly reasoning: number
      readonly cache: { readonly read: number; readonly write: number }
    }
    readonly time: {
      readonly created: number
      readonly updated: number
      readonly viewed?: number
      readonly archived?: number
    }
    readonly title: string
    readonly location: { readonly directory: string; readonly workspaceID?: string }
    readonly subpath?: string
    readonly metadata?: { readonly [x: string]: JsonValue }
    readonly permissions?: ReadonlyArray<{
      readonly action: string
      readonly resource: string
      readonly effect: "allow" | "deny" | "ask"
    }>
    readonly revert?: {
      readonly messageID: string
      readonly partID?: string
      readonly snapshot?: string
      readonly diff?: string
      readonly files?: ReadonlyArray<{
        readonly path: string
        readonly status: "added" | "modified" | "deleted"
        readonly additions: number
        readonly deletions: number
        readonly patch: string
      }>
    }
  }
}["data"]

export type ExperimentalExportInput = {
  readonly sessionID: { readonly sessionID: string }["sessionID"]
  readonly sanitize?: { readonly sanitize?: boolean | undefined }["sanitize"]
}

export type ExperimentalExportOutput = {
  readonly data: {
    readonly info: {
      readonly id: string
      readonly parentID?: string
      readonly projectID: string
      readonly agent?: string
      readonly model?: { readonly id: string; readonly providerID: string; readonly variant?: string }
      readonly cost: number
      readonly tokens: {
        readonly input: number
        readonly output: number
        readonly reasoning: number
        readonly cache: { readonly read: number; readonly write: number }
      }
      readonly time: {
        readonly created: number
        readonly updated: number
        readonly viewed?: number
        readonly archived?: number
      }
      readonly title: string
      readonly location: { readonly directory: string; readonly workspaceID?: string }
      readonly subpath?: string
      readonly metadata?: { readonly [x: string]: JsonValue }
      readonly permissions?: ReadonlyArray<{
        readonly action: string
        readonly resource: string
        readonly effect: "allow" | "deny" | "ask"
      }>
      readonly revert?: {
        readonly messageID: string
        readonly partID?: string
        readonly snapshot?: string
        readonly diff?: string
        readonly files?: ReadonlyArray<{
          readonly path: string
          readonly status: "added" | "modified" | "deleted"
          readonly additions: number
          readonly deletions: number
          readonly patch: string
        }>
      }
    }
    readonly messages: ReadonlyArray<
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "agent-switched"
          readonly agent: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "model-switched"
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly text: string
          readonly files?: ReadonlyArray<{
            readonly uri: string
            readonly mime: string
            readonly name?: string
            readonly description?: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly agents?: ReadonlyArray<{
            readonly name: string
            readonly source?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly skills?: ReadonlyArray<{
            readonly id: string
            readonly name: string
            readonly text?: string
            readonly mention?: { readonly start: number; readonly end: number; readonly text: string }
          }>
          readonly type: "user"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly sessionID: string
          readonly text: string
          readonly description?: string
          readonly type: "synthetic"
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
          readonly type: "system"
          readonly text: string
          readonly description?: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly completed?: number }
          readonly type: "shell"
          readonly callID: string
          readonly command: string
          readonly output: string
        }
      | {
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number; readonly streamed?: number; readonly completed?: number }
          readonly type: "assistant"
          readonly agent: string
          readonly model: { readonly id: string; readonly providerID: string; readonly variant?: string }
          readonly content: ReadonlyArray<
            | { readonly type: "text"; readonly id: string; readonly text: string }
            | {
                readonly type: "reasoning"
                readonly id: string
                readonly text: string
                readonly providerMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                readonly time?: { readonly created: number; readonly completed?: number }
              }
            | {
                readonly type: "tool"
                readonly id: string
                readonly name: string
                readonly provider?: {
                  readonly executed: boolean
                  readonly metadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                  readonly resultMetadata?: { readonly [x: string]: { readonly [x: string]: JsonValue } }
                }
                readonly state:
                  | { readonly status: "pending"; readonly input: string }
                  | {
                      readonly status: "running"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                    }
                  | {
                      readonly status: "completed"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly attachments?: ReadonlyArray<{
                        readonly uri: string
                        readonly mime: string
                        readonly name?: string
                        readonly description?: string
                        readonly source?: { readonly start: number; readonly end: number; readonly text: string }
                      }>
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly outputPaths?: ReadonlyArray<string>
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly result: JsonValue
                    }
                  | {
                      readonly status: "error"
                      readonly input: { readonly [x: string]: JsonValue }
                      readonly content: ReadonlyArray<
                        | { readonly type: "text"; readonly text: string }
                        | { readonly type: "file"; readonly uri: string; readonly mime: string; readonly name?: string }
                      >
                      readonly structured: { readonly [x: string]: JsonValue }
                      readonly error: { readonly type: "unknown"; readonly message: string }
                      readonly result: JsonValue
                    }
                readonly time: {
                  readonly created: number
                  readonly ran?: number
                  readonly completed?: number
                  readonly pruned?: number
                }
              }
          >
          readonly snapshot?: { readonly start?: string; readonly end?: string; readonly files?: ReadonlyArray<string> }
          readonly finish?: string
          readonly cost?: number
          readonly tokens?: {
            readonly input: number
            readonly output: number
            readonly reasoning: number
            readonly cache: { readonly read: number; readonly write: number }
          }
          readonly error?: { readonly type: "unknown"; readonly message: string }
        }
      | {
          readonly type: "compaction"
          readonly reason: "auto" | "manual"
          readonly summary: string
          readonly recent: string
          readonly id: string
          readonly metadata?: { readonly [x: string]: JsonValue }
          readonly time: { readonly created: number }
        }
    >
  }
}["data"]

export type ExperimentalWaitInput = { readonly sessionID: { readonly sessionID: string }["sessionID"] }

export type ExperimentalWaitOutput = void

export type ExperimentalListInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly sessionID?: string | undefined
    readonly provider?: string | undefined
  }["location"]
  readonly sessionID?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly sessionID?: string | undefined
    readonly provider?: string | undefined
  }["sessionID"]
  readonly provider?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
    readonly sessionID?: string | undefined
    readonly provider?: string | undefined
  }["provider"]
}

export type ExperimentalListOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly provider: string
    readonly sessionID?: string
    readonly title: string
    readonly entry: string
    readonly url: string
    readonly visibility?: "local" | "private" | "public"
    readonly time: { readonly created: number; readonly updated: number }
  }>
}

export type ExperimentalCreateInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly title: {
    readonly title: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly provider?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["title"]
  readonly files: {
    readonly title: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly provider?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["files"]
  readonly entry?: {
    readonly title: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly provider?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["entry"]
  readonly provider?: {
    readonly title: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly provider?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["provider"]
  readonly visibility?: {
    readonly title: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly provider?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["visibility"]
  readonly sessionID?: {
    readonly title: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly provider?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["sessionID"]
}

export type ExperimentalCreateOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly provider: string
    readonly sessionID?: string
    readonly title: string
    readonly entry: string
    readonly url: string
    readonly visibility?: "local" | "private" | "public"
    readonly time: { readonly created: number; readonly updated: number }
  }
}

export type ExperimentalProvidersInput = {
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ExperimentalProvidersOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: ReadonlyArray<{
    readonly id: string
    readonly name: string
    readonly capabilities: ReadonlyArray<
      "static" | "spa" | "server-code" | "sqlite" | "kv" | "blob" | "cron" | "durable-objects"
    >
    readonly audiences?: ReadonlyArray<"local" | "private" | "public">
    readonly defaultAudience?: "local" | "private" | "public"
    readonly default: boolean
  }>
}

export type ExperimentalGetInput = {
  readonly artifactID: { readonly artifactID: string }["artifactID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ExperimentalGetOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly info: {
      readonly id: string
      readonly provider: string
      readonly sessionID?: string
      readonly title: string
      readonly entry: string
      readonly url: string
      readonly visibility?: "local" | "private" | "public"
      readonly time: { readonly created: number; readonly updated: number }
    }
    readonly files: { readonly [x: string]: string }
    readonly omitted?: { readonly [x: string]: number | "Infinity" | "-Infinity" | "NaN" }
    readonly source?: "live" | "snapshot"
  }
}

export type ExperimentalUpdateInput = {
  readonly artifactID: { readonly artifactID: string }["artifactID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
  readonly title?: {
    readonly title?: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["title"]
  readonly files: {
    readonly title?: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["files"]
  readonly entry?: {
    readonly title?: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["entry"]
  readonly visibility?: {
    readonly title?: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["visibility"]
  readonly sessionID?: {
    readonly title?: string
    readonly files: { readonly [x: string]: string }
    readonly entry?: string
    readonly visibility?: "local" | "private" | "public"
    readonly sessionID?: string
  }["sessionID"]
}

export type ExperimentalUpdateOutput = {
  readonly location: {
    readonly directory: string
    readonly workspaceID?: string
    readonly project: { readonly id: string; readonly directory: string }
  }
  readonly data: {
    readonly id: string
    readonly provider: string
    readonly sessionID?: string
    readonly title: string
    readonly entry: string
    readonly url: string
    readonly visibility?: "local" | "private" | "public"
    readonly time: { readonly created: number; readonly updated: number }
  }
}

export type ExperimentalDeleteInput = {
  readonly artifactID: { readonly artifactID: string }["artifactID"]
  readonly location?: {
    readonly location?: { readonly directory?: string | undefined; readonly workspace?: string | undefined } | undefined
  }["location"]
}

export type ExperimentalDeleteOutput = void
