export * as McpEvent from "./mcp-event.js"

import { Schema } from "effect"
import { Event } from "./event.js"
import { optional } from "./schema.js"

export const ToolsChanged = Event.define({
  type: "mcp.tools.changed",
  schema: {
    server: Schema.String,
  },
})

export const BrowserOpenFailed = Event.define({
  type: "mcp.browser.open.failed",
  schema: {
    mcpName: Schema.String,
    url: Schema.String,
  },
})

export const StatusChanged = Event.define({
  type: "mcp.status.changed",
  schema: {
    server: Schema.String,
  },
})

export const ResourcesChanged = Event.define({
  type: "mcp.resources.changed",
  schema: {
    server: Schema.String,
  },
})

export const ExperimentalEvent = Event.define({
  type: "experimental.mcp.event",
  schema: {
    id: Schema.String,
    server: Schema.String,
    name: Schema.String,
    eventId: Schema.String,
    timestamp: Schema.String,
    data: Schema.Unknown,
    cursor: Schema.Union([Schema.String, Schema.Null]),
    truncated: optional(Schema.Union([Schema.Boolean, Schema.Null])),
  },
})

export const Definitions = Event.inventory(
  ToolsChanged,
  BrowserOpenFailed,
  StatusChanged,
  ResourcesChanged,
  ExperimentalEvent,
)
