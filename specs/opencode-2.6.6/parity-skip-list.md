# OpenCode 2.6.6 parity skip list and audit

## Hosted / architecture-only (not implemented in CoderRupee local backend)

- Machine / iroh (`/api/experimental/machine*`, `machine/file/*`, `machine/link`) — remote
  paired-machine transport is an architecture feature; local-only operations remain.
- Spaces (`/api/experimental/space/*`) — hosted collaborative spaces.
- RPC (`/api/rpc/:rpcID/:method`, `V2Event.rpc`) — plugin RPC transport not exposed by the
  CoderRupee HTTP API.
- Client MCP (`/api/experimental/client-mcp*`) — client-side MCP bridge/token.
- Browser tunnel (`/api/experimental/browser/tunnel`) — external tunnel service.
- OpenTunnel / console / Go billing / R2 feed / Discord / Stripe / AWS integrations — hosted
  or third-party services; local equivalents exist for billing-free providers and push.
- Integration OAuth/external attempts (`/api/integration/:id/connect/oauth*`,
  `/connect/external`) — require external identity providers; command/key/wellknown flows
  are implemented locally.
- `experimental.space.*` events — hosted spaces only.

## Deferred non-hosted surfaces

All previously deferred non-hosted surfaces are now implemented locally:

- Artifacts HTTP routes (`/api/experimental/artifacts*`) over local filesystem storage
  under `.coderrupee/artifacts` with list/get/create/update/delete/providers/view.
- `POST/DELETE /api/experimental/fs/watch` per-file/directory watch toggle (24h TTL)
  wired to the core watcher polling and `filesystem.changed` events.
- Credential management (`GET/POST /api/credential`, `POST /api/credential/:id/activate`)
  wired to the credential service/keyring with redacted write-only responses and
  `credential.updated` / `credential.switched` events.
- Experimental session aliases (`/api/experimental/session/import`, `/:id/export`,
  `/:id/wait`, `/stats`) wired to `SessionTransfer` / `SessionV2` / `SessionStats`.
- `PATCH /api/permission/saved/:id` in-place action/resource update with conflict handling.
- Generate routes (`/api/experimental/generate`, `/generate/text`, `/generate/decisions`)
  over the OpenAI-compatible chat endpoint; video generation submits to `/videos`, polls
  asynchronously, stores finished videos as blobs and persists job state.
- `POST /api/experimental/location/scratch` persistent scratch directories.
- MCP Apps call/resource routes wired to the MCP client, gated off by default behind
  `experimental.flags.mcp_apps` / `CODERRUPEE_ENABLE_MCP_APPS=1` / `CODERRUPEE_FLAGS`.
- `POST /api/vcs/init` git repository initialization.
- `PUT /api/session/:sessionID/environment` encrypted per-session environment persisted in
  session metadata and injected into core bash and legacy shell tool environments.
- `DELETE /api/experimental/secret` collection delete by name/scope.

## Event compatibility notes

- CoderRupee preserves its `session.next.*` durable event wire names. An opt-in alias layer
  (`SessionEventAlias` + `setOpenCodeEventAliases`) dual-emits upstream 2.6.6 `session.*`
  live aliases when `experimental.opencode_event_aliases` is patched or
  `CODERRUPEE_OPENCODE_EVENT_ALIASES=1` / `CODERRUPEE_EVENT_ALIASES=1` is set. Default is
  off, so no duplicate events are emitted by default.
- Added upstream events: `credential.updated`, `credential.switched`, `config.updated`,
  `artifact.updated`, `session.inbox.delivered`, `session.step.first-token`,
  `session.compaction.failed`, `session.instructions.updated`,
  `session.skill.activated`, `session.retry.scheduled`, `session.message.content.updated`,
  `session.tool.durable`, `session.asset.{added,updated,removed}`.
- Emission coverage: execution/usage (core runner), instructions (experimental handler),
  skill activation (skill tool + session skill method), retry scheduled (processor),
  message content updated + tool durable (core LLM publisher), session asset added (core
  prompt), credentials (core Credential service), config updated (experimental config
  handler), MCP status/resources/experimental events (MCP service + MCP v2 handler),
  filesystem.changed (core watcher), location.shutdown (lifecycle), model/provider/agent/
  command/skill/plugin updated (plugin reload + plugin update handler).
- `SessionExtraEvent` events are registered in `EventManifest.Latest` and emitted on live
  streams; their inclusion in the canonical `session.log` replay manifest is deferred:
  extending the `SessionEvent.Durable` tagged-union schema crosses Effect Schema's
  type-instantiation depth limit for the existing durable union and changes the durable
  manifest contract for existing sessions, so live compatibility is preserved without
  breaking existing replay.

## Builtin plugin / provider / websearch audit

- Builtin plugin inventory now exposes the upstream 2.6.6 builtin capability set under
  `coderrupee.*` (CoderRupee branding) with real hooks for `tool.input.repair` (string arg
  JSON repair / undefined cleanup) and `mcp.codemode.defaults` (defaults `codemode: true`).
  Tool/prompt/config/provider/websearch entries correspond to existing CoderRupee core
  services/tools rather than duplicated implementations.
- Provider audit: existing auth plugins cover OpenAI/Codex, GitHub Copilot, Modal, GitLab,
  Poe, Cloudflare Workers AI / AI Gateway, Azure, DigitalOcean, Snowflake Cortex, xAI,
  Cerebras. The provider loader already supports models.dev providers, Amazon Bedrock,
  Google Vertex, OpenRouter, llmGateway, local Ollama/LM Studio via local-models, and
  OpenAI-compatible endpoints; dedicated no-op plugin inventory entries were added for the
  remaining upstream provider plugin ids.
- Websearch adapters: Exa, Firecrawl, Parallel, Perplexity, Tavily, TinyFish are present and
  parity-tested against the upstream provider list.
- Builtin agent/skill/command/prompt definitions were extracted as reference fixtures only;
  CoderRupee-authored branding/content is preserved in product code.
