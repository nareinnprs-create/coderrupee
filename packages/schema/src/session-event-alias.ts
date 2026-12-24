export * as SessionEventAlias from "./session-event-alias"

import type { Schema } from "effect"
import { define, inventory } from "./event.js"
import { SessionEvent } from "./session-event.js"

// CoderRupee stores durable session events under session.next.*. Upstream OpenCode 2.6.7
// publishes session.* names; this alias layer mirrors those live names on the wire by default
// (disable with experimental.coderrupee_event_aliases=false or CODERRUPEE_EVENT_ALIASES=0;
// legacy experimental.opencode_event_aliases and CODERRUPEE_OPENCODE_EVENT_ALIASES still work).
export const aliases: Readonly<Record<string, string>> = {
  "session.next.agent.switched": "session.agent.selected",
  "session.next.model.switched": "session.model.selected",
  "session.next.moved": "session.moved",
  "session.next.renamed": "session.renamed",
  "session.next.metadata.updated": "session.metadata.updated",
  "session.next.permissions": "session.permissions",
  "session.next.viewed": "session.viewed",
  "session.next.archived": "session.archived",
  "session.next.unarchived": "session.unarchived",
  "session.next.forked": "session.forked",
  "session.next.inbox.enqueued": "session.inbox.enqueued",
  "session.next.inbox.cancelled": "session.inbox.cancelled",
  "session.next.inbox.delivery.changed": "session.inbox.delivery.changed",
  "session.next.synthetic": "session.synthetic",
  "session.next.shell.started": "session.shell.started",
  "session.next.shell.ended": "session.shell.ended",
  "session.next.step.started": "session.step.started",
  "session.next.step.streamed": "session.step.streamed",
  "session.next.step.ended": "session.step.ended",
  "session.next.step.failed": "session.step.failed",
  "session.next.text.started": "session.text.started",
  "session.next.text.delta": "session.text.delta",
  "session.next.text.ended": "session.text.ended",
  "session.next.reasoning.started": "session.reasoning.started",
  "session.next.reasoning.delta": "session.reasoning.delta",
  "session.next.reasoning.ended": "session.reasoning.ended",
  "session.next.tool.input.started": "session.tool.input.started",
  "session.next.tool.input.delta": "session.tool.input.delta",
  "session.next.tool.input.ended": "session.tool.input.ended",
  "session.next.tool.called": "session.tool.called",
  "session.next.tool.progress": "session.tool.progress",
  "session.next.tool.success": "session.tool.success",
  "session.next.tool.failed": "session.tool.failed",
  "session.next.compaction.started": "session.compaction.started",
  "session.next.compaction.delta": "session.compaction.delta",
  "session.next.compaction.ended": "session.compaction.ended",
  "session.next.revert.staged": "session.revert.staged",
  "session.next.revert.cleared": "session.revert.cleared",
  "session.next.revert.committed": "session.revert.committed",
}

type AliasFields = Readonly<Record<PropertyKey, Schema.Codec<unknown, unknown>>>
const makeAlias = (alias: string, fields: AliasFields) => define({ type: alias, schema: fields })
type AliasDefinition = ReturnType<typeof makeAlias>
const cache = new Map<string, AliasDefinition>()

export const aliasFor = (type: string): AliasDefinition | undefined => {
  const alias = aliases[type]
  if (!alias) return undefined
  const cached = cache.get(type)
  if (cached) return cached
  const source = SessionEvent.Definitions.find((definition) => definition.type === type)
  if (!source) return undefined
  const fields = (source.data as { fields?: AliasFields }).fields
  if (!fields) return undefined
  const definition = makeAlias(alias, fields)
  cache.set(type, definition)
  return definition
}

export const Definitions = inventory(
  ...Object.keys(aliases).flatMap((type) => {
    const definition = aliasFor(type)
    return definition ? [definition] : []
  }),
)
export const isAliasEvent = (type: string) => Object.values(aliases).includes(type)
