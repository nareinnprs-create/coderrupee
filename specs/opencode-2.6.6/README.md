# OpenCode 2.6.6 contract reference

Fixtures in this directory were extracted read-only from the locally installed OpenCode
Desktop/CLI 2.6.6 background service by `script/extract-opencode-contract.ts`. The script
never logs or writes the service password, redacts secrets, and only calls GET endpoints.

- `openapi.json` — `/openapi.json` (175 paths, 648 component schemas)
- `events.json` — V2 event catalog extracted from `V2Event` (110 event variants) with schemas
- `schema-list.json` — sorted component schema names
- `plugin-inventory.json` — builtin plugin ids/source/features/state (user plugins excluded)
- `builtin-agents.json`, `builtin-commands.json`, `builtin-skills.json` — metadata/prompt
  reference for the installed builtin agent/skill/command definitions (home paths redacted)
- `provider-inventory.json` — provider ids/package/settings keys with secret values redacted
- `integration-catalog.json` — integration ids/names/method shapes
- `flags.json`, `websearch-providers.json`, `migration-v1.json`, `config-shape.json`

`parity-skip-list.md` records hosted/architecture and deferred non-hosted surfaces.
`packages/coderrupee/test/server/opencode-contract-parity.test.ts` compares CoderRupee's
protocol routes, event manifest and builtin plugin inventory against these fixtures.
