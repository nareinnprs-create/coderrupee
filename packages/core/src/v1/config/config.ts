export * as ConfigV1 from "./config"

import { Schema } from "effect"
import { NonNegativeInt, PositiveInt, type DeepMutable } from "../../schema"
import { ConfigExperimental } from "../../config/experimental"
import { ConfigReference } from "../../config/reference"
import { ConfigAgentV1 } from "./agent"
import { ConfigAttachmentV1 } from "./attachment"
import { ConfigCommandV1 } from "./command"
import { ConfigFormatterV1 } from "./formatter"
import { ConfigLayoutV1 } from "./layout"
import { ConfigLSPV1 } from "./lsp"
import { ConfigMCPV1 } from "./mcp"
import { ConfigPermissionV1 } from "./permission"
import { ConfigPluginV1 } from "./plugin"
import { ConfigProviderV1 } from "./provider"
import { ConfigServerV1 } from "./server"
import { ConfigSkillsV1 } from "./skills"
import { ConfigWarmingV1 } from "./warming"

export type Layout = ConfigLayoutV1.Layout

export const WellKnown = Schema.Struct({
  config: Schema.optional(Schema.Json),
  remote_config: Schema.optional(Schema.Json),
})

const LogLevelRef = Schema.Literals(["DEBUG", "INFO", "WARN", "ERROR"]).annotate({
  identifier: "LogLevel",
  description: "Log level",
})

