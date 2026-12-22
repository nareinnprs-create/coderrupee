import type {
  HealthGetOutput,
  HealthInfoOutput,
  HealthPairOutput,
  HealthConnectInput,
  HealthConnectOutput,
  DebugHeapDumpOutput,
  DebugLocationListOutput,
  DebugLocationDeleteInput,
  DebugLocationDeleteOutput,
  DebugLocationEvictInput,
  DebugLocationEvictOutput,
  DebugListOutput,
  LocationGetInput,
  LocationGetOutput,
  LocationReloadInput,
  LocationReloadOutput,
  AgentsListInput,
  AgentsListOutput,
  AgentsGetInput,
  AgentsGetOutput,
  SessionsListInput,
  SessionsListOutput,
  SessionsCreateInput,
  SessionsCreateOutput,
  SessionsActiveOutput,
  SessionsGetInput,
  SessionsGetOutput,
  SessionsInboxListInput,
  SessionsInboxListOutput,
  SessionsSwitchAgentInput,
  SessionsSwitchAgentOutput,
  SessionsSwitchModelInput,
  SessionsSwitchModelOutput,
  SessionsUpdateInput,
  SessionsUpdateOutput,
  SessionsMoveInput,
  SessionsMoveOutput,
  SessionsForkInput,
  SessionsForkOutput,
  SessionsDiffInput,
  SessionsDiffOutput,
  SessionsViewInput,
  SessionsViewOutput,
  SessionsGenerateInput,
  SessionsGenerateOutput,
  SessionsSyntheticInput,
  SessionsSyntheticOutput,
  SessionsInboxCancelInput,
  SessionsInboxCancelOutput,
  SessionsInboxUpdateInput,
  SessionsInboxUpdateOutput,
  SessionsFormListInput,
  SessionsFormListOutput,
  SessionsFormCreateInput,
  SessionsFormCreateOutput,
  SessionsFormGetInput,
  SessionsFormGetOutput,
  SessionsFormReplyInput,
  SessionsFormReplyOutput,
  SessionsFormCancelInput,
  SessionsFormCancelOutput,
  SessionsPromptInput,
  SessionsPromptOutput,
  SessionsShellInput,
  SessionsShellOutput,
  SessionsCommandInput,
  SessionsCommandOutput,
  SessionsCompactInput,
  SessionsCompactOutput,
  SessionsEnvironmentInput,
  SessionsEnvironmentOutput,
  SessionsWaitInput,
  SessionsWaitOutput,
  SessionsStageInput,
  SessionsStageOutput,
  SessionsDeleteInput,
  SessionsDeleteOutput,
  SessionsClearInput,
  SessionsClearOutput,
  SessionsCommitInput,
  SessionsCommitOutput,
  SessionsCheckpointListInput,
  SessionsCheckpointListOutput,
  SessionsCheckpointRestoreInput,
  SessionsCheckpointRestoreOutput,
  SessionsContextInput,
  SessionsContextOutput,
  SessionsHistoryInput,
  SessionsHistoryOutput,
  SessionsEventsInput,
  SessionsEventsOutput,
  SessionsLogInput,
  SessionsLogOutput,
  SessionsBackgroundInput,
  SessionsBackgroundOutput,
  SessionsInterruptInput,
  SessionsInterruptOutput,
  SessionsMessageInput,
  SessionsMessageOutput,
  SessionsRemoveInput,
  SessionsRemoveOutput,
  SessionsImportInput,
  SessionsImportOutput,
  SessionsExportInput,
  SessionsExportOutput,
  MessagesListInput,
  MessagesListOutput,
  ModelsListInput,
  ModelsListOutput,
  ModelsDefaultInput,
  ModelsDefaultOutput,
  ProvidersListInput,
  ProvidersListOutput,
  ProvidersGetInput,
  ProvidersGetOutput,
  IntegrationsListInput,
  IntegrationsListOutput,
  IntegrationsGetInput,
  IntegrationsGetOutput,
  IntegrationsConnectKeyInput,
  IntegrationsConnectKeyOutput,
  IntegrationsConnectOauthInput,
  IntegrationsConnectOauthOutput,
  IntegrationsAttemptStatusInput,
  IntegrationsAttemptStatusOutput,
  IntegrationsAttemptCompleteInput,
  IntegrationsAttemptCompleteOutput,
  IntegrationsAttemptCancelInput,
  IntegrationsAttemptCancelOutput,
  IntegrationsConnectCommandInput,
  IntegrationsConnectCommandOutput,
  IntegrationsCommandStatusInput,
  IntegrationsCommandStatusOutput,
  IntegrationsCommandCancelInput,
  IntegrationsCommandCancelOutput,
  CredentialsListOutput,
  CredentialsCreateInput,
  CredentialsCreateOutput,
  CredentialsActivateInput,
  CredentialsActivateOutput,
  CredentialsUpdateInput,
  CredentialsUpdateOutput,
  CredentialsRemoveInput,
  CredentialsRemoveOutput,
  PermissionsListRequestsInput,
  PermissionsListRequestsOutput,
  PermissionsListSavedInput,
  PermissionsListSavedOutput,
  PermissionsRemoveSavedInput,
  PermissionsRemoveSavedOutput,
  PermissionsUpdateInput,
  PermissionsUpdateOutput,
  PermissionsCreateInput,
  PermissionsCreateOutput,
  PermissionsListInput,
  PermissionsListOutput,
  PermissionsGetInput,
  PermissionsGetOutput,
  PermissionsReplyInput,
  PermissionsReplyOutput,
  FilesListInput,
  FilesListOutput,
  FilesFindInput,
  FilesFindOutput,
  FilesWriteInput,
  FilesWriteOutput,
  FilesWatchInput,
  FilesWatchOutput,
  FilesUnwatchInput,
  FilesUnwatchOutput,
  CommandsListInput,
  CommandsListOutput,
  SkillsListInput,
  SkillsListOutput,
  EventsSubscribeOutput,
  PtysListInput,
  PtysListOutput,
  PtysCreateInput,
  PtysCreateOutput,
  PtysGetInput,
  PtysGetOutput,
  PtysUpdateInput,
  PtysUpdateOutput,
  PtysRemoveInput,
  PtysRemoveOutput,
  QuestionsListRequestsInput,
  QuestionsListRequestsOutput,
  QuestionsListInput,
  QuestionsListOutput,
  QuestionsReplyInput,
  QuestionsReplyOutput,
  QuestionsRejectInput,
  QuestionsRejectOutput,
  ServerFormListInput,
  ServerFormListOutput,
  ReferencesListInput,
  ReferencesListOutput,
  ProjectCopiesCreateInput,
  ProjectCopiesCreateOutput,
  ProjectCopiesRemoveInput,
  ProjectCopiesRemoveOutput,
  ProjectCopiesRefreshInput,
  ProjectCopiesRefreshOutput,
  StatsStatsInput,
  StatsStatsOutput,
  ServerUsageLimitsInput,
  ServerUsageLimitsOutput,
  ServerVoiceModelsOutput,
  ServerVoiceSessionInput,
  ServerVoiceSessionOutput,
  JobsListInput,
  JobsListOutput,
  JobsCancelInput,
  JobsCancelOutput,
  ServerPersistentPtySessionListInput,
  ServerPersistentPtySessionListOutput,
  ServerPersistentPtySessionCreateInput,
  ServerPersistentPtySessionCreateOutput,
  ServerPersistentPtySessionReadInput,
  ServerPersistentPtySessionReadOutput,
  ServerPersistentPtyGetInput,
  ServerPersistentPtyGetOutput,
  ServerPersistentPtyUpdateInput,
  ServerPersistentPtyUpdateOutput,
  ServerPersistentPtyRemoveInput,
  ServerPersistentPtyRemoveOutput,
  ServerPersistentPtySnapshotInput,
  ServerPersistentPtySnapshotOutput,
  ServerPersistentPtyConnectTokenInput,
  ServerPersistentPtyConnectTokenOutput,
  ServerPersistentPtyConnectInput,
  ServerPersistentPtyConnectOutput,
  ServerPersistentPtyShutdownOutput,
  ServerPersistentPtyHandoffOutput,
  PluginListInput,
  PluginListOutput,
  PluginGuiInput,
  PluginGuiOutput,
  PluginCheckInput,
  PluginCheckOutput,
  PluginUpdateInput,
  PluginUpdateOutput,
  WebsearchProvidersInput,
  WebsearchProvidersOutput,
  WebsearchQueryInput,
  WebsearchQueryOutput,
  AutomationListInput,
  AutomationListOutput,
  AutomationCreateInput,
  AutomationCreateOutput,
  AutomationGetInput,
  AutomationGetOutput,
  AutomationUpdateInput,
  AutomationUpdateOutput,
  AutomationRemoveInput,
  AutomationRemoveOutput,
  AutomationPauseInput,
  AutomationPauseOutput,
  AutomationResumeInput,
  AutomationResumeOutput,
  AutomationRunInput,
  AutomationRunOutput,
  AutomationExperimentalListInput,
  AutomationExperimentalListOutput,
  AutomationExperimentalCreateInput,
  AutomationExperimentalCreateOutput,
  AutomationExperimentalGetInput,
  AutomationExperimentalGetOutput,
  AutomationExperimentalUpdateInput,
  AutomationExperimentalUpdateOutput,
  AutomationExperimentalRemoveInput,
  AutomationExperimentalRemoveOutput,
  AutomationExperimentalPauseInput,
  AutomationExperimentalPauseOutput,
  AutomationExperimentalResumeInput,
  AutomationExperimentalResumeOutput,
  AutomationExperimentalRunInput,
  AutomationExperimentalRunOutput,
  SecretListInput,
  SecretListOutput,
  SecretGetInput,
  SecretGetOutput,
  SecretSetInput,
  SecretSetOutput,
  SecretRemoveInput,
  SecretRemoveOutput,
  SecretExperimentalListInput,
  SecretExperimentalListOutput,
  SecretExperimentalGetInput,
  SecretExperimentalGetOutput,
  SecretExperimentalSetInput,
  SecretExperimentalSetOutput,
  SecretExperimentalRemoveInput,
  SecretExperimentalRemoveOutput,
  SecretExperimentalRemoveByNameInput,
  SecretExperimentalRemoveByNameOutput,
  PushGetOutput,
  PushDeviceRegisterInput,
  PushDeviceRegisterOutput,
  PushDeviceRegisterUpstreamInput,
  PushDeviceRegisterUpstreamOutput,
  PushDeviceUpdateInput,
  PushDeviceUpdateOutput,
  PushDeviceRemoveInput,
  PushDeviceRemoveOutput,
  PushDeviceSessionSetInput,
  PushDeviceSessionSetOutput,
  PushDeviceSessionRemoveInput,
  PushDeviceSessionRemoveOutput,
  PushSessionSetInput,
  PushSessionSetOutput,
  PushSessionRemoveInput,
  PushSessionRemoveOutput,
  PushSettingsSetInput,
  PushSettingsSetOutput,
  GenerateTranscriptionInput,
  GenerateTranscriptionOutput,
  GenerateSpeechInput,
  GenerateSpeechOutput,
  GenerateImageInput,
  GenerateImageOutput,
  GenerateTextLegacyInput,
  GenerateTextLegacyOutput,
  GenerateTextInput,
  GenerateTextOutput,
  GenerateDecisionsInput,
  GenerateDecisionsOutput,
  GenerateCreateInput,
  GenerateCreateOutput,
  GenerateGetInput,
  GenerateGetOutput,
  ConfigGetInput,
  ConfigGetOutput,
  ConfigShellsOutput,
  ConfigUpdateInput,
  ConfigUpdateOutput,
  ExperimentalSessionLogInput,
  ExperimentalSessionLogOutput,
  ExperimentalSessionAssetsInput,
  ExperimentalSessionAssetsOutput,
  ExperimentalFileWriteInput,
  ExperimentalFileWriteOutput,
  ExperimentalWellknownInput,
  ExperimentalWellknownOutput,
  ExperimentalMigrationStatusOutput,
  ExperimentalConfigUpdateInput,
  ExperimentalConfigUpdateOutput,
  ExperimentalFlagGetInput,
  ExperimentalFlagGetOutput,
  ExperimentalSessionInstructionsListInput,
  ExperimentalSessionInstructionsListOutput,
  ExperimentalSessionInstructionsSetInput,
  ExperimentalSessionInstructionsSetOutput,
  ExperimentalSessionInstructionsRemoveInput,
  ExperimentalSessionInstructionsRemoveOutput,
  ExperimentalSessionContextUsageInput,
  ExperimentalSessionContextUsageOutput,
  ExperimentalSessionContextRawInput,
  ExperimentalSessionContextRawOutput,
  ExperimentalSessionSkillInput,
  ExperimentalSessionSkillOutput,
  ExperimentalBlobListOutput,
  ExperimentalBlobGetInput,
  ExperimentalBlobGetOutput,
  ExperimentalBlobCreateInput,
  ExperimentalBlobCreateOutput,
  ExperimentalBlobUpdateInput,
  ExperimentalBlobUpdateOutput,
  ExperimentalBlobRemoveInput,
  ExperimentalBlobRemoveOutput,
  ExperimentalScratchOutput,
  ExperimentalStatsInput,
  ExperimentalStatsOutput,
  ExperimentalImportInput,
  ExperimentalImportOutput,
  ExperimentalExportInput,
  ExperimentalExportOutput,
  ExperimentalWaitInput,
  ExperimentalWaitOutput,
  ExperimentalListInput,
  ExperimentalListOutput,
  ExperimentalCreateInput,
  ExperimentalCreateOutput,
  ExperimentalProvidersInput,
  ExperimentalProvidersOutput,
  ExperimentalGetInput,
  ExperimentalGetOutput,
  ExperimentalUpdateInput,
  ExperimentalUpdateOutput,
  ExperimentalDeleteInput,
  ExperimentalDeleteOutput,
} from "./types"
import { ClientError } from "./client-error"

