import type { ServerConnectInput, LocationGetInput, AgentListInput, AgentListOutput, AgentGetInput, AgentGetOutput, PluginListInput, PluginListOutput, PluginGuiInput, PluginGuiOutput, PluginCheckInput, PluginCheckOutput, PluginUpdateInput, SessionListInput, SessionCreateInput, SessionGetInput, SessionRemoveInput, SessionForkInput, SessionSwitchAgentInput, SessionSwitchModelInput, SessionUpdateInput, SessionMoveInput, SessionPromptInput, SessionCommandInput, SessionSyntheticInput, SessionShellInput, SessionCompactInput, SessionRevertStageInput, SessionRevertClearInput, SessionRevertCommitInput, SessionContextInput, SessionDiffInput, SessionInboxListInput, SessionInboxCancelInput, SessionInboxUpdateInput, SessionGenerateInput, SessionInterruptInput, SessionBackgroundInput, SessionMessageGetInput, SessionFormListInput, SessionFormCreateInput, SessionFormGetInput, SessionFormReplyInput, SessionFormCancelInput, SessionEnvironmentInput, SessionViewInput, ExperimentalSessionStatsInput, ExperimentalSessionImportInput, ExperimentalSessionExportInput, ExperimentalSessionSkillInput, ExperimentalSessionWaitInput, ExperimentalSessionInstructionsEntryListInput, ExperimentalSessionInstructionsEntryPutInput, ExperimentalSessionInstructionsEntryRemoveInput, ExperimentalSessionLogInput, MessageListInput, ModelListInput, ModelListOutput, ModelDefaultInput, ModelDefaultOutput, ExperimentalGenerateTextInput, ExperimentalGenerateImageInput, ExperimentalGenerateDecisionsInput, ExperimentalVoiceSessionInput, ProviderListInput, ProviderListOutput, ProviderGetInput, ProviderGetOutput, IntegrationListInput, IntegrationListOutput, IntegrationGetInput, IntegrationGetOutput, IntegrationConnectKeyInput, IntegrationConnectExternalInput, IntegrationOauthConnectInput, IntegrationOauthConnectOutput, IntegrationOauthStatusInput, IntegrationOauthStatusOutput, IntegrationOauthCompleteInput, IntegrationOauthCancelInput, IntegrationCommandConnectInput, IntegrationCommandConnectOutput, IntegrationCommandStatusInput, IntegrationCommandStatusOutput, IntegrationCommandCancelInput, ExperimentalIntegrationWellknownAddInput, McpListInput, McpListOutput, McpResourceCatalogInput, McpResourceCatalogOutput, ExperimentalMcpAddInput, ExperimentalMcpRemoveInput, ExperimentalMcpConnectInput, ExperimentalMcpDisconnectInput, ExperimentalMcpClientTokenInput, ExperimentalMcpClientTokenOutput, CredentialCreateInput, CredentialUpdateInput, CredentialActivateInput, CredentialRemoveInput, ProjectListInput, ProjectListOutput, ProjectUpdateInput, FormListInput, FormListOutput, PermissionRequestListInput, PermissionRequestListOutput, PermissionSavedListInput, PermissionSavedUpdateInput, PermissionSavedRemoveInput, PermissionCreateInput, PermissionListInput, PermissionGetInput, PermissionReplyInput, FileReadInput, FileReadOutput, FileListInput, FileListOutput, FileFindInput, FileFindOutput, ExperimentalFileWriteInput, ExperimentalFileWriteOutput, ExperimentalFileWatchInput, ExperimentalFileUnwatchInput, CommandListInput, CommandListOutput, SkillListInput, SkillListOutput, RpcCallInput, EventSubscribeInput, PtyListInput, PtyListOutput, PtyCreateInput, PtyCreateOutput, PtyGetInput, PtyGetOutput, PtyUpdateInput, PtyUpdateOutput, PtyRemoveInput, PtyConnectTokenInput, PtyConnectTokenOutput, ExperimentalPersistentPtyReadInput, ExperimentalPersistentPtyListInput, ExperimentalPersistentPtyCreateInput, ExperimentalPersistentPtyHandoffOutput, ExperimentalPersistentPtyGetInput, ExperimentalPersistentPtyUpdateInput, ExperimentalPersistentPtySnapshotInput, ExperimentalPersistentPtyRemoveInput, ExperimentalPersistentPtyConnectTokenInput, ExperimentalMediaGetInput, ExperimentalMediaGetOutput, ExperimentalScheduleCreateInput, ExperimentalScheduleListInput, ExperimentalScheduleGetInput, ExperimentalSchedulePauseInput, ExperimentalScheduleResumeInput, ExperimentalScheduleDeleteInput, ExperimentalArtifactsProvidersInput, ExperimentalArtifactsProvidersOutput, ExperimentalArtifactsListInput, ExperimentalArtifactsListOutput, ExperimentalArtifactsCreateInput, ExperimentalArtifactsCreateOutput, ExperimentalArtifactsGetInput, ExperimentalArtifactsGetOutput, ExperimentalArtifactsUpdateInput, ExperimentalArtifactsUpdateOutput, ExperimentalArtifactsDeleteInput, ExperimentalArtifactsViewInput, ExperimentalArtifactsViewOutput, ExperimentalJobListInput, ShellListInput, ShellListOutput, ShellCreateInput, ShellCreateOutput, ShellGetInput, ShellGetOutput, ShellOutputInput, ShellOutputOutput, ShellRemoveInput, ReferenceListInput, ReferenceListOutput, WorktreeListInput, WorktreeCreateInput, WorktreeRemoveInput, WorktreeRefreshInput, VcsInitInput, VcsGetInput, VcsGetOutput, VcsBaseInput, VcsBaseOutput, VcsStatusInput, VcsStatusOutput, VcsBranchListInput, VcsBranchListOutput, VcsDiffInput, VcsDiffOutput, DebugHeapDumpInput, DebugHeapDumpOutput, DebugLocationListOutput, DebugLocationEvictInput, ExperimentalMigrationV1StatusOutput, WebsearchProvidersInput, WebsearchProvidersOutput, WebsearchQueryInput, WebsearchQueryOutput, ExperimentalUsageLimitsInput, ExperimentalUsageLimitsOutput, ConfigGetInput, ConfigGetOutput, ConfigShellsOutput, ExperimentalConfigUpdateInput } from "./types.js";
export interface ClientOptions {
    readonly baseUrl: string;
    readonly fetch?: typeof globalThis.fetch;
    readonly headers?: RequestInit["headers"];
}
export interface RequestOptions {
    readonly signal?: AbortSignal;
    readonly headers?: RequestInit["headers"];
    /** Reports every chunk a streaming response receives, including keepalive comments that yield no event. */
    readonly onActivity?: () => void;
}
export declare function make(options: ClientOptions): {
    server: {
        info: (requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").ServerInfo>;
        pair: (requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PairingCode>;
        connect: (input: ServerConnectInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PairingSession>;
    };
    location: {
        get: (input?: LocationGetInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").LocationPublicInfo>;
        reload: (requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
    agent: {
        list: (input?: AgentListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<AgentListOutput>;
        get: (input: AgentGetInput, requestOptions?: RequestOptions | undefined) => Promise<AgentGetOutput>;
    };
    plugin: {
        list: (input?: PluginListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<PluginListOutput>;
        gui: (input: PluginGuiInput, requestOptions?: RequestOptions | undefined) => Promise<PluginGuiOutput>;
        check: (input?: PluginCheckInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<PluginCheckOutput>;
        update: (input: PluginUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
    experimental: {
        session: {
            stats: (input?: ExperimentalSessionStatsInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionStatsInfo>;
            import: (input: ExperimentalSessionImportInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInfo>;
            export: (input: ExperimentalSessionExportInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionTransferData>;
            skill: (input: ExperimentalSessionSkillInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            wait: (input: ExperimentalSessionWaitInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            instructions: {
                entry: {
                    list: (input: ExperimentalSessionInstructionsEntryListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").InstructionEntryInfo[]>;
                    put: (input: ExperimentalSessionInstructionsEntryPutInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
                    remove: (input: ExperimentalSessionInstructionsEntryRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
                };
            };
            log: (input: ExperimentalSessionLogInput, requestOptions?: RequestOptions | undefined) => AsyncIterable<import("./types.js").SessionLogItem>;
        };
        generate: {
            text: (input: ExperimentalGenerateTextInput, requestOptions?: RequestOptions | undefined) => Promise<{
                text: string;
            }>;
            image: (input: ExperimentalGenerateImageInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").GenerateImageResult>;
            decisions: (input: ExperimentalGenerateDecisionsInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").GenerateDecisionResult>;
        };
        voice: {
            models: (requestOptions?: RequestOptions | undefined) => Promise<{
                models: import("./types.js").VoiceModel[];
                default?: string | undefined;
            }>;
            session: (input: ExperimentalVoiceSessionInput, requestOptions?: RequestOptions | undefined) => Promise<{
                transport: import("./types.js").VoiceTransport;
            }>;
        };
        integration: {
            wellknown: {
                add: (input: ExperimentalIntegrationWellknownAddInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            };
        };
        mcp: {
            add: (input: ExperimentalMcpAddInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            remove: (input: ExperimentalMcpRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            connect: (input: ExperimentalMcpConnectInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            disconnect: (input: ExperimentalMcpDisconnectInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            client: {
                token: (input: ExperimentalMcpClientTokenInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalMcpClientTokenOutput>;
            };
        };
        file: {
            write: (input: ExperimentalFileWriteInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalFileWriteOutput>;
            watch: (input: ExperimentalFileWatchInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            unwatch: (input: ExperimentalFileUnwatchInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        persistentPty: {
            read: (input: ExperimentalPersistentPtyReadInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PersistentPtyReadResult | null>;
            list: (input: ExperimentalPersistentPtyListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PersistentPtyInfo[]>;
            create: (input: ExperimentalPersistentPtyCreateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PersistentPtyInfo>;
            shutdown: (requestOptions?: RequestOptions | undefined) => Promise<void>;
            handoff: (requestOptions?: RequestOptions | undefined) => Promise<ExperimentalPersistentPtyHandoffOutput>;
            get: (input: ExperimentalPersistentPtyGetInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PersistentPtyInfo>;
            update: (input: ExperimentalPersistentPtyUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PersistentPtyInfo>;
            snapshot: (input: ExperimentalPersistentPtySnapshotInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PersistentPtySnapshot>;
            remove: (input: ExperimentalPersistentPtyRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            connectToken: (input: ExperimentalPersistentPtyConnectTokenInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PtyTicketConnectToken>;
        };
        media: {
            get: (input: ExperimentalMediaGetInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalMediaGetOutput>;
        };
        schedule: {
            create: (input: ExperimentalScheduleCreateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").ScheduleInfo>;
            list: (input: ExperimentalScheduleListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").ScheduleInfo[]>;
            get: (input: ExperimentalScheduleGetInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").ScheduleInfo>;
            pause: (input: ExperimentalSchedulePauseInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").ScheduleInfo>;
            resume: (input: ExperimentalScheduleResumeInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").ScheduleInfo>;
            delete: (input: ExperimentalScheduleDeleteInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        artifacts: {
            providers: (input?: ExperimentalArtifactsProvidersInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalArtifactsProvidersOutput>;
            list: (input?: ExperimentalArtifactsListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalArtifactsListOutput>;
            create: (input: ExperimentalArtifactsCreateInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalArtifactsCreateOutput>;
            get: (input: ExperimentalArtifactsGetInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalArtifactsGetOutput>;
            update: (input: ExperimentalArtifactsUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalArtifactsUpdateOutput>;
            delete: (input: ExperimentalArtifactsDeleteInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            view: (input: ExperimentalArtifactsViewInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalArtifactsViewOutput>;
        };
        job: {
            list: (input?: ExperimentalJobListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").JobInfo[]>;
        };
        migration: {
            v1: {
                status: (requestOptions?: RequestOptions | undefined) => Promise<ExperimentalMigrationV1StatusOutput>;
            };
        };
        usage: {
            limits: (input?: ExperimentalUsageLimitsInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalUsageLimitsOutput>;
        };
        config: {
            update: (input: ExperimentalConfigUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
    };
    message: {
        list: (input: MessageListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionMessagesResponse>;
    };
    model: {
        list: (input?: ModelListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ModelListOutput>;
        default: (input?: ModelDefaultInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ModelDefaultOutput>;
    };
    provider: {
        list: (input?: ProviderListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ProviderListOutput>;
        get: (input: ProviderGetInput, requestOptions?: RequestOptions | undefined) => Promise<ProviderGetOutput>;
    };
    credential: {
        list: (requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").CredentialEntry[]>;
        create: (input: CredentialCreateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").CredentialEntry>;
        update: (input: CredentialUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        activate: (input: CredentialActivateInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        remove: (input: CredentialRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
    project: {
        list: (input?: ProjectListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ProjectListOutput>;
        update: (input: ProjectUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").Project>;
    };
    form: {
        list: (input?: FormListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<FormListOutput>;
    };
    permission: {
        request: {
            list: (input?: PermissionRequestListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<PermissionRequestListOutput>;
        };
        saved: {
            list: (input?: PermissionSavedListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PermissionSavedInfo[]>;
            update: (input: PermissionSavedUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PermissionSavedInfo>;
            remove: (input: PermissionSavedRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        create: (input: PermissionCreateInput, requestOptions?: RequestOptions | undefined) => Promise<{
            id: string;
            effect: import("./types.js").PermissionEffect;
        }>;
        list: (input: PermissionListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PermissionRequest[]>;
        get: (input: PermissionGetInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").PermissionRequest>;
        reply: (input: PermissionReplyInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
    command: {
        list: (input?: CommandListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<CommandListOutput>;
    };
    skill: {
        list: (input?: SkillListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<SkillListOutput>;
    };
    rpc: {
        call: (input: RpcCallInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").RpcOutput>;
    };
    event: {
        subscribe: (input?: EventSubscribeInput | undefined, requestOptions?: RequestOptions | undefined) => AsyncIterable<import("./types.js").V2Event>;
    };
    pty: {
        list: (input?: PtyListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<PtyListOutput>;
        create: (input?: PtyCreateInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<PtyCreateOutput>;
        get: (input: PtyGetInput, requestOptions?: RequestOptions | undefined) => Promise<PtyGetOutput>;
        update: (input: PtyUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<PtyUpdateOutput>;
        remove: (input: PtyRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        connect: {
            token: (input: PtyConnectTokenInput, requestOptions?: RequestOptions | undefined) => Promise<PtyConnectTokenOutput>;
        };
    };
    shell: {
        list: (input?: ShellListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ShellListOutput>;
        create: (input: ShellCreateInput, requestOptions?: RequestOptions | undefined) => Promise<ShellCreateOutput>;
        get: (input: ShellGetInput, requestOptions?: RequestOptions | undefined) => Promise<ShellGetOutput>;
        output: (input: ShellOutputInput, requestOptions?: RequestOptions | undefined) => Promise<ShellOutputOutput>;
        remove: (input: ShellRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
    reference: {
        list: (input?: ReferenceListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ReferenceListOutput>;
    };
    worktree: {
        list: (input: WorktreeListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").WorktreeList>;
        create: (input: WorktreeCreateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").WorktreeInfo>;
        remove: (input: WorktreeRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        refresh: (input: WorktreeRefreshInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
    vcs: {
        init: (input?: VcsInitInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<void>;
        get: (input?: VcsGetInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<VcsGetOutput>;
        base: (input?: VcsBaseInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<VcsBaseOutput>;
        status: (input?: VcsStatusInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<VcsStatusOutput>;
        branch: {
            list: (input?: VcsBranchListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<VcsBranchListOutput>;
        };
        diff: (input: VcsDiffInput, requestOptions?: RequestOptions | undefined) => Promise<VcsDiffOutput>;
    };
    debug: {
        heapDump: (input?: DebugHeapDumpInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<DebugHeapDumpOutput>;
        location: {
            list: (requestOptions?: RequestOptions | undefined) => Promise<DebugLocationListOutput>;
            evict: (input?: DebugLocationEvictInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
    };
    websearch: {
        providers: (input?: WebsearchProvidersInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<WebsearchProvidersOutput>;
        query: (input: WebsearchQueryInput, requestOptions?: RequestOptions | undefined) => Promise<WebsearchQueryOutput>;
    };
    session: {
        list: (input?: SessionListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionsResponse>;
        create: (input?: SessionCreateInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInfo>;
        active: (requestOptions?: RequestOptions | undefined) => Promise<{
            [x: string]: import("./types.js").SessionActive;
        }>;
        get: (input: SessionGetInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInfo>;
        remove: (input: SessionRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        fork: (input: SessionForkInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInfo>;
        switchAgent: (input: SessionSwitchAgentInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        switchModel: (input: SessionSwitchModelInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        update: (input: SessionUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        move: (input: SessionMoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        prompt: (input: SessionPromptInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInboxUser>;
        command: (input: SessionCommandInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        synthetic: (input: SessionSyntheticInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInboxSynthetic>;
        shell: (input: SessionShellInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        compact: (input: SessionCompactInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInboxCompaction>;
        revert: {
            stage: (input: SessionRevertStageInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionRevert>;
            clear: (input: SessionRevertClearInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            commit: (input: SessionRevertCommitInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        context: (input: SessionContextInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionMessageInfo[]>;
        diff: (input: SessionDiffInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").FileDiffInfo[]>;
        inbox: {
            list: (input: SessionInboxListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInboxInfo[]>;
            cancel: (input: SessionInboxCancelInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            update: (input: SessionInboxUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        generate: (input: SessionGenerateInput, requestOptions?: RequestOptions | undefined) => Promise<{
            text: string;
            tokens: import("./types.js").TokenUsageInfo;
            cost: number;
        }>;
        interrupt: (input: SessionInterruptInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInterruptResponse>;
        background: (input: SessionBackgroundInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        message: {
            get: (input: SessionMessageGetInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionMessageAgentSelected | import("./types.js").SessionMessageAssistant | import("./types.js").SessionMessageCompactionCompleted | import("./types.js").SessionMessageCompactionFailed | import("./types.js").SessionMessageCompactionRunning | import("./types.js").SessionMessageIdle | import("./types.js").SessionMessageLocationSwitched | import("./types.js").SessionMessageModelSelected | import("./types.js").SessionMessageShell | import("./types.js").SessionMessageSkill | import("./types.js").SessionMessageSynthetic | import("./types.js").SessionMessageSystem | import("./types.js").SessionMessageUser>;
        };
        form: {
            list: (input: SessionFormListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").FormInfo[]>;
            create: (input: SessionFormCreateInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").FormInfo>;
            get: (input: SessionFormGetInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").FormDetail>;
            reply: (input: SessionFormReplyInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            cancel: (input: SessionFormCancelInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        environment: (input: SessionEnvironmentInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        view: (input: SessionViewInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.session.stats`. Removed in the next minor. */
        stats: (input?: ExperimentalSessionStatsInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionStatsInfo>;
        /** @deprecated Use `client.experimental.session.import`. Removed in the next minor. */
        import: (input: ExperimentalSessionImportInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionInfo>;
        /** @deprecated Use `client.experimental.session.export`. Removed in the next minor. */
        export: (input: ExperimentalSessionExportInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").SessionTransferData>;
        /** @deprecated Use `client.experimental.session.skill`. Removed in the next minor. */
        skill: (input: ExperimentalSessionSkillInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.session.wait`. Removed in the next minor. */
        wait: (input: ExperimentalSessionWaitInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.session.instructions`. Removed in the next minor. */
        instructions: {
            /** @deprecated Use `client.experimental.session.instructions.entry`. Removed in the next minor. */
            entry: {
                /** @deprecated Use `client.experimental.session.instructions.entry.list`. Removed in the next minor. */
                list: (input: ExperimentalSessionInstructionsEntryListInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").InstructionEntryInfo[]>;
                /** @deprecated Use `client.experimental.session.instructions.entry.put`. Removed in the next minor. */
                put: (input: ExperimentalSessionInstructionsEntryPutInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
                /** @deprecated Use `client.experimental.session.instructions.entry.remove`. Removed in the next minor. */
                remove: (input: ExperimentalSessionInstructionsEntryRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            };
        };
        /** @deprecated Use `client.experimental.session.log`. Removed in the next minor. */
        log: (input: ExperimentalSessionLogInput, requestOptions?: RequestOptions | undefined) => AsyncIterable<import("./types.js").SessionLogItem>;
    };
    /** @deprecated Use `client.experimental.generate`. Removed in the next minor. */
    generate: {
        /** @deprecated Use `client.experimental.generate.text`. Removed in the next minor. */
        text: (input: ExperimentalGenerateTextInput, requestOptions?: RequestOptions | undefined) => Promise<{
            text: string;
        }>;
        /** @deprecated Use `client.experimental.generate.image`. Removed in the next minor. */
        image: (input: ExperimentalGenerateImageInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").GenerateImageResult>;
        /** @deprecated Use `client.experimental.generate.decisions`. Removed in the next minor. */
        decisions: (input: ExperimentalGenerateDecisionsInput, requestOptions?: RequestOptions | undefined) => Promise<import("./types.js").GenerateDecisionResult>;
    };
    /** @deprecated Use `client.experimental.voice`. Removed in the next minor. */
    voice: {
        /** @deprecated Use `client.experimental.voice.models`. Removed in the next minor. */
        models: (requestOptions?: RequestOptions | undefined) => Promise<{
            models: import("./types.js").VoiceModel[];
            default?: string | undefined;
        }>;
        /** @deprecated Use `client.experimental.voice.session`. Removed in the next minor. */
        session: (input: ExperimentalVoiceSessionInput, requestOptions?: RequestOptions | undefined) => Promise<{
            transport: import("./types.js").VoiceTransport;
        }>;
    };
    integration: {
        list: (input?: IntegrationListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<IntegrationListOutput>;
        get: (input: IntegrationGetInput, requestOptions?: RequestOptions | undefined) => Promise<IntegrationGetOutput>;
        connect: {
            key: (input: IntegrationConnectKeyInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            external: (input: IntegrationConnectExternalInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        oauth: {
            connect: (input: IntegrationOauthConnectInput, requestOptions?: RequestOptions | undefined) => Promise<IntegrationOauthConnectOutput>;
            status: (input: IntegrationOauthStatusInput, requestOptions?: RequestOptions | undefined) => Promise<IntegrationOauthStatusOutput>;
            complete: (input: IntegrationOauthCompleteInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
            cancel: (input: IntegrationOauthCancelInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        command: {
            connect: (input: IntegrationCommandConnectInput, requestOptions?: RequestOptions | undefined) => Promise<IntegrationCommandConnectOutput>;
            status: (input: IntegrationCommandStatusInput, requestOptions?: RequestOptions | undefined) => Promise<IntegrationCommandStatusOutput>;
            cancel: (input: IntegrationCommandCancelInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
        /** @deprecated Use `client.experimental.integration.wellknown`. Removed in the next minor. */
        wellknown: {
            /** @deprecated Use `client.experimental.integration.wellknown.add`. Removed in the next minor. */
            add: (input: ExperimentalIntegrationWellknownAddInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        };
    };
    mcp: {
        list: (input?: McpListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<McpListOutput>;
        resource: {
            catalog: (input?: McpResourceCatalogInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<McpResourceCatalogOutput>;
        };
        /** @deprecated Use `client.experimental.mcp.add`. Removed in the next minor. */
        add: (input: ExperimentalMcpAddInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.mcp.remove`. Removed in the next minor. */
        remove: (input: ExperimentalMcpRemoveInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.mcp.connect`. Removed in the next minor. */
        connect: (input: ExperimentalMcpConnectInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.mcp.disconnect`. Removed in the next minor. */
        disconnect: (input: ExperimentalMcpDisconnectInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.mcp.client`. Removed in the next minor. */
        client: {
            /** @deprecated Use `client.experimental.mcp.client.token`. Removed in the next minor. */
            token: (input: ExperimentalMcpClientTokenInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalMcpClientTokenOutput>;
        };
    };
    file: {
        read: (input: FileReadInput, requestOptions?: RequestOptions | undefined) => Promise<FileReadOutput>;
        list: (input?: FileListInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<FileListOutput>;
        find: (input: FileFindInput, requestOptions?: RequestOptions | undefined) => Promise<FileFindOutput>;
        /** @deprecated Use `client.experimental.file.write`. Removed in the next minor. */
        write: (input: ExperimentalFileWriteInput, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalFileWriteOutput>;
        /** @deprecated Use `client.experimental.file.watch`. Removed in the next minor. */
        watch: (input: ExperimentalFileWatchInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
        /** @deprecated Use `client.experimental.file.unwatch`. Removed in the next minor. */
        unwatch: (input: ExperimentalFileUnwatchInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
    /** @deprecated Use `client.experimental.migration`. Removed in the next minor. */
    migration: {
        /** @deprecated Use `client.experimental.migration.v1`. Removed in the next minor. */
        v1: {
            /** @deprecated Use `client.experimental.migration.v1.status`. Removed in the next minor. */
            status: (requestOptions?: RequestOptions | undefined) => Promise<ExperimentalMigrationV1StatusOutput>;
        };
    };
    /** @deprecated Use `client.experimental.usage`. Removed in the next minor. */
    usage: {
        /** @deprecated Use `client.experimental.usage.limits`. Removed in the next minor. */
        limits: (input?: ExperimentalUsageLimitsInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ExperimentalUsageLimitsOutput>;
    };
    config: {
        get: (input?: ConfigGetInput | undefined, requestOptions?: RequestOptions | undefined) => Promise<ConfigGetOutput>;
        shells: (requestOptions?: RequestOptions | undefined) => Promise<ConfigShellsOutput>;
        /** @deprecated Use `client.experimental.config.update`. Removed in the next minor. */
        update: (input: ExperimentalConfigUpdateInput, requestOptions?: RequestOptions | undefined) => Promise<void>;
    };
};

export type LegacyClient = ReturnType<typeof make>

