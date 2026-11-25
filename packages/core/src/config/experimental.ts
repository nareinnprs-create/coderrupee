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

export class Experimental extends Schema.Class<Experimental>("ConfigV2.Experimental")({
  policies: Policy.pipe(Schema.Array, Schema.optional),
  flags: Schema.Record(Schema.String, Schema.Boolean).pipe(Schema.optional).annotate({
    description: "Local overrides for remotely configured feature flags",
  }),
  crash_reports: Schema.Boolean.pipe(Schema.optional).annotate({
    description: "Upload crash and session error reports to the control plane (default: off)",
  }),
}) {}
