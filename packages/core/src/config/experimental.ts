export * as ConfigExperimental from "./experimental"

import { Schema } from "effect"
import { Catalog } from "../catalog"
import { Policy as PolicyV2 } from "../policy"

// Each core domain exports the policy actions it supports. Adding an action to
// this union makes it valid in authored config while keeping Policy generic.
export const PolicyAction = Schema.Union([Catalog.PolicyActions])

export class Policy extends Schema.Class<Policy>("ConfigV2.Experimental.Policy")({
  ...PolicyV2.Info.fields,
  action: PolicyAction,
}) {}

export const Experimental = Schema.StructWithRest(
  Schema.Struct({
  policies: Policy.pipe(Schema.Array, Schema.optional),
  model_speeds: Schema.Boolean.pipe(Schema.optional).annotate({
    description:
      "Offer a model's faster and slower service tiers as speeds of that model. Defaults to on in local and dev builds and off in releases.",
  }),
  all_flags: Schema.Boolean.pipe(Schema.optional).annotate({
    description:
      "Enable all flags except opt-in-only flags on any build channel, like CODERRUPEE_FLAGS=all. Per-flag config settings take precedence over all_flags.",
  }),
  flags: Schema.Record(Schema.String, Schema.Boolean).pipe(Schema.optional).annotate({
    description: "Local overrides for remotely configured feature flags",
  }),
  schedules: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Enable scheduled prompts",
  }),
  automation_shell: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Allow shell actions in automations/schedules. Default off; shell actions are audited.",
  }),
  automation_code: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Allow Code Mode actions in automations/schedules. Default off; code actions are audited.",
  }),
  crash_reports: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Upload crash and session error reports to the control plane (default: off)",
  }),
  coderrupee_event_aliases: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Dual-emit upstream-compatible session.* aliases alongside session.next.* events (default: on)",
  }),
  opencode_event_aliases: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Legacy alias for coderrupee_event_aliases.",
  }),
  mcp_apps: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Enable interactive MCP Apps (default: off)",
  }),
  litellm_gateways: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Enable LiteLLM gateway provider discovery and enrichment",
  }),
  sidebar_multi_select: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Enable multi-select actions in the session sidebar",
  }),
  no_project: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Enable sessions and scratch locations without a project",
  }),
  }),
  [Schema.Record(Schema.String, Schema.Unknown)],
).annotate({ identifier: "ConfigV2.Experimental" })
export type Experimental = Schema.Schema.Type<typeof Experimental>