export interface ClientOptions {
  readonly baseUrl: string
  readonly fetch?: typeof globalThis.fetch
  readonly headers?: HeadersInit
}

export interface RequestOptions {
  readonly signal?: AbortSignal
  readonly headers?: HeadersInit
}

interface RequestDescriptor {
  readonly method: string
  readonly path: string
  readonly query?: Record<string, unknown>
  readonly headers?: Record<string, unknown>
  readonly body?: unknown
  readonly successStatus: number
  readonly declaredStatuses: ReadonlyArray<number>
  readonly empty: boolean
}

export function make(options: ClientOptions) {
  const fetch = options.fetch ?? globalThis.fetch

  const prepare = (descriptor: RequestDescriptor, requestOptions?: RequestOptions) => {
    const url = new URL(descriptor.path, options.baseUrl)
    for (const [key, value] of Object.entries(descriptor.query ?? {})) appendQuery(url.searchParams, key, value)
    const headers = new Headers(options.headers)
    for (const [key, value] of Object.entries(descriptor.headers ?? {})) {
      if (value !== undefined && value !== null) headers.set(key, String(value))
    }
    for (const [key, value] of new Headers(requestOptions?.headers)) headers.set(key, value)
    if (descriptor.body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json")
    return {
      url,
      init: {
        method: descriptor.method,
        signal: requestOptions?.signal,
        headers,
        body: descriptor.body === undefined ? undefined : JSON.stringify(descriptor.body),
      } satisfies RequestInit,
    }
  }

  const execute = async (descriptor: RequestDescriptor, requestOptions?: RequestOptions) => {
    try {
      const prepared = prepare(descriptor, requestOptions)
      return await fetch(prepared.url, prepared.init)
    } catch (cause) {
      throw new ClientError("Transport", { cause })
    }
  }

  const responseError = async (response: Response, descriptor: RequestDescriptor): Promise<never> => {
    if (descriptor.declaredStatuses.includes(response.status)) throw await json(response)
    try {
      await response.body?.cancel()
    } catch {}
    throw new ClientError("UnexpectedStatus", { cause: { status: response.status } })
  }

  const request = async <A>(descriptor: RequestDescriptor, requestOptions?: RequestOptions): Promise<A> => {
    const response = await execute(descriptor, requestOptions)
    if (response.status !== descriptor.successStatus) return responseError(response, descriptor)
    if (descriptor.empty) {
      try {
        await response.body?.cancel()
      } catch {}
      return undefined as A
    }
    return (await json(response)) as A
  }

  const sse = <A>(descriptor: RequestDescriptor, requestOptions?: RequestOptions): AsyncIterable<A> => ({
    async *[Symbol.asyncIterator]() {
      const response = await execute(descriptor, requestOptions)
      if (response.status !== descriptor.successStatus) await responseError(response, descriptor)
      if (!isContentType(response, "text/event-stream")) {
        try {
          await response.body?.cancel()
        } catch {}
        throw new ClientError("UnsupportedContentType")
      }
      if (response.body === null) throw new ClientError("MalformedResponse")
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""
      try {
        while (true) {
          let next
          try {
            next = await reader.read()
          } catch (cause) {
            throw new ClientError("Transport", { cause })
          }
          buffer += decoder.decode(next.value, { stream: !next.done })
          if (buffer.length > 1_048_576) throw new ClientError("MalformedResponse")
          const trailingCarriageReturn = !next.done && buffer.endsWith("\r")
          if (trailingCarriageReturn) buffer = buffer.slice(0, -1)
          buffer = buffer.replaceAll("\r\n", "\n").replaceAll("\r", "\n")
          if (trailingCarriageReturn) buffer += "\r"
          if (next.done && buffer !== "") buffer += "\n\n"
          let boundary = buffer.indexOf("\n\n")
          while (boundary >= 0) {
            const block = buffer.slice(0, boundary)
            buffer = buffer.slice(boundary + 2)
            const data = block
              .split("\n")
              .flatMap((line) => (line.startsWith("data:") ? [line.slice(5).trimStart()] : []))
              .join("\n")
            if (data !== "") {
              try {
                yield JSON.parse(data) as A
              } catch (cause) {
                throw new ClientError("MalformedResponse", { cause })
              }
            }
            boundary = buffer.indexOf("\n\n")
          }
          if (next.done) return
        }
      } finally {
        try {
          await reader.cancel()
        } catch {}
        reader.releaseLock()
      }
    },
  })

  return {
    health: {
      get: (requestOptions?: RequestOptions) =>
        request<HealthGetOutput>(
          { method: "GET", path: `/api/health`, successStatus: 200, declaredStatuses: [401, 400], empty: false },
          requestOptions,
        ),
      info: (requestOptions?: RequestOptions) =>
        request<HealthInfoOutput>(
          { method: "GET", path: `/api/info`, successStatus: 200, declaredStatuses: [401, 400], empty: false },
          requestOptions,
        ),
      pair: (requestOptions?: RequestOptions) =>
        request<HealthPairOutput>(
          { method: "POST", path: `/api/pair`, successStatus: 200, declaredStatuses: [401, 400], empty: false },
          requestOptions,
        ),
      connect: (input: HealthConnectInput, requestOptions?: RequestOptions) =>
        request<HealthConnectOutput>(
          {
            method: "GET",
            path: `/auth/connect/${encodeURIComponent(input.code)}`,
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    debug: {
      heapDump: (requestOptions?: RequestOptions) =>
        request<DebugHeapDumpOutput>(
          {
            method: "POST",
            path: `/api/debug/heap-dump`,
            successStatus: 200,
            declaredStatuses: [500, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      locationList: (requestOptions?: RequestOptions) =>
        request<DebugLocationListOutput>(
          {
            method: "GET",
            path: `/api/debug/location`,
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      locationDelete: (input?: DebugLocationDeleteInput, requestOptions?: RequestOptions) =>
        request<DebugLocationDeleteOutput>(
          {
            method: "DELETE",
            path: `/api/debug/location`,
            query: { location: input?.["location"] },
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
      locationEvict: (input: DebugLocationEvictInput, requestOptions?: RequestOptions) =>
        request<DebugLocationEvictOutput>(
          {
            method: "POST",
            path: `/api/debug/location/evict`,
            body: { directory: input["directory"], workspaceID: input["workspaceID"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      list: (requestOptions?: RequestOptions) =>
        request<DebugListOutput>(
          { method: "GET", path: `/api/crashes`, successStatus: 200, declaredStatuses: [401, 400], empty: false },
          requestOptions,
        ),
    },
    location: {
      get: (input?: LocationGetInput, requestOptions?: RequestOptions) =>
        request<LocationGetOutput>(
          {
            method: "GET",
            path: `/api/location`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      reload: (input?: LocationReloadInput, requestOptions?: RequestOptions) =>
        request<LocationReloadOutput>(
          {
            method: "POST",
            path: `/api/location/reload`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    agents: {
      list: (input?: AgentsListInput, requestOptions?: RequestOptions) =>
        request<AgentsListOutput>(
          {
            method: "GET",
            path: `/api/agent`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      get: (input: AgentsGetInput, requestOptions?: RequestOptions) =>
        request<AgentsGetOutput>(
          {
            method: "GET",
            path: `/api/agent/${encodeURIComponent(input.agentID)}`,
            query: { location: input["location"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    sessions: {
      list: (input?: SessionsListInput, requestOptions?: RequestOptions) =>
        request<SessionsListOutput>(
          {
            method: "GET",
            path: `/api/session`,
            query: {
              workspace: input?.["workspace"],
              limit: input?.["limit"],
              order: input?.["order"],
              search: input?.["search"],
              parentID: input?.["parentID"],
              archived: input?.["archived"],
              directory: input?.["directory"],
              project: input?.["project"],
              subpath: input?.["subpath"],
              cursor: input?.["cursor"],
            },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      create: (input?: SessionsCreateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsCreateOutput }>(
          {
            method: "POST",
            path: `/api/session`,
            body: {
              id: input?.["id"],
              parentID: input?.["parentID"],
              title: input?.["title"],
              agent: input?.["agent"],
              model: input?.["model"],
              location: input?.["location"],
              metadata: input?.["metadata"],
              permissions: input?.["permissions"],
            },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      active: (requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsActiveOutput }>(
          {
            method: "GET",
            path: `/api/session/active`,
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      get: (input: SessionsGetInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsGetOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      "inbox.list": (input: SessionsInboxListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsInboxListOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/inbox`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      switchAgent: (input: SessionsSwitchAgentInput, requestOptions?: RequestOptions) =>
        request<SessionsSwitchAgentOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/agent`,
            body: { agent: input["agent"] },
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      switchModel: (input: SessionsSwitchModelInput, requestOptions?: RequestOptions) =>
        request<SessionsSwitchModelOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/model`,
            body: { model: input["model"] },
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      update: (input: SessionsUpdateInput, requestOptions?: RequestOptions) =>
        request<SessionsUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/session/${encodeURIComponent(input.sessionID)}`,
            body: {
              title: input["title"],
              metadata: input["metadata"],
              permissions: input["permissions"],
              archived: input["archived"],
              time: input["time"],
            },
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      move: (input: SessionsMoveInput, requestOptions?: RequestOptions) =>
        request<SessionsMoveOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/move`,
            body: { directory: input["directory"], delivery: input["delivery"] },
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      fork: (input: SessionsForkInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsForkOutput }>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/fork`,
            body: { before: input["before"] },
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      diff: (input: SessionsDiffInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsDiffOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/diff`,
            query: { from: input["from"], to: input["to"], context: input["context"] },
            successStatus: 200,
            declaredStatuses: [400, 404, 500, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      view: (input: SessionsViewInput, requestOptions?: RequestOptions) =>
        request<SessionsViewOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/view`,
            body: { idle: input["idle"] },
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      generate: (input: SessionsGenerateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsGenerateOutput }>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/generate`,
            body: { prompt: input["prompt"] },
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      synthetic: (input: SessionsSyntheticInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsSyntheticOutput }>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/synthetic`,
            body: {
              id: input["id"],
              text: input["text"],
              description: input["description"],
              metadata: input["metadata"],
              delivery: input["delivery"],
              resume: input["resume"],
            },
            successStatus: 200,
            declaredStatuses: [409, 404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      "inbox.cancel": (input: SessionsInboxCancelInput, requestOptions?: RequestOptions) =>
        request<SessionsInboxCancelOutput>(
          {
            method: "DELETE",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/inbox/${encodeURIComponent(input.inboxID)}`,
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      "inbox.update": (input: SessionsInboxUpdateInput, requestOptions?: RequestOptions) =>
        request<SessionsInboxUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/inbox/${encodeURIComponent(input.inboxID)}`,
            body: { delivery: input["delivery"] },
            successStatus: 204,
            declaredStatuses: [409, 404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      "form.list": (input: SessionsFormListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsFormListOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/form`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      "form.create": (input: SessionsFormCreateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsFormCreateOutput }>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/form`,
            body: { id: input["id"], title: input["title"], metadata: input["metadata"], fields: input["fields"] },
            successStatus: 200,
            declaredStatuses: [404, 409, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      "form.get": (input: SessionsFormGetInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsFormGetOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/form/${encodeURIComponent(input.formID)}`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      "form.reply": (input: SessionsFormReplyInput, requestOptions?: RequestOptions) =>
        request<SessionsFormReplyOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/form/${encodeURIComponent(input.formID)}/reply`,
            body: { answer: input["answer"] },
            successStatus: 204,
            declaredStatuses: [404, 409, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      "form.cancel": (input: SessionsFormCancelInput, requestOptions?: RequestOptions) =>
        request<SessionsFormCancelOutput>(
          {
            method: "DELETE",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/form/${encodeURIComponent(input.formID)}`,
            query: { message: input["message"] },
            successStatus: 204,
            declaredStatuses: [404, 409, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      prompt: (input: SessionsPromptInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsPromptOutput }>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/prompt`,
            body: {
              id: input["id"],
              prompt: input["prompt"],
              text: input["text"],
              files: input["files"],
              agents: input["agents"],
              skills: input["skills"],
              metadata: input["metadata"],
              delivery: input["delivery"],
              resume: input["resume"],
            },
            successStatus: 200,
            declaredStatuses: [409, 404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      shell: (input: SessionsShellInput, requestOptions?: RequestOptions) =>
        request<SessionsShellOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/shell`,
            body: { id: input["id"], command: input["command"], resume: input["resume"] },
            successStatus: 204,
            declaredStatuses: [404, 503, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      command: (input: SessionsCommandInput, requestOptions?: RequestOptions) =>
        request<SessionsCommandOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/command`,
            body: {
              name: input["name"],
              text: input["text"],
              files: input["files"],
              agents: input["agents"],
              skills: input["skills"],
              delivery: input["delivery"],
            },
            successStatus: 204,
            declaredStatuses: [400, 404, 500, 401],
            empty: true,
          },
          requestOptions,
        ),
      compact: (input: SessionsCompactInput, requestOptions?: RequestOptions) =>
        request<SessionsCompactOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/compact`,
            successStatus: 204,
            declaredStatuses: [404, 503, 500, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      environment: (input: SessionsEnvironmentInput, requestOptions?: RequestOptions) =>
        request<SessionsEnvironmentOutput>(
          {
            method: "PUT",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/environment`,
            body: { variables: input["variables"] },
            successStatus: 204,
            declaredStatuses: [400, 404, 401],
            empty: true,
          },
          requestOptions,
        ),
      wait: (input: SessionsWaitInput, requestOptions?: RequestOptions) =>
        request<SessionsWaitOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/wait`,
            successStatus: 204,
            declaredStatuses: [404, 503, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      stage: (input: SessionsStageInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsStageOutput }>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/revert/stage`,
            body: { messageID: input["messageID"], files: input["files"] },
            successStatus: 200,
            declaredStatuses: [404, 500, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      delete: (input: SessionsDeleteInput, requestOptions?: RequestOptions) =>
        request<SessionsDeleteOutput>(
          {
            method: "DELETE",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/revert`,
            successStatus: 204,
            declaredStatuses: [404, 500, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      clear: (input: SessionsClearInput, requestOptions?: RequestOptions) =>
        request<SessionsClearOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/revert/clear`,
            successStatus: 204,
            declaredStatuses: [404, 500, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      commit: (input: SessionsCommitInput, requestOptions?: RequestOptions) =>
        request<SessionsCommitOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/revert/commit`,
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      checkpointList: (input: SessionsCheckpointListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsCheckpointListOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/checkpoint`,
            successStatus: 200,
            declaredStatuses: [404, 500, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      checkpointRestore: (input: SessionsCheckpointRestoreInput, requestOptions?: RequestOptions) =>
        request<SessionsCheckpointRestoreOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/checkpoint/${encodeURIComponent(input.markerID)}/restore`,
            body: { confirmed: input["confirmed"] },
            successStatus: 204,
            declaredStatuses: [404, 500, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      context: (input: SessionsContextInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsContextOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/context`,
            successStatus: 200,
            declaredStatuses: [404, 500, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      history: (input: SessionsHistoryInput, requestOptions?: RequestOptions) =>
        request<SessionsHistoryOutput>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/history`,
            query: { limit: input["limit"], after: input["after"] },
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ),
      events: (input: SessionsEventsInput, requestOptions?: RequestOptions): AsyncIterable<SessionsEventsOutput> =>
        sse<SessionsEventsOutput>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/event`,
            query: { after: input["after"] },
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ),
      log: (input: SessionsLogInput, requestOptions?: RequestOptions): AsyncIterable<SessionsLogOutput> =>
        sse<SessionsLogOutput>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/log`,
            query: { after: input["after"], follow: input["follow"] },
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ),
      background: (input: SessionsBackgroundInput, requestOptions?: RequestOptions) =>
        request<SessionsBackgroundOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/background`,
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      interrupt: (input: SessionsInterruptInput, requestOptions?: RequestOptions) =>
        request<SessionsInterruptOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/interrupt`,
            query: { resume: input["resume"] },
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      message: (input: SessionsMessageInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsMessageOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/message/${encodeURIComponent(input.messageID)}`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      remove: (input: SessionsRemoveInput, requestOptions?: RequestOptions) =>
        request<SessionsRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/session/${encodeURIComponent(input.sessionID)}`,
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      import: (input: SessionsImportInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsImportOutput }>(
          {
            method: "POST",
            path: `/api/session/import`,
            body: { info: input["info"], messages: input["messages"], location: input["location"] },
            successStatus: 200,
            declaredStatuses: [409, 500, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      export: (input: SessionsExportInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: SessionsExportOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/export`,
            query: { sanitize: input["sanitize"] },
            successStatus: 200,
            declaredStatuses: [404, 500, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
    },
    messages: {
      list: (input: MessagesListInput, requestOptions?: RequestOptions) =>
        request<MessagesListOutput>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/message`,
            query: { limit: input["limit"], order: input["order"], cursor: input["cursor"] },
            successStatus: 200,
            declaredStatuses: [400, 404, 500, 401],
            empty: false,
          },
          requestOptions,
        ),
    },
    models: {
      list: (input?: ModelsListInput, requestOptions?: RequestOptions) =>
        request<ModelsListOutput>(
          {
            method: "GET",
            path: `/api/model`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      default: (input?: ModelsDefaultInput, requestOptions?: RequestOptions) =>
        request<ModelsDefaultOutput>(
          {
            method: "GET",
            path: `/api/model/default`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    providers: {
      list: (input?: ProvidersListInput, requestOptions?: RequestOptions) =>
        request<ProvidersListOutput>(
          {
            method: "GET",
            path: `/api/provider`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      get: (input: ProvidersGetInput, requestOptions?: RequestOptions) =>
        request<ProvidersGetOutput>(
          {
            method: "GET",
            path: `/api/provider/${encodeURIComponent(input.providerID)}`,
            query: { location: input["location"] },
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    integrations: {
      list: (input?: IntegrationsListInput, requestOptions?: RequestOptions) =>
        request<IntegrationsListOutput>(
          {
            method: "GET",
            path: `/api/integration`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      get: (input: IntegrationsGetInput, requestOptions?: RequestOptions) =>
        request<IntegrationsGetOutput>(
          {
            method: "GET",
            path: `/api/integration/${encodeURIComponent(input.integrationID)}`,
            query: { location: input["location"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      connectKey: (input: IntegrationsConnectKeyInput, requestOptions?: RequestOptions) =>
        request<IntegrationsConnectKeyOutput>(
          {
            method: "POST",
            path: `/api/integration/${encodeURIComponent(input.integrationID)}/connect/key`,
            query: { location: input["location"] },
            body: { key: input["key"], label: input["label"] },
            successStatus: 204,
            declaredStatuses: [400, 401],
            empty: true,
          },
          requestOptions,
        ),
      connectOauth: (input: IntegrationsConnectOauthInput, requestOptions?: RequestOptions) =>
        request<IntegrationsConnectOauthOutput>(
          {
            method: "POST",
            path: `/api/integration/${encodeURIComponent(input.integrationID)}/connect/oauth`,
            query: { location: input["location"] },
            body: { methodID: input["methodID"], inputs: input["inputs"], label: input["label"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      attemptStatus: (input: IntegrationsAttemptStatusInput, requestOptions?: RequestOptions) =>
        request<IntegrationsAttemptStatusOutput>(
          {
            method: "GET",
            path: `/api/integration/attempt/${encodeURIComponent(input.attemptID)}`,
            query: { location: input["location"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      attemptComplete: (input: IntegrationsAttemptCompleteInput, requestOptions?: RequestOptions) =>
        request<IntegrationsAttemptCompleteOutput>(
          {
            method: "POST",
            path: `/api/integration/attempt/${encodeURIComponent(input.attemptID)}/complete`,
            query: { location: input["location"] },
            body: { code: input["code"] },
            successStatus: 204,
            declaredStatuses: [400, 401],
            empty: true,
          },
          requestOptions,
        ),
      attemptCancel: (input: IntegrationsAttemptCancelInput, requestOptions?: RequestOptions) =>
        request<IntegrationsAttemptCancelOutput>(
          {
            method: "DELETE",
            path: `/api/integration/attempt/${encodeURIComponent(input.attemptID)}`,
            query: { location: input["location"] },
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
      connectCommand: (input: IntegrationsConnectCommandInput, requestOptions?: RequestOptions) =>
        request<IntegrationsConnectCommandOutput>(
          {
            method: "POST",
            path: `/api/integration/${encodeURIComponent(input.integrationID)}/connect/command`,
            query: { location: input["location"] },
            body: { methodID: input["methodID"], label: input["label"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      commandStatus: (input: IntegrationsCommandStatusInput, requestOptions?: RequestOptions) =>
        request<IntegrationsCommandStatusOutput>(
          {
            method: "GET",
            path: `/api/integration/${encodeURIComponent(input.integrationID)}/connect/command/${encodeURIComponent(input.attemptID)}`,
            query: { location: input["location"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      commandCancel: (input: IntegrationsCommandCancelInput, requestOptions?: RequestOptions) =>
        request<IntegrationsCommandCancelOutput>(
          {
            method: "DELETE",
            path: `/api/integration/${encodeURIComponent(input.integrationID)}/connect/command/${encodeURIComponent(input.attemptID)}`,
            query: { location: input["location"] },
            successStatus: 204,
            declaredStatuses: [400, 503, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    credentials: {
      list: (requestOptions?: RequestOptions) =>
        request<{ readonly data: CredentialsListOutput }>(
          { method: "GET", path: `/api/credential`, successStatus: 200, declaredStatuses: [401, 400], empty: false },
          requestOptions,
        ).then((value) => value.data),
      create: (input: CredentialsCreateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: CredentialsCreateOutput }>(
          {
            method: "POST",
            path: `/api/credential`,
            body: {
              id: input["id"],
              integrationID: input["integrationID"],
              label: input["label"],
              value: input["value"],
              activate: input["activate"],
            },
            successStatus: 200,
            declaredStatuses: [400, 409, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      activate: (input: CredentialsActivateInput, requestOptions?: RequestOptions) =>
        request<CredentialsActivateOutput>(
          {
            method: "POST",
            path: `/api/credential/${encodeURIComponent(input.credentialID)}/activate`,
            successStatus: 204,
            declaredStatuses: [400, 404, 401],
            empty: true,
          },
          requestOptions,
        ),
      update: (input: CredentialsUpdateInput, requestOptions?: RequestOptions) =>
        request<CredentialsUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/credential/${encodeURIComponent(input.credentialID)}`,
            query: { location: input["location"] },
            body: { label: input["label"] },
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
      remove: (input: CredentialsRemoveInput, requestOptions?: RequestOptions) =>
        request<CredentialsRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/credential/${encodeURIComponent(input.credentialID)}`,
            query: { location: input["location"] },
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
    },
    permissions: {
      listRequests: (input?: PermissionsListRequestsInput, requestOptions?: RequestOptions) =>
        request<PermissionsListRequestsOutput>(
          {
            method: "GET",
            path: `/api/permission/request`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      listSaved: (input?: PermissionsListSavedInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: PermissionsListSavedOutput }>(
          {
            method: "GET",
            path: `/api/permission/saved`,
            query: { projectID: input?.["projectID"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      removeSaved: (input: PermissionsRemoveSavedInput, requestOptions?: RequestOptions) =>
        request<PermissionsRemoveSavedOutput>(
          {
            method: "DELETE",
            path: `/api/permission/saved/${encodeURIComponent(input.id)}`,
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
      update: (input: PermissionsUpdateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: PermissionsUpdateOutput }>(
          {
            method: "PATCH",
            path: `/api/permission/saved/${encodeURIComponent(input.id)}`,
            body: { action: input["action"], resource: input["resource"] },
            successStatus: 200,
            declaredStatuses: [404, 409, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      create: (input: PermissionsCreateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: PermissionsCreateOutput }>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/permission`,
            body: {
              id: input["id"],
              action: input["action"],
              resources: input["resources"],
              save: input["save"],
              metadata: input["metadata"],
              source: input["source"],
              agent: input["agent"],
            },
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      list: (input: PermissionsListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: PermissionsListOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/permission`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      get: (input: PermissionsGetInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: PermissionsGetOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/permission/${encodeURIComponent(input.requestID)}`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      reply: (input: PermissionsReplyInput, requestOptions?: RequestOptions) =>
        request<PermissionsReplyOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/permission/${encodeURIComponent(input.requestID)}/reply`,
            body: { reply: input["reply"], message: input["message"] },
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    files: {
      list: (input?: FilesListInput, requestOptions?: RequestOptions) =>
        request<FilesListOutput>(
          {
            method: "GET",
            path: `/api/fs/list`,
            query: { location: input?.["location"], path: input?.["path"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      find: (input: FilesFindInput, requestOptions?: RequestOptions) =>
        request<FilesFindOutput>(
          {
            method: "GET",
            path: `/api/fs/find`,
            query: { location: input["location"], query: input["query"], type: input["type"], limit: input["limit"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      write: (input: FilesWriteInput, requestOptions?: RequestOptions) =>
        request<FilesWriteOutput>(
          {
            method: "POST",
            path: `/api/fs/write`,
            query: { location: input["location"] },
            body: { path: input["path"], content: input["content"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      watch: (input: FilesWatchInput, requestOptions?: RequestOptions) =>
        request<FilesWatchOutput>(
          {
            method: "POST",
            path: `/api/experimental/fs/watch`,
            query: { location: input["location"] },
            body: { path: input["path"] },
            successStatus: 204,
            declaredStatuses: [400, 404, 503, 401],
            empty: true,
          },
          requestOptions,
        ),
      unwatch: (input: FilesUnwatchInput, requestOptions?: RequestOptions) =>
        request<FilesUnwatchOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/fs/watch`,
            query: { location: input["location"] },
            body: { path: input["path"] },
            successStatus: 204,
            declaredStatuses: [400, 503, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    commands: {
      list: (input?: CommandsListInput, requestOptions?: RequestOptions) =>
        request<CommandsListOutput>(
          {
            method: "GET",
            path: `/api/command`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    skills: {
      list: (input?: SkillsListInput, requestOptions?: RequestOptions) =>
        request<SkillsListOutput>(
          {
            method: "GET",
            path: `/api/skill`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    events: {
      subscribe: (requestOptions?: RequestOptions): AsyncIterable<EventsSubscribeOutput> =>
        sse<EventsSubscribeOutput>(
          { method: "GET", path: `/api/event`, successStatus: 200, declaredStatuses: [401, 400], empty: false },
          requestOptions,
        ),
    },
    ptys: {
      list: (input?: PtysListInput, requestOptions?: RequestOptions) =>
        request<PtysListOutput>(
          {
            method: "GET",
            path: `/api/pty`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      create: (input?: PtysCreateInput, requestOptions?: RequestOptions) =>
        request<PtysCreateOutput>(
          {
            method: "POST",
            path: `/api/pty`,
            query: { location: input?.["location"] },
            body: {
              command: input?.["command"],
              args: input?.["args"],
              cwd: input?.["cwd"],
              title: input?.["title"],
              env: input?.["env"],
            },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      get: (input: PtysGetInput, requestOptions?: RequestOptions) =>
        request<PtysGetOutput>(
          {
            method: "GET",
            path: `/api/pty/${encodeURIComponent(input.ptyID)}`,
            query: { location: input["location"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      update: (input: PtysUpdateInput, requestOptions?: RequestOptions) =>
        request<PtysUpdateOutput>(
          {
            method: "PUT",
            path: `/api/pty/${encodeURIComponent(input.ptyID)}`,
            query: { location: input["location"] },
            body: { title: input["title"], size: input["size"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      remove: (input: PtysRemoveInput, requestOptions?: RequestOptions) =>
        request<PtysRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/pty/${encodeURIComponent(input.ptyID)}`,
            query: { location: input["location"] },
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
    },
    questions: {
      listRequests: (input?: QuestionsListRequestsInput, requestOptions?: RequestOptions) =>
        request<QuestionsListRequestsOutput>(
          {
            method: "GET",
            path: `/api/question/request`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      list: (input: QuestionsListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: QuestionsListOutput }>(
          {
            method: "GET",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/question`,
            successStatus: 200,
            declaredStatuses: [404, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      reply: (input: QuestionsReplyInput, requestOptions?: RequestOptions) =>
        request<QuestionsReplyOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/question/${encodeURIComponent(input.requestID)}/reply`,
            body: { answers: input["answers"] },
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      reject: (input: QuestionsRejectInput, requestOptions?: RequestOptions) =>
        request<QuestionsRejectOutput>(
          {
            method: "POST",
            path: `/api/session/${encodeURIComponent(input.sessionID)}/question/${encodeURIComponent(input.requestID)}/reject`,
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    "server.form": {
      list: (input?: ServerFormListInput, requestOptions?: RequestOptions) =>
        request<ServerFormListOutput>(
          {
            method: "GET",
            path: `/api/form`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    references: {
      list: (input?: ReferencesListInput, requestOptions?: RequestOptions) =>
        request<ReferencesListOutput>(
          {
            method: "GET",
            path: `/api/reference`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    projectCopies: {
      create: (input: ProjectCopiesCreateInput, requestOptions?: RequestOptions) =>
        request<ProjectCopiesCreateOutput>(
          {
            method: "POST",
            path: `/experimental/project/${encodeURIComponent(input.projectID)}/copy`,
            query: { location: input["location"] },
            body: { strategy: input["strategy"], directory: input["directory"], name: input["name"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      remove: (input: ProjectCopiesRemoveInput, requestOptions?: RequestOptions) =>
        request<ProjectCopiesRemoveOutput>(
          {
            method: "DELETE",
            path: `/experimental/project/${encodeURIComponent(input.projectID)}/copy`,
            query: { location: input["location"] },
            body: { directory: input["directory"], force: input["force"] },
            successStatus: 204,
            declaredStatuses: [400, 401],
            empty: true,
          },
          requestOptions,
        ),
      refresh: (input: ProjectCopiesRefreshInput, requestOptions?: RequestOptions) =>
        request<ProjectCopiesRefreshOutput>(
          {
            method: "POST",
            path: `/experimental/project/${encodeURIComponent(input.projectID)}/copy/refresh`,
            query: { location: input["location"] },
            successStatus: 204,
            declaredStatuses: [400, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    stats: {
      stats: (input?: StatsStatsInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: StatsStatsOutput }>(
          {
            method: "GET",
            path: `/api/stats`,
            query: {
              from: input?.["from"],
              to: input?.["to"],
              project: input?.["project"],
              timezone: input?.["timezone"],
              tools: input?.["tools"],
            },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
    },
    "server.usage": {
      limits: (input?: ServerUsageLimitsInput, requestOptions?: RequestOptions) =>
        request<ServerUsageLimitsOutput>(
          {
            method: "GET",
            path: `/api/experimental/usage/limits`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    "server.voice": {
      models: (requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerVoiceModelsOutput }>(
          {
            method: "GET",
            path: `/api/experimental/voice/models`,
            successStatus: 200,
            declaredStatuses: [503, 404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      session: (input: ServerVoiceSessionInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerVoiceSessionOutput }>(
          {
            method: "POST",
            path: `/api/experimental/voice/session`,
            body: { model: input["model"], session: input["session"], transport: input["transport"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 404, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
    },
    jobs: {
      list: (input?: JobsListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: JobsListOutput }>(
          {
            method: "GET",
            path: `/api/experimental/job`,
            query: {
              sessionID: input?.["sessionID"],
              kind: input?.["kind"],
              status: input?.["status"],
              descendants: input?.["descendants"],
            },
            successStatus: 200,
            declaredStatuses: [400, 404, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      cancel: (input: JobsCancelInput, requestOptions?: RequestOptions) =>
        request<JobsCancelOutput>(
          {
            method: "POST",
            path: `/api/experimental/job/${encodeURIComponent(input.id)}/cancel`,
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
    },
    "server.persistentPty.session": {
      list: (input: ServerPersistentPtySessionListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerPersistentPtySessionListOutput }>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/terminal`,
            successStatus: 200,
            declaredStatuses: [400, 404, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      create: (input: ServerPersistentPtySessionCreateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerPersistentPtySessionCreateOutput }>(
          {
            method: "POST",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/terminal`,
            body: {
              command: input["command"],
              args: input["args"],
              cwd: input["cwd"],
              title: input["title"],
              env: input["env"],
              size: input["size"],
            },
            successStatus: 200,
            declaredStatuses: [400, 404, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      read: (input: ServerPersistentPtySessionReadInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerPersistentPtySessionReadOutput }>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/terminal/read`,
            query: { lines: input["lines"] },
            successStatus: 200,
            declaredStatuses: [400, 404, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
    },
    "server.persistentPty": {
      get: (input: ServerPersistentPtyGetInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerPersistentPtyGetOutput }>(
          {
            method: "GET",
            path: `/api/experimental/persistent-pty/${encodeURIComponent(input.ptyID)}`,
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      update: (input: ServerPersistentPtyUpdateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerPersistentPtyUpdateOutput }>(
          {
            method: "PUT",
            path: `/api/experimental/persistent-pty/${encodeURIComponent(input.ptyID)}`,
            body: { attachmentID: input["attachmentID"], size: input["size"], title: input["title"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      remove: (input: ServerPersistentPtyRemoveInput, requestOptions?: RequestOptions) =>
        request<ServerPersistentPtyRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/persistent-pty/${encodeURIComponent(input.ptyID)}`,
            successStatus: 204,
            declaredStatuses: [400, 401],
            empty: true,
          },
          requestOptions,
        ),
      snapshot: (input: ServerPersistentPtySnapshotInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerPersistentPtySnapshotOutput }>(
          {
            method: "GET",
            path: `/api/experimental/persistent-pty/${encodeURIComponent(input.ptyID)}/snapshot`,
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      connectToken: (input: ServerPersistentPtyConnectTokenInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ServerPersistentPtyConnectTokenOutput }>(
          {
            method: "POST",
            path: `/api/experimental/persistent-pty/${encodeURIComponent(input.ptyID)}/connect-token`,
            headers: { "x-opencode-ticket": input["x-opencode-ticket"] },
            successStatus: 200,
            declaredStatuses: [403, 404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      connect: (input: ServerPersistentPtyConnectInput, requestOptions?: RequestOptions) =>
        request<ServerPersistentPtyConnectOutput>(
          {
            method: "GET",
            path: `/api/experimental/persistent-pty/${encodeURIComponent(input.ptyID)}/connect`,
            successStatus: 200,
            declaredStatuses: [403, 404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      shutdown: (requestOptions?: RequestOptions) =>
        request<ServerPersistentPtyShutdownOutput>(
          {
            method: "POST",
            path: `/api/experimental/persistent-pty/shutdown`,
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
      handoff: (requestOptions?: RequestOptions) =>
        request<ServerPersistentPtyHandoffOutput>(
          {
            method: "POST",
            path: `/api/experimental/persistent-pty/handoff`,
            successStatus: 200,
            declaredStatuses: [503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    plugin: {
      list: (input?: PluginListInput, requestOptions?: RequestOptions) =>
        request<PluginListOutput>(
          {
            method: "GET",
            path: `/api/plugin`,
            query: { location: input?.["location"], builtin: input?.["builtin"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      gui: (input: PluginGuiInput, requestOptions?: RequestOptions) =>
        request<PluginGuiOutput>(
          {
            method: "GET",
            path: `/api/plugin/gui`,
            query: {
              location: input["location"],
              id: input["id"],
              include: input["include"],
              revision: input["revision"],
            },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      check: (input?: PluginCheckInput, requestOptions?: RequestOptions) =>
        request<PluginCheckOutput>(
          {
            method: "POST",
            path: `/api/plugin/check`,
            query: { location: input?.["location"] },
            body: { target: input?.["target"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      update: (input: PluginUpdateInput, requestOptions?: RequestOptions) =>
        request<PluginUpdateOutput>(
          {
            method: "POST",
            path: `/api/plugin/update`,
            query: { location: input["location"] },
            body: { targets: input["targets"] },
            successStatus: 204,
            declaredStatuses: [400, 503, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    websearch: {
      providers: (input?: WebsearchProvidersInput, requestOptions?: RequestOptions) =>
        request<WebsearchProvidersOutput>(
          {
            method: "GET",
            path: `/api/websearch/provider`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      query: (input: WebsearchQueryInput, requestOptions?: RequestOptions) =>
        request<WebsearchQueryOutput>(
          {
            method: "POST",
            path: `/api/websearch`,
            query: { location: input["location"] },
            body: { query: input["query"], providerID: input["providerID"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
    },
    automation: {
      list: (input?: AutomationListInput, requestOptions?: RequestOptions) =>
        request<AutomationListOutput>(
          {
            method: "GET",
            path: `/api/automation`,
            query: { sessionID: input?.["sessionID"] },
            successStatus: 200,
            declaredStatuses: [503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      create: (input: AutomationCreateInput, requestOptions?: RequestOptions) =>
        request<AutomationCreateOutput>(
          {
            method: "POST",
            path: `/api/automation`,
            body: {
              sessionID: input["sessionID"],
              directory: input["directory"],
              state: input["state"],
              name: input["name"],
              trigger: input["trigger"],
              action: input["action"],
              timeout: input["timeout"],
              expires: input["expires"],
              ends: input["ends"],
            },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      get: (input: AutomationGetInput, requestOptions?: RequestOptions) =>
        request<AutomationGetOutput>(
          {
            method: "GET",
            path: `/api/automation/${encodeURIComponent(input.automationID)}`,
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      update: (input: AutomationUpdateInput, requestOptions?: RequestOptions) =>
        request<AutomationUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/automation/${encodeURIComponent(input.automationID)}`,
            body: {
              name: input["name"],
              trigger: input["trigger"],
              action: input["action"],
              timeout: input["timeout"],
              expires: input["expires"],
            },
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      remove: (input: AutomationRemoveInput, requestOptions?: RequestOptions) =>
        request<AutomationRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/automation/${encodeURIComponent(input.automationID)}`,
            successStatus: 204,
            declaredStatuses: [404, 503, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      pause: (input: AutomationPauseInput, requestOptions?: RequestOptions) =>
        request<AutomationPauseOutput>(
          {
            method: "POST",
            path: `/api/automation/${encodeURIComponent(input.automationID)}/pause`,
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      resume: (input: AutomationResumeInput, requestOptions?: RequestOptions) =>
        request<AutomationResumeOutput>(
          {
            method: "POST",
            path: `/api/automation/${encodeURIComponent(input.automationID)}/resume`,
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      run: (input: AutomationRunInput, requestOptions?: RequestOptions) =>
        request<AutomationRunOutput>(
          {
            method: "POST",
            path: `/api/automation/${encodeURIComponent(input.automationID)}/run`,
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      experimentalList: (input?: AutomationExperimentalListInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalListOutput>(
          {
            method: "GET",
            path: `/api/experimental/automation`,
            query: { sessionID: input?.["sessionID"] },
            successStatus: 200,
            declaredStatuses: [503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      experimentalCreate: (input: AutomationExperimentalCreateInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalCreateOutput>(
          {
            method: "POST",
            path: `/api/experimental/automation`,
            body: {
              sessionID: input["sessionID"],
              directory: input["directory"],
              state: input["state"],
              name: input["name"],
              trigger: input["trigger"],
              action: input["action"],
              timeout: input["timeout"],
              expires: input["expires"],
              ends: input["ends"],
            },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      experimentalGet: (input: AutomationExperimentalGetInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalGetOutput>(
          {
            method: "GET",
            path: `/api/experimental/automation/${encodeURIComponent(input.automationID)}`,
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      experimentalUpdate: (input: AutomationExperimentalUpdateInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/experimental/automation/${encodeURIComponent(input.automationID)}`,
            body: {
              name: input["name"],
              trigger: input["trigger"],
              action: input["action"],
              timeout: input["timeout"],
              expires: input["expires"],
            },
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      experimentalRemove: (input: AutomationExperimentalRemoveInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/automation/${encodeURIComponent(input.automationID)}`,
            successStatus: 204,
            declaredStatuses: [404, 503, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      experimentalPause: (input: AutomationExperimentalPauseInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalPauseOutput>(
          {
            method: "POST",
            path: `/api/experimental/automation/${encodeURIComponent(input.automationID)}/pause`,
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      experimentalResume: (input: AutomationExperimentalResumeInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalResumeOutput>(
          {
            method: "POST",
            path: `/api/experimental/automation/${encodeURIComponent(input.automationID)}/resume`,
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      experimentalRun: (input: AutomationExperimentalRunInput, requestOptions?: RequestOptions) =>
        request<AutomationExperimentalRunOutput>(
          {
            method: "POST",
            path: `/api/experimental/automation/${encodeURIComponent(input.automationID)}/run`,
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
    },
    secret: {
      list: (input?: SecretListInput, requestOptions?: RequestOptions) =>
        request<SecretListOutput>(
          {
            method: "GET",
            path: `/api/secret`,
            query: { scope: input?.["scope"], projectID: input?.["projectID"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      get: (input: SecretGetInput, requestOptions?: RequestOptions) =>
        request<SecretGetOutput>(
          {
            method: "GET",
            path: `/api/secret/${encodeURIComponent(input.secretID)}`,
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      set: (input: SecretSetInput, requestOptions?: RequestOptions) =>
        request<SecretSetOutput>(
          {
            method: "PUT",
            path: `/api/secret`,
            body: { name: input["name"], value: input["value"], scope: input["scope"], projectID: input["projectID"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      remove: (input: SecretRemoveInput, requestOptions?: RequestOptions) =>
        request<SecretRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/secret/${encodeURIComponent(input.secretID)}`,
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      experimentalList: (input?: SecretExperimentalListInput, requestOptions?: RequestOptions) =>
        request<SecretExperimentalListOutput>(
          {
            method: "GET",
            path: `/api/experimental/secret`,
            query: { scope: input?.["scope"], projectID: input?.["projectID"], directory: input?.["directory"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      experimentalGet: (input: SecretExperimentalGetInput, requestOptions?: RequestOptions) =>
        request<SecretExperimentalGetOutput>(
          {
            method: "GET",
            path: `/api/experimental/secret/${encodeURIComponent(input.secretID)}`,
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      experimentalSet: (input: SecretExperimentalSetInput, requestOptions?: RequestOptions) =>
        request<SecretExperimentalSetOutput>(
          {
            method: "PUT",
            path: `/api/experimental/secret`,
            body: { name: input["name"], value: input["value"], scope: input["scope"], projectID: input["projectID"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      experimentalRemove: (input: SecretExperimentalRemoveInput, requestOptions?: RequestOptions) =>
        request<SecretExperimentalRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/secret/${encodeURIComponent(input.secretID)}`,
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      experimentalRemoveByName: (input: SecretExperimentalRemoveByNameInput, requestOptions?: RequestOptions) =>
        request<SecretExperimentalRemoveByNameOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/secret`,
            query: { name: input["name"], scope: input["scope"], projectID: input["projectID"] },
            successStatus: 204,
            declaredStatuses: [400, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    push: {
      get: (requestOptions?: RequestOptions) =>
        request<PushGetOutput>(
          {
            method: "GET",
            path: `/api/experimental/push`,
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      deviceRegister: (input: PushDeviceRegisterInput, requestOptions?: RequestOptions) =>
        request<PushDeviceRegisterOutput>(
          {
            method: "POST",
            path: `/api/experimental/push/device`,
            body: {
              id: input["id"],
              platform: input["platform"],
              token: input["token"],
              endpoint: input["endpoint"],
              callbackURL: input["callbackURL"],
              expiresAt: input["expiresAt"],
              publicKey: input["publicKey"],
              settings: input["settings"],
              name: input["name"],
            },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ),
      deviceRegisterUpstream: (input: PushDeviceRegisterUpstreamInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: PushDeviceRegisterUpstreamOutput }>(
          {
            method: "PUT",
            path: `/api/experimental/push/device/${encodeURIComponent(input.deviceID)}`,
            body: {
              callbackURL: input["callbackURL"],
              expiresAt: input["expiresAt"],
              publicKey: input["publicKey"],
              platform: input["platform"],
              name: input["name"],
              settings: input["settings"],
            },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      deviceUpdate: (input: PushDeviceUpdateInput, requestOptions?: RequestOptions) =>
        request<PushDeviceUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/experimental/push/device/${encodeURIComponent(input.deviceID)}`,
            body: {
              token: input["token"],
              endpoint: input["endpoint"],
              name: input["name"],
              platform: input["platform"],
              paused: input["paused"],
              settings: input["settings"],
            },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      deviceRemove: (input: PushDeviceRemoveInput, requestOptions?: RequestOptions) =>
        request<PushDeviceRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/push/device/${encodeURIComponent(input.deviceID)}`,
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      deviceSessionSet: (input: PushDeviceSessionSetInput, requestOptions?: RequestOptions) =>
        request<PushDeviceSessionSetOutput>(
          {
            method: "PUT",
            path: `/api/experimental/push/device/${encodeURIComponent(input.deviceID)}/session/${encodeURIComponent(input.sessionID)}`,
            body: { level: input["level"], until: input["until"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      deviceSessionRemove: (input: PushDeviceSessionRemoveInput, requestOptions?: RequestOptions) =>
        request<PushDeviceSessionRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/push/device/${encodeURIComponent(input.deviceID)}/session/${encodeURIComponent(input.sessionID)}`,
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      sessionSet: (input: PushSessionSetInput, requestOptions?: RequestOptions) =>
        request<PushSessionSetOutput>(
          {
            method: "PUT",
            path: `/api/experimental/push/session/${encodeURIComponent(input.sessionID)}`,
            body: { level: input["level"], until: input["until"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      sessionRemove: (input: PushSessionRemoveInput, requestOptions?: RequestOptions) =>
        request<PushSessionRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/push/session/${encodeURIComponent(input.sessionID)}`,
            successStatus: 204,
            declaredStatuses: [401, 400],
            empty: true,
          },
          requestOptions,
        ),
      settingsSet: (input: PushSettingsSetInput, requestOptions?: RequestOptions) =>
        request<PushSettingsSetOutput>(
          {
            method: "PUT",
            path: `/api/experimental/push/settings`,
            body: { paused: input["paused"], until: input["until"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
    },
    generate: {
      transcription: (input: GenerateTranscriptionInput, requestOptions?: RequestOptions) =>
        request<GenerateTranscriptionOutput>(
          {
            method: "POST",
            path: `/api/experimental/generate/transcription`,
            body: {
              audio: input["audio"],
              model: input["model"],
              language: input["language"],
              prompt: input["prompt"],
            },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      speech: (input: GenerateSpeechInput, requestOptions?: RequestOptions) =>
        request<GenerateSpeechOutput>(
          {
            method: "POST",
            path: `/api/experimental/generate/speech`,
            body: {
              text: input["text"],
              model: input["model"],
              voice: input["voice"],
              format: input["format"],
              speed: input["speed"],
            },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      image: (input: GenerateImageInput, requestOptions?: RequestOptions) =>
        request<GenerateImageOutput>(
          {
            method: "POST",
            path: `/api/experimental/generate/image`,
            body: {
              model: input["model"],
              prompt: input["prompt"],
              images: input["images"],
              n: input["n"],
              aspect: input["aspect"],
              resolution: input["resolution"],
            },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      textLegacy: (input: GenerateTextLegacyInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: GenerateTextLegacyOutput }>(
          {
            method: "POST",
            path: `/api/experimental/generate`,
            body: { prompt: input["prompt"], model: input["model"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      text: (input: GenerateTextInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: GenerateTextOutput }>(
          {
            method: "POST",
            path: `/api/experimental/generate/text`,
            body: { prompt: input["prompt"], model: input["model"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      decisions: (input: GenerateDecisionsInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: GenerateDecisionsOutput }>(
          {
            method: "POST",
            path: `/api/experimental/generate/decisions`,
            body: { model: input["model"], input: input["input"], questions: input["questions"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      create: (input: GenerateCreateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: GenerateCreateOutput }>(
          {
            method: "POST",
            path: `/api/experimental/generate/video`,
            body: {
              model: input["model"],
              prompt: input["prompt"],
              start: input["start"],
              end: input["end"],
              references: input["references"],
              duration: input["duration"],
              aspect: input["aspect"],
              resolution: input["resolution"],
              sound: input["sound"],
            },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      get: (input: GenerateGetInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: GenerateGetOutput }>(
          {
            method: "GET",
            path: `/api/experimental/generate/video/${encodeURIComponent(input.id)}`,
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
    },
    config: {
      get: (input?: ConfigGetInput, requestOptions?: RequestOptions) =>
        request<ConfigGetOutput>(
          {
            method: "GET",
            path: `/api/config`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      shells: (requestOptions?: RequestOptions) =>
        request<ConfigShellsOutput>(
          { method: "GET", path: `/api/config/shell`, successStatus: 200, declaredStatuses: [401, 400], empty: false },
          requestOptions,
        ),
      update: (input?: ConfigUpdateInput, requestOptions?: RequestOptions) =>
        request<ConfigUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/config`,
            query: { location: input?.["location"] },
            body: {
              $schema: input?.["$schema"],
              shell: input?.["shell"],
              model: input?.["model"],
              small_model: input?.["small_model"],
              default_agent: input?.["default_agent"],
              subagent_models: input?.["subagent_models"],
              stack: input?.["stack"],
              autoupdate: input?.["autoupdate"],
              share: input?.["share"],
              autoshare: input?.["autoshare"],
              channel: input?.["channel"],
              enterprise: input?.["enterprise"],
              username: input?.["username"],
              timezone: input?.["timezone"],
              automations: input?.["automations"],
              permissions: input?.["permissions"],
              permission: input?.["permission"],
              policies: input?.["policies"],
              agents: input?.["agents"],
              agent: input?.["agent"],
              mode: input?.["mode"],
              snapshots: input?.["snapshots"],
              snapshot: input?.["snapshot"],
              watcher: input?.["watcher"],
              formatter: input?.["formatter"],
              lsp: input?.["lsp"],
              attachments: input?.["attachments"],
              attachment: input?.["attachment"],
              tool_output: input?.["tool_output"],
              mcp: input?.["mcp"],
              compaction: input?.["compaction"],
              session: input?.["session"],
              skills: input?.["skills"],
              commands: input?.["commands"],
              command: input?.["command"],
              instructions: input?.["instructions"],
              references: input?.["references"],
              reference: input?.["reference"],
              plugins: input?.["plugins"],
              plugin: input?.["plugin"],
              experimental: input?.["experimental"],
              providers: input?.["providers"],
              provider: input?.["provider"],
              disabled_providers: input?.["disabled_providers"],
              enabled_providers: input?.["enabled_providers"],
              localModels: input?.["localModels"],
              freeModel: input?.["freeModel"],
              router: input?.["router"],
              update: input?.["update"],
            },
            successStatus: 204,
            declaredStatuses: [400, 503, 401],
            empty: true,
          },
          requestOptions,
        ),
    },
    experimental: {
      sessionLog: (
        input: ExperimentalSessionLogInput,
        requestOptions?: RequestOptions,
      ): AsyncIterable<ExperimentalSessionLogOutput> =>
        sse<ExperimentalSessionLogOutput>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/log`,
            query: { after: input["after"], follow: input["follow"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      sessionAssets: (input: ExperimentalSessionAssetsInput, requestOptions?: RequestOptions) =>
        request<ExperimentalSessionAssetsOutput>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/asset`,
            query: {
              type: input["type"],
              hash: input["hash"],
              order: input["order"],
              counts: input["counts"],
              source: input["source"],
              messageID: input["messageID"],
              distinct: input["distinct"],
              limit: input["limit"],
              cursor: input["cursor"],
            },
            successStatus: 200,
            declaredStatuses: [404, 503, 401, 400],
            empty: false,
          },
          requestOptions,
        ),
      fileWrite: (input: ExperimentalFileWriteInput, requestOptions?: RequestOptions) =>
        request<ExperimentalFileWriteOutput>(
          {
            method: "POST",
            path: `/api/experimental/fs/write`,
            query: { location: input["location"], path: input["path"] },
            body: { content: input["content"] },
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      wellknown: (input: ExperimentalWellknownInput, requestOptions?: RequestOptions) =>
        request<ExperimentalWellknownOutput>(
          {
            method: "POST",
            path: `/api/experimental/integration/wellknown`,
            query: { location: input["location"] },
            body: { url: input["url"] },
            successStatus: 204,
            declaredStatuses: [400, 503, 401],
            empty: true,
          },
          requestOptions,
        ),
      migrationStatus: (requestOptions?: RequestOptions) =>
        request<ExperimentalMigrationStatusOutput>(
          {
            method: "GET",
            path: `/api/experimental/migration/v1`,
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      configUpdate: (input?: ExperimentalConfigUpdateInput, requestOptions?: RequestOptions) =>
        request<ExperimentalConfigUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/experimental/config`,
            body: {
              $schema: input?.["$schema"],
              shell: input?.["shell"],
              model: input?.["model"],
              small_model: input?.["small_model"],
              default_agent: input?.["default_agent"],
              subagent_models: input?.["subagent_models"],
              stack: input?.["stack"],
              autoupdate: input?.["autoupdate"],
              share: input?.["share"],
              autoshare: input?.["autoshare"],
              channel: input?.["channel"],
              enterprise: input?.["enterprise"],
              username: input?.["username"],
              timezone: input?.["timezone"],
              automations: input?.["automations"],
              permissions: input?.["permissions"],
              permission: input?.["permission"],
              policies: input?.["policies"],
              agents: input?.["agents"],
              agent: input?.["agent"],
              mode: input?.["mode"],
              snapshots: input?.["snapshots"],
              snapshot: input?.["snapshot"],
              watcher: input?.["watcher"],
              formatter: input?.["formatter"],
              lsp: input?.["lsp"],
              attachments: input?.["attachments"],
              attachment: input?.["attachment"],
              tool_output: input?.["tool_output"],
              mcp: input?.["mcp"],
              compaction: input?.["compaction"],
              session: input?.["session"],
              skills: input?.["skills"],
              commands: input?.["commands"],
              command: input?.["command"],
              instructions: input?.["instructions"],
              references: input?.["references"],
              reference: input?.["reference"],
              plugins: input?.["plugins"],
              plugin: input?.["plugin"],
              experimental: input?.["experimental"],
              providers: input?.["providers"],
              provider: input?.["provider"],
              disabled_providers: input?.["disabled_providers"],
              enabled_providers: input?.["enabled_providers"],
              localModels: input?.["localModels"],
              freeModel: input?.["freeModel"],
              router: input?.["router"],
              update: input?.["update"],
            },
            successStatus: 204,
            declaredStatuses: [400, 503, 401],
            empty: true,
          },
          requestOptions,
        ),
      flagGet: (input?: ExperimentalFlagGetInput, requestOptions?: RequestOptions) =>
        request<ExperimentalFlagGetOutput>(
          {
            method: "GET",
            path: `/api/experimental/flag`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      sessionInstructionsList: (input: ExperimentalSessionInstructionsListInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalSessionInstructionsListOutput }>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/instructions/entries`,
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      sessionInstructionsSet: (input: ExperimentalSessionInstructionsSetInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalSessionInstructionsSetOutput }>(
          {
            method: "PUT",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/instructions/entries/${encodeURIComponent(input.key)}`,
            body: { value: input["value"] },
            successStatus: 200,
            declaredStatuses: [400, 404, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      sessionInstructionsRemove: (input: ExperimentalSessionInstructionsRemoveInput, requestOptions?: RequestOptions) =>
        request<ExperimentalSessionInstructionsRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/instructions/entries/${encodeURIComponent(input.key)}`,
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      sessionContextUsage: (input: ExperimentalSessionContextUsageInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalSessionContextUsageOutput }>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/context/usage`,
            query: { topItems: input["topItems"], includeText: input["includeText"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      sessionContextRaw: (input: ExperimentalSessionContextRawInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalSessionContextRawOutput }>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/context/raw`,
            query: { includePrompt: input["includePrompt"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      sessionSkill: (input: ExperimentalSessionSkillInput, requestOptions?: RequestOptions) =>
        request<ExperimentalSessionSkillOutput>(
          {
            method: "POST",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/skill`,
            body: { id: input["id"], resume: input["resume"] },
            successStatus: 204,
            declaredStatuses: [404, 400, 401],
            empty: true,
          },
          requestOptions,
        ),
      blobList: (requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalBlobListOutput }>(
          {
            method: "GET",
            path: `/api/experimental/blob`,
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      blobGet: (input: ExperimentalBlobGetInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalBlobGetOutput }>(
          {
            method: "GET",
            path: `/api/experimental/blob/${encodeURIComponent(input.blobID)}`,
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      blobCreate: (input: ExperimentalBlobCreateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalBlobCreateOutput }>(
          {
            method: "POST",
            path: `/api/experimental/blob`,
            body: { mime: input["mime"], data: input["data"], name: input["name"] },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      blobUpdate: (input: ExperimentalBlobUpdateInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalBlobUpdateOutput }>(
          {
            method: "PATCH",
            path: `/api/experimental/blob/${encodeURIComponent(input.blobID)}`,
            body: { mime: input["mime"], name: input["name"] },
            successStatus: 200,
            declaredStatuses: [404, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      blobRemove: (input: ExperimentalBlobRemoveInput, requestOptions?: RequestOptions) =>
        request<ExperimentalBlobRemoveOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/blob/${encodeURIComponent(input.blobID)}`,
            successStatus: 204,
            declaredStatuses: [404, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      scratch: (requestOptions?: RequestOptions) =>
        request<ExperimentalScratchOutput>(
          {
            method: "POST",
            path: `/api/experimental/location/scratch`,
            successStatus: 200,
            declaredStatuses: [400, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      stats: (input?: ExperimentalStatsInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalStatsOutput }>(
          {
            method: "GET",
            path: `/api/experimental/session/stats`,
            query: {
              from: input?.["from"],
              to: input?.["to"],
              project: input?.["project"],
              timezone: input?.["timezone"],
              tools: input?.["tools"],
            },
            successStatus: 200,
            declaredStatuses: [400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      import: (input: ExperimentalImportInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalImportOutput }>(
          {
            method: "POST",
            path: `/api/experimental/session/import`,
            body: { info: input["info"], messages: input["messages"], location: input["location"] },
            successStatus: 200,
            declaredStatuses: [409, 400, 401],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      export: (input: ExperimentalExportInput, requestOptions?: RequestOptions) =>
        request<{ readonly data: ExperimentalExportOutput }>(
          {
            method: "GET",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/export`,
            query: { sanitize: input["sanitize"] },
            successStatus: 200,
            declaredStatuses: [404, 500, 401, 400],
            empty: false,
          },
          requestOptions,
        ).then((value) => value.data),
      wait: (input: ExperimentalWaitInput, requestOptions?: RequestOptions) =>
        request<ExperimentalWaitOutput>(
          {
            method: "POST",
            path: `/api/experimental/session/${encodeURIComponent(input.sessionID)}/wait`,
            successStatus: 204,
            declaredStatuses: [404, 503, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
      list: (input?: ExperimentalListInput, requestOptions?: RequestOptions) =>
        request<ExperimentalListOutput>(
          {
            method: "GET",
            path: `/api/experimental/artifacts`,
            query: { location: input?.["location"], sessionID: input?.["sessionID"], provider: input?.["provider"] },
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      create: (input: ExperimentalCreateInput, requestOptions?: RequestOptions) =>
        request<ExperimentalCreateOutput>(
          {
            method: "POST",
            path: `/api/experimental/artifacts`,
            query: { location: input["location"] },
            body: {
              title: input["title"],
              files: input["files"],
              entry: input["entry"],
              provider: input["provider"],
              visibility: input["visibility"],
              sessionID: input["sessionID"],
            },
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      providers: (input?: ExperimentalProvidersInput, requestOptions?: RequestOptions) =>
        request<ExperimentalProvidersOutput>(
          {
            method: "GET",
            path: `/api/experimental/artifacts/providers`,
            query: { location: input?.["location"] },
            successStatus: 200,
            declaredStatuses: [401, 400],
            empty: false,
          },
          requestOptions,
        ),
      get: (input: ExperimentalGetInput, requestOptions?: RequestOptions) =>
        request<ExperimentalGetOutput>(
          {
            method: "GET",
            path: `/api/experimental/artifacts/${encodeURIComponent(input.artifactID)}`,
            query: { location: input["location"] },
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      update: (input: ExperimentalUpdateInput, requestOptions?: RequestOptions) =>
        request<ExperimentalUpdateOutput>(
          {
            method: "PATCH",
            path: `/api/experimental/artifacts/${encodeURIComponent(input.artifactID)}`,
            query: { location: input["location"] },
            body: {
              title: input["title"],
              files: input["files"],
              entry: input["entry"],
              visibility: input["visibility"],
              sessionID: input["sessionID"],
            },
            successStatus: 200,
            declaredStatuses: [400, 404, 503, 401],
            empty: false,
          },
          requestOptions,
        ),
      delete: (input: ExperimentalDeleteInput, requestOptions?: RequestOptions) =>
        request<ExperimentalDeleteOutput>(
          {
            method: "DELETE",
            path: `/api/experimental/artifacts/${encodeURIComponent(input.artifactID)}`,
            query: { location: input["location"] },
            successStatus: 204,
            declaredStatuses: [404, 503, 401, 400],
            empty: true,
          },
          requestOptions,
        ),
    },
  }
}

function appendQuery(params: URLSearchParams, key: string, value: unknown): void {
  if (value === undefined || value === null) return
  if (Array.isArray(value)) {
    for (const item of value) appendQuery(params, key, item)
    return
  }
  if (typeof value === "object") {
    for (const [child, item] of Object.entries(value)) appendQuery(params, `${key}[${child}]`, item)
    return
  }
  params.append(key, String(value))
}

async function json(response: Response): Promise<unknown> {
  if (!isContentType(response, "application/json") && !response.headers.get("content-type")?.includes("+json")) {
    try {
      await response.body?.cancel()
    } catch {}
    throw new ClientError("UnsupportedContentType")
  }
  let text: string
  try {
    text = await response.text()
  } catch (cause) {
    throw new ClientError("Transport", { cause })
  }
  if (text === "") throw new ClientError("MalformedResponse")
  try {
    return JSON.parse(text)
  } catch (cause) {
    throw new ClientError("MalformedResponse", { cause })
  }
}

function isContentType(response: Response, expected: string) {
  return response.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() === expected
}
