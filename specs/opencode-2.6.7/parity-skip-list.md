# OpenCode 2.6.7 parity skip list and audit

## Hosted / architecture-only (not implemented in CoderRupee local backend)

- Machine / iroh (`/api/experimental/machine*`, `machine/file/*`, `machine/link`) - remote
  paired-machine transport is an architecture feature; local-only operations remain.
- Spaces (`/api/experimental/space/*`) - hosted collaborative spaces.
- RPC (`/api/rpc/:rpcID/:method`, `V2Event.rpc`) - plugin RPC transport not exposed by the
  CoderRupee HTTP API.
- Client MCP (`/api/experimental/client-mcp*`) - client-side MCP bridge/token.
- Browser tunnel (`/api/experimental/browser/tunnel`) - external tunnel service.
- OpenTunnel / console / Go billing / R2 feed / Discord / Stripe / AWS integrations - hosted
  or third-party services; local equivalents exist for billing-free providers and push.
- Integration OAuth/external attempts (`/api/integration/:id/connect/oauth*`,
  `/connect/external`) - require external identity providers; command/key/wellknown flows
  are implemented locally.
- `experimental.space.*` events - hosted spaces only.

## Removed in 2.6.7

- `/api/experimental/secret` and the extra `/api/secret` collection routes, `EnvSecret.*`
  schemas and `env_secret.updated` event are no longer advertised or served. The internal
  `EnvSecret` service remains only for local encryption/env injection and never publishes an
  event.
- `experimental.env_secrets`, `codemode_wait`, `idle_compaction`, `identity_status` flags are
  gone. `experimental.litellm_gateways` was added.
- Builtins `tool.env-secret` and `tool.wait` were removed (116 builtins, matching 2.6.7).
- `GET /api/experimental/flag` reports only the 2.6.7 UI flags:
  `full_codemode`, `mcp_apps`, `sidebar_multi_select`, `no_project`.

## Event compatibility notes

- CoderRupee stores durable session events under `session.next.*` and dual-emits upstream
  2.6.7 `session.*` aliases on the live wire by default. Disable with
  `experimental.opencode_event_aliases: false` or `CODERRUPEE_OPENCODE_EVENT_ALIASES=0`.
- The alias definitions are part of `EventManifest.Latest`, so `V2Event` / `/openapi.json`
  advertise the upstream `session.*` names without an alias map in tests.
- CoderRupee's client ignores alias-named events because it receives and normalizes the
  canonical `session.next.*` event too; upstream clients ignore the unknown `session.next.*`
  events and consume the `session.*` aliases.
- `SessionExtraEvent` durable events (`session.tool.durable`, `session.instructions.updated`,
  `session.skill.activated`, `session.retry.scheduled`) are included in the canonical
  `SessionDurable` manifest and schema used by `/api/session/:id/log` and `/api/experimental/session/:id/log` replay.

## Builtin plugin / provider / websearch audit

- Builtin plugin inventory exposes the upstream 2.6.7 builtin capability set under
  `coderrupee.*` (CoderRupee branding) with real hooks for `tool.input.repair` and
  `mcp.codemode.defaults`; the rest map to existing CoderRupee core services/tools.
- Websearch adapters: Exa, Firecrawl, Parallel, Perplexity, Tavily, TinyFish are present and
  parity-tested against the upstream provider list.
- Builtin agent/skill/command/prompt definitions were extracted as reference fixtures only;
  CoderRupee-authored branding/content is preserved in product code.