export const Info = Schema.Struct({
  $schema: Schema.optional(Schema.String).annotate({
    description: "JSON schema reference for configuration validation",
  }),
  auth: Schema.optional(
    Schema.Struct({
      storage: Schema.optional(Schema.Literals(["auto", "keyring", "plaintext"])).annotate({
        description:
          "How provider credentials are stored: 'keyring' keeps them in the OS credential store, 'plaintext' keeps the auth.json file, 'auto' (default) uses the keyring when one is available and migrates existing plaintext credentials",
      }),
    }),
  ).annotate({ description: "Provider credential storage settings" }),
  shell: Schema.optional(Schema.String).annotate({ description: "Default shell to use for terminal and bash tool" }),
  logLevel: Schema.optional(LogLevelRef).annotate({ description: "Log level" }),
  server: Schema.optional(ConfigServerV1.Server).annotate({
    description: "Server configuration for coderrupee serve and web commands",
  }),
  command: Schema.optional(Schema.Record(Schema.String, ConfigCommandV1.Info)).annotate({
    description: "Command configuration, see https://coderrupee.opraiz.com/docs/commands",
  }),
  templates: Schema.optional(
    Schema.Record(
      Schema.String,
      Schema.Struct({
        description: Schema.optional(Schema.String),
        agent: Schema.optional(Schema.String),
        model: Schema.optional(Schema.String),
        stack: Schema.optional(Schema.String),
        budget: Schema.optional(Schema.Finite),
        verification: Schema.optional(Schema.String),
      }),
    ),
  ).annotate({
    description:
      "Named session kickoff presets used by `coderrupee start <template>`: agent, model, stack notes, session budget in USD and the verification command the session must pass.",
  }),
  skills: Schema.optional(ConfigSkillsV1.Info).annotate({ description: "Additional skill folder paths" }),
  references: Schema.optional(ConfigReference.Info).annotate({
    description: "Named git or local directory references",
  }),
  reference: Schema.optional(ConfigReference.Info).annotate({
    description: "@deprecated Use 'references' field instead. Named git or local directory references",
  }),
  watcher: Schema.optional(Schema.Struct({ ignore: Schema.optional(Schema.mutable(Schema.Array(Schema.String))) })),
  snapshot: Schema.optional(Schema.Boolean).annotate({
    description:
      "Enable or disable snapshot tracking. When false, filesystem snapshots are not recorded and undoing or reverting will not undo/redo file changes. Defaults to true.",
  }),
  plugin: Schema.optional(Schema.mutable(Schema.Array(ConfigPluginV1.Spec))),
  share: Schema.optional(Schema.Literals(["manual", "auto", "disabled"])).annotate({
    description:
      "Control sharing behavior:'manual' allows manual sharing via commands, 'auto' enables automatic sharing, 'disabled' disables all sharing",
  }),
  autoshare: Schema.optional(Schema.Boolean).annotate({
    description: "@deprecated Use 'share' field instead. Share newly created sessions automatically",
  }),
  autoupdate: Schema.optional(Schema.Union([Schema.Boolean, Schema.Literal("notify")])).annotate({
    description:
      "Check for new versions and show an update notice. Updates are never installed automatically; run /update or `coderrupee upgrade`. Set to false to disable update checks. true and 'notify' behave the same",
  }),
  channel: Schema.optional(Schema.Literals(["stable", "beta"])).annotate({
    description:
      "Update channel followed by /update and `coderrupee upgrade` checks. 'stable' tracks the latest release, 'beta' tracks pre-release builds published to the npm beta dist-tag. Defaults to stable",
  }),
  warming: Schema.optional(ConfigWarmingV1.Warming),
  disabled_providers: Schema.optional(Schema.mutable(Schema.Array(Schema.String))).annotate({
    description: "Disable providers that are loaded automatically",
  }),
  enabled_providers: Schema.optional(Schema.mutable(Schema.Array(Schema.String))).annotate({
    description: "When set, ONLY these providers will be enabled. All other providers will be ignored",
  }),
  model: Schema.optional(Schema.String).annotate({
    description: "Model to use in the format of provider/model, eg anthropic/claude-2",
  }),
  small_model: Schema.optional(Schema.String).annotate({
    description: "Small model to use for tasks like title generation in the format of provider/model",
  }),
  default_agent: Schema.optional(Schema.String).annotate({
    description:
      "Default agent to use when none is specified. Must be a primary agent. Falls back to 'build' if not set or if the specified agent is invalid.",
  }),
  subagent_depth: Schema.optional(NonNegativeInt).annotate({
    description: "Maximum subagent nesting depth. Defaults to 1, which prevents subagents from launching subagents.",
  }),
  subagent_models: Schema.optional(
    Schema.Struct({
      explore: Schema.optional(Schema.String).annotate({ description: "Model for Explore subagents" }),
      general: Schema.optional(Schema.String).annotate({ description: "Model for General subagents" }),
      background: Schema.optional(Schema.String).annotate({ description: "Model for Background subagents" }),
    }),
  ).annotate({
    description: "Model mapping for subagent roles in provider/model form",
  }),
  username: Schema.optional(Schema.String).annotate({
    description: "Custom username to display in conversations instead of system username",
  }),
  automations: Schema.optional(Schema.Boolean).annotate({
    description:
      "Run prompts, shell commands or Code Mode actions on a timer, on a cron schedule, or on push events. Defaults to true; set false to disable.",
  }),
  timezone: Schema.optional(Schema.String).annotate({
    description: "IANA time zone for scheduled prompts. Defaults to the server's local zone",
  }),
  mode: Schema.optional(
    Schema.StructWithRest(
      Schema.Struct({ build: Schema.optional(ConfigAgentV1.Info), plan: Schema.optional(ConfigAgentV1.Info) }),
      [Schema.Record(Schema.String, ConfigAgentV1.Info)],
    ),
  ).annotate({ description: "@deprecated Use `agent` field instead." }),
  agent: Schema.optional(
    Schema.StructWithRest(
      Schema.Struct({
        plan: Schema.optional(ConfigAgentV1.Info),
        build: Schema.optional(ConfigAgentV1.Info),
        general: Schema.optional(ConfigAgentV1.Info),
        explore: Schema.optional(ConfigAgentV1.Info),
        title: Schema.optional(ConfigAgentV1.Info),
        summary: Schema.optional(ConfigAgentV1.Info),
        compaction: Schema.optional(ConfigAgentV1.Info),
      }),
      [Schema.Record(Schema.String, ConfigAgentV1.Info)],
    ),
  ).annotate({ description: "Agent configuration, see https://coderrupee.opraiz.com/docs/agents" }),
  provider: Schema.optional(Schema.Record(Schema.String, ConfigProviderV1.Info)).annotate({
    description: "Custom provider configurations and model overrides",
  }),
  localModels: Schema.optional(
    Schema.Struct({
      ollama: Schema.optional(Schema.Struct({ url: Schema.String })).annotate({
        description: "Register a local Ollama server as a provider, e.g. { url: 'http://localhost:11434' }",
      }),
      lmstudio: Schema.optional(Schema.Struct({ url: Schema.String })).annotate({
        description: "Register a local LM Studio server as a provider, e.g. { url: 'http://localhost:1234' }",
      }),
    }),
  ).annotate({
    description:
      "Local model server presets. Each configured server is registered as an OpenAI-compatible provider; models are discovered from the server at startup. Explicit provider config for the same id wins.",
  }),
  telegram: Schema.optional(
    Schema.Struct({
      token: Schema.String.annotate({ description: "Bot token from @BotFather" }),
      chatId: Schema.optional(Schema.String).annotate({
        description: "Restrict the bot to this chat id; unset accepts every chat that writes to it",
      }),
    }),
  ).annotate({ description: "Telegram control bot; used by the coderrupee bot command" }),
  sandbox: Schema.optional(
    Schema.Struct({
      docker: Schema.optional(Schema.Boolean).annotate({
        description: "Run shell commands inside a Docker container with the project mounted at /work (default: off); degrades to unsandboxed execution with a warning when Docker is not running",
      }),
      image: Schema.optional(Schema.String).annotate({
        description: "Container image for the sandbox; must contain bash (default: node:22-bookworm)",
      }),
    }),
  ).annotate({ description: "Sandboxed shell execution settings" }),
  slack: Schema.optional(
    Schema.Struct({
      webhookUrl: Schema.String.annotate({ description: "Incoming webhook URL used to post session replies" }),
    }),
  ).annotate({ description: "Slack notification webhook; used by the coderrupee bot command" }),
  mcp: Schema.optional(
    Schema.Record(Schema.String, Schema.Union([ConfigMCPV1.Info, Schema.Struct({ enabled: Schema.Boolean })])),
  ).annotate({ description: "MCP (Model Context Protocol) server configurations" }),
  formatter: Schema.optional(ConfigFormatterV1.Info).annotate({
    description:
      "Enable or configure formatters. Omit or set to false to disable, true to enable built-ins, or an object to enable built-ins with overrides.",
  }),
  lsp: Schema.optional(ConfigLSPV1.Info).annotate({
    description:
      "Enable or configure LSP servers. Omit or set to false to disable, true to enable built-ins, or an object to enable built-ins with overrides.",
  }),
  instructions: Schema.optional(Schema.mutable(Schema.Array(Schema.String))).annotate({
    description: "Additional instruction files or patterns to include",
  }),
  stack: Schema.optional(
    Schema.Struct({
      ponytail: Schema.optional(Schema.Boolean),
      caveman: Schema.optional(Schema.Boolean),
      rtk: Schema.optional(Schema.Boolean),
      graphify: Schema.optional(Schema.Boolean),
      // Per-tool update policy for the Tool Runtime Manager: auto installs, notify only reports, pinned never touches it.
      tools: Schema.optional(
        Schema.Record(Schema.String, Schema.Literals(["auto", "notify", "pinned"])).annotate({
          identifier: "ConfigStackTools",
        }),
      ),
    }).annotate({ identifier: "ConfigStack" }),
  ).annotate({
    description:
      "Optional active-stack behaviours, all off unless enabled: ponytail (lean code-generation rules), caveman (terse output style), rtk (compress shell output), graphify (answer from the project graph), tools (per-tool update policy)",
  }),
  layout: Schema.optional(ConfigLayoutV1.Layout).annotate({ description: "@deprecated Always uses stretch layout." }),
  permission: Schema.optional(ConfigPermissionV1.Info),
  tools: Schema.optional(Schema.Record(Schema.String, Schema.Boolean)),
  webPolicy: Schema.optional(
    Schema.Struct({
      allow: Schema.optional(Schema.mutable(Schema.Array(Schema.String))).annotate({
        description: "URL patterns (with * wildcards) the crawl and webbrowser tools may access. Empty or absent means everything not denied is allowed",
      }),
      deny: Schema.optional(Schema.mutable(Schema.Array(Schema.String))).annotate({
        description: "URL patterns (with * wildcards) the crawl and webbrowser tools must not access. Deny always wins over allow",
      }),
    }),
  ).annotate({
    description:
      "Domain policy for web access. Rules match the full URL without its fragment. A URL is allowed unless it matches a deny rule, or a non-empty allow list matches no rule",
  }),
  attachment: Schema.optional(ConfigAttachmentV1.Info).annotate({
    description: "Attachment processing configuration, including image size limits and resizing behavior",
  }),
  enterprise: Schema.optional(
    Schema.Struct({ url: Schema.optional(Schema.String).annotate({ description: "Enterprise URL" }) }),
  ),
  tool_output: Schema.optional(
    Schema.Struct({
      max_lines: Schema.optional(PositiveInt).annotate({
        description: "Maximum lines of tool output before it is truncated and saved to disk (default: 2000)",
      }),
      max_bytes: Schema.optional(PositiveInt).annotate({
        description: "Maximum bytes of tool output before it is truncated and saved to disk (default: 51200)",
      }),
    }),
  ).annotate({
    description:
      "Thresholds for truncating tool output. When output exceeds either limit, the full text is written to the truncation directory and a preview is returned.",
  }),
  budget: Schema.optional(
    Schema.Struct({
      sessionMaxUsd: Schema.optional(Schema.Finite).annotate({
        description:
          "Session spend limit in USD. When a session reaches the limit the budget guard stops the run, or only warns with action 'warn-only'. Omit to disable the session budget guard (default).",
      }),
      totalMaxUsd: Schema.optional(Schema.Finite).annotate({
        description:
          "Reserved: spend limit across all sessions. Not enforced yet; enforcement needs a durable spend ledger, so only per-session budgets apply today.",
      }),
      projectMaxUsd: Schema.optional(Schema.Finite).annotate({
        description:
          "Spend limit for one project over `period`, counting every session that ran in it. Exceeding it stops the run, or only warns with action 'warn-only'. Omit to disable the project allowance.",
      }),
      period: Schema.optional(Schema.Literals(["day", "week", "month"])).annotate({
        description: "Window the project allowance is measured over (default: month).",
      }),
      warnAt: Schema.optional(Schema.Finite).annotate({
        description: "Fraction of the limit where the warning fires, between 0 and 1 (default: 0.8)",
      }),
      action: Schema.optional(Schema.Literals(["stop", "warn-only"])).annotate({
        description:
          "What happens when the session limit is reached: 'stop' aborts the in-flight run (default), 'warn-only' logs and notes without stopping.",
      }),
    }),
  ).annotate({
    description:
      "Cost budget guard. Entirely disabled when no session limit is set, so existing sessions are unaffected.",
  }),
  verification: Schema.optional(
    Schema.Struct({
      commands: Schema.optional(Schema.Array(Schema.String)).annotate({
        description:
          "Shell commands a change must pass, in order, such as a typecheck, a lint and the tests. Empty disables the gate.",
      }),
      timeoutMs: Schema.optional(Schema.Finite).annotate({
        description: "How long one command may run before it counts as failed (default: 600000).",
      }),
      action: Schema.optional(Schema.Literals(["block", "warn"])).annotate({
        description:
          "What a failure means: 'block' keeps the session working, 'warn' only reports it (default: block).",
      }),
    }),
  ).annotate({
    description: "Verification gate: commands the agent must pass before it can call a change done.",
  }),
  workspaces: Schema.optional(Schema.mutable(Schema.Array(Schema.String))).annotate({
    description: "Additional repositories this project spans. The agent can read and search across all of them.",
  }),
  freeModel: Schema.optional(
    Schema.Union([
      Schema.Struct({ provider: Schema.String, model: Schema.String }),
      Schema.Literals(["auto"]),
    ]),
  ).annotate({
    description:
      "Free-model preset: AI works before any API key. 'auto' picks a free hosted model, or specify provider/model. Keyed providers always win.",
  }),
  router: Schema.optional(Schema.Literals(["rupee-auto"])).annotate({
    description:
      "Model routing. 'rupee-auto' picks the cheapest connected model that supports the turn's tools, modalities and request size, unless the request or its agent names a model. Omit to use the configured default model.",
  }),
  compaction: Schema.optional(
    Schema.Struct({
      auto: Schema.optional(Schema.Boolean).annotate({
        description: "Enable automatic compaction when context is full (default: true)",
      }),
      prune: Schema.optional(Schema.Boolean).annotate({
        description: "Enable pruning of old tool outputs (default: false)",
      }),
      tail_turns: Schema.optional(NonNegativeInt).annotate({
        description:
          "Maximum number of recent user turns, including their following assistant/tool responses, to keep verbatim during compaction. By default retention is limited only by the preserved token budget.",
      }),
      preserve_recent_tokens: Schema.optional(NonNegativeInt).annotate({
        description: "Maximum number of tokens from recent turns to preserve verbatim after compaction",
      }),
      reserved: Schema.optional(
        Schema.Union([NonNegativeInt, Schema.String.check(Schema.isPattern(/^\d+(\.\d+)?%$/))]),
      ).annotate({
        description:
          'Token buffer for compaction, or a share of the context window such as "20%". A reserve that leaves no room is ignored. Defaults to enough window to avoid overflow during compaction.',
      }),
    }),
  ),
  experimental: Schema.optional(
    Schema.StructWithRest(
      Schema.Struct({
      disable_paste_summary: Schema.optional(Schema.Boolean),
      batch_tool: Schema.optional(Schema.Boolean).annotate({ description: "Enable the batch tool" }),
      openTelemetry: Schema.optional(Schema.Boolean).annotate({
        description: "Enable OpenTelemetry spans for AI SDK calls (using the 'experimental_telemetry' flag)",
      }),
      primary_tools: Schema.optional(Schema.mutable(Schema.Array(Schema.String))).annotate({
        description: "Tools that should only be available to primary agents.",
      }),
      continue_loop_on_deny: Schema.optional(Schema.Boolean).annotate({
        description: "Continue the agent loop when a tool call is denied",
      }),
      mcp_timeout: Schema.optional(PositiveInt).annotate({
        description: "Timeout in milliseconds for model context protocol (MCP) requests",
      }),
      schedules: Schema.optional(Schema.Boolean).annotate({
        description: "Enable scheduled prompts (the schedule tool and /schedule command)",
      }),
      automation_shell: Schema.optional(Schema.Boolean).annotate({
        description: "Allow shell actions in automations/schedules. Default off; shell actions are audited.",
      }),
      automation_code: Schema.optional(Schema.Boolean).annotate({
        description: "Allow Code Mode actions in automations/schedules. Default off; code actions are audited.",
      }),
      repo_map: Schema.optional(Schema.Boolean).annotate({
        description: "Inject a compact repository structure map into the system prompt (default: off)",
      }),
      policies: Schema.optional(Schema.mutable(Schema.Array(ConfigExperimental.Policy))).annotate({
        description: "Policy statements applied to supported resources, such as provider access",
      }),
      flags: Schema.optional(Schema.Record(Schema.String, Schema.Boolean)).annotate({
        description: "Local overrides for remotely configured feature flags",
      }),
      crash_reports: Schema.optional(Schema.Boolean).annotate({
        description: "Upload crash and session error reports to the control plane (default: off)",
      }),
      coderrupee_event_aliases: Schema.optional(Schema.Boolean).annotate({
        description: "Dual-emit upstream-compatible session.* aliases alongside session.next.* events (default: on)",
      }),
      opencode_event_aliases: Schema.optional(Schema.Boolean).annotate({
        description: "Legacy alias for coderrupee_event_aliases.",
      }),
      mcp_apps: Schema.optional(Schema.Boolean).annotate({
        description: "Enable interactive MCP Apps (default: off)",
      }),
      litellm_gateways: Schema.optional(Schema.Boolean).annotate({
        description: "Enable LiteLLM gateway provider discovery and enrichment",
      }),
      sidebar_multi_select: Schema.optional(Schema.Boolean).annotate({
        description: "Enable multi-select actions in the session sidebar",
      }),
      no_project: Schema.optional(Schema.Boolean).annotate({
        description: "Enable sessions and scratch locations without a project",
      }),
      }),
      [Schema.Record(Schema.String, Schema.Unknown)],
    ),
  ),
}).annotate({ identifier: "Config" })

export type Info = DeepMutable<Schema.Schema.Type<typeof Info>>
