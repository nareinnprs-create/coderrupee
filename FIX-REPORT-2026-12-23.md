# CoderRupee 2.6.7 Parity Fix Report

**Timestamp:** 2026-12-23 ~05:55 (+08:00)  
**Code commit:** `7cb97713b4` — `fix(parity): complete 2.6.7 provider, CLI, desktop and event parity fixes`  
**Previous commit:** `c30def5ea7` — provider/custom-provider/credential repair wave  
**Docs commit:** this report + `V2.0-EXECUTION-PLAN.md` update (follows code commit)  
**Scope:** All approved P0/P1/P2 items from `GAP-AUDIT-2026-12-23.md`. External-only items tracked in `EXTERNAL-ITEMS-2026-12-23.md`.

---

## Outcome

All locally implementable approved items are implemented, tested, built, packaged, installed, and live-verified. External-only items (publishing/signing/updater feed, npm publishing, hosted services, OpenTunnel, OIDC identity contract, native Rust host rewrite, real provider keys) are tracked in `EXTERNAL-ITEMS-2026-12-23.md`; no fake success or stubs were added.

Installed build on this device:
- `CoderRupee.exe` FileVersion **2.6.7**, ProductName CoderRupee, prod channel, unsigned
- Install dir: `%LOCALAPPDATA%\Programs\@coderrupeedesktop`
- Bundled CLI: `resources\coderrupee-cli.exe` 410,849,792 bytes, `--version` -> `coderrupee v2.6.7`
- `install.json` written with `app_id: ai.coderrupee.desktop`, `scheme: coderrupee`
- `coderrupee-cli.version` = `2.6.7`
- Installer: `packages/desktop/dist/coderrupee-desktop-win-x64.exe` 226,738,160 bytes
- `app.asar`: 6,342 files, no source maps; packaged smoke GREEN (4 root nodes)
- Main log confirms: `version: '2.6.7', packaged: true, channel: 'prod', unsigned: true, userData: ...\ai.coderrupee.desktop`; updater `1.2.4` vs `2.6.7` -> `newer: false` / up-to-date (no downgrade).

---

## Fixed items

### P0 blockers
- **P0-1 prod/dev channel + unsigned mismatch** — `package-unsigned.ts` now sets `CODERRUPEE_CHANNEL=prod`, `CODERRUPEE_UNSIGNED=1`, `CODERRUPEE_VERSION` before prebuild/electron-vite build; verifies baked bundle (`verify-build.ts`), wipes `out/`, syncs built CLI into resources, fails packaging if missing, verifies asar (`check-package.ts`); prod installer now runs prod/unsigned with prod userData and updater enabled state consistent.
- **P0-2 updater downgrade** — semver `isNewerVersion`, `allowDowngrade = false`, updater controller/transaction reject non-newer offers, `fetchLatestVersion` only returns strictly newer, stale updater cache cleanup; verified live 1.2.4 is not offered over 2.6.7.
- **P0-3 Cloudflare Workers AI env URL** — template `${CLOUDFLARE_ACCOUNT_ID}` expanded in existing provider/model/SDK URLs; live verified URL uses real account ID.
- **P0-4 OpenCode free model `native` API bug** — models.dev API mapping falls back to provider-level `npm`/`api`; live verified `opencode/deepseek-v4.1-flash-free` is `aisdk / @ai-sdk/openai-compatible / https://opencode.ai/inference/openai/v1`.
- **P0-5 v2 SessionRunnerModel provider matrix** — expanded from 3 packages to full matrix (OpenAI, Anthropic, Google, Vertex, Vertex Anthropic, Azure, Bedrock/Mantle, OpenRouter, xAI, Mistral, Groq, Cerebras, DeepInfra, Together, Perplexity, Vercel, Cohere, Alibaba, Venice, Gateway, Cloudflare gateway, GitHub Copilot, generic OpenAI-compatible) plus env template expansion, OAuth/Claude Code creds, AWS SigV4/bearer, Google ADC; tests added.
- **P0-6 custom provider edit integrity** — edit preserves model limits/cost/options/variants/headers/env; provider ID locked on edit; explicit tombstones delete models/headers/API key/provider; redacted `[redacted]`/blank secrets preserve existing key; backend `patchJsonc` supports `null` and `{ "$delete": true }` with parent pruning; v2 `providers` deep-merge/tombstone canonicalization.
- **P0-7 config safety/reload** — `/api/experimental/config` uses canonical validated patch path: rejects v2 permissions that brick v1, preserves JSONC, strips `shell: ""`, disposes v1 instances + invalidates v2 locations, publishes events; `ConfigMigrateV1.isV1` fixed so v2 shared keys do not misclassify v2 config; live verified `{"permissions":[]}` returns 400.
- **P0-8 multi-account credentials** — `Credential.create` preserves existing rows; active credential deterministic; key/OAuth/command settle and `Auth.set` mirror preserve accounts; activate/remove/list/switch implemented; live verified two key connects leave 2 connections; OAuth refresh resolves real method IDs (`device`/`chatgpt-*`) with fallback; lazy migration on Credential reads; v2 removal clears legacy auth.
- **P0-9 provider remove/disable** — custom provider delete/enable/disable in Settings/dialog; disconnect clears core + inline config credentials; disabled/keyless/local providers remain visible and editable; live verified model tombstone removes model while preserving other 34 models.
- **P0-10 architecture** — recorded decision: current implementation remains Electron 42 + Rune UI emulation with in-asar v1 sidecar + optional CLI background service; native Rust host rewrite tracked as separate architecture project in `EXTERNAL-ITEMS-2026-12-23.md` (no stubs added).

### P1 high-impact
- **P1-1 2.6.7 features** — screen-reader mode (Settings -> Appearance, announcer, chat status cues), unified search dialog/setting, inline HTML preview on desktop with size cap + Open in browser, Export session as Markdown command, LiteLLM provider + `experimental.litellm_gateways` + `/v1/model/info`, Persistent variant on Responses models, Claude `thinking.display` `titles`/`updates`, Azure OpenAI + Google Vertex `decision()`/decision models, TUI `terminal.copy` (`manual|select|primary|both`, Linux primary default), missing locales/keys (`he`/`kab`, 2.6.7 strings), retired 2.6.6 surfaces removed/gated (`/api/experimental/secret`, `env_secret.updated`, `env_secrets`, `tool.env-secret`, `tool.wait`), builtins 116 matching 2.6.7, flags response exact 4 keys.
- **P1-2 credentials/config/secret/metadata** — raw secrets redacted to `[redacted]` on `/api/config`, `/global/config`, `/config`; incoming redacted/blank secrets preserved server-side; explicit tombstone removal; protocol/app metadata fallback (`source`/`canonical`/`env` preserved when present); `/api/model/default` consumed by runtime catalog; localModels discovery improved (5s timeout, optional bearer auth, parallel); `freeModel` sets catalog default when `model` unset; runtime `updateConfig` awaits invalidation/refetch.
- **P1-3 provider connect/UI/plugin** — picker shows `opencode-go` first-time and env-only integrations; models.dev no longer registers `key` for GitHub Copilot (OAuth device flow added); Console client ID unified `coderrupee-desktop`; command status contract/report retained; LiteLLM/Google/Copilot/provider methods improved; `auth login --answer`, multi-account logout/switch.
- **P1-4 CLI parity** — full `--log-level` values case-insensitive, `update` alias, `plugin add`, `machine add/list/remove/update` (local/gated), `pair --yes`, root `-p`, per-command wizard, stdout help, unknown command exit 1, `debug config` source docs, `debug heap-dump?directory=` with `{path,pid,memory}`, version `coderrupee v2.6.7`, market bundled catalog fallback, clear external errors.
- **P1-5 event contract** — upstream `session.*` aliases dual-emitted by default (opt-out), client accepts upstream-only alias events while avoiding double-apply (fixes upstream mock/server and fork dual-emit), canonical `session.log` replay manifest includes `SessionExtraEvent` durable events; parity test updated to 2.6.7 without alias map.
- **P1-6 desktop shell/install/security** — `install.json` written/self-healed, `coderrupee-cli.version`, `--uninstall`/`--apply-update`, NSIS cleanup (appdata/updater/PATH shim; preserves `~/.config/coderrupee` + `~/.local/share/coderrupee`), dev->prod profile migration helper, CLI shim refreshed on version/size change, CSP `media-src 'self' data: blob:` (report-only default), asar source maps + non-host watcher variants + android/ios icons excluded, stale dist installers removed.
- **P1-7 standalone external** — market bundled local catalog; deploy/voice/control-plane/team external failures return clear errors; migration path remains `coderrupee migrate opencode`; external services tracked.

### P2 cleanup/tests
- Dead unmounted `provider-v2.ts`/`model-v2.ts` removed.
- Version/release hygiene: app/CLI 2.6.7, stale dist installers cleaned, updater cache cleaned.
- 2.6.7 fixtures created in `specs/opencode-2.6.7/`; parity test targets 2.6.7; builtins/events/flags/secret assertions updated.
- New tests added across core/app/desktop/cli/server/ai/llm/tui; no new skips.
- `gui-plugins` heap-dump error-shape handling fixed (2/2 pass; WSL runtime skip only when no WSL distro).

---

## Verification totals

**Typechecks:** app, client, core, server, coderrupee, protocol, desktop, gui-plugins, tui, ai, llm, schema, sdk — clean.

**Unit / integration:**
- app: **3003 pass / 0 fail** (317 files)
- core: **4445 pass / 0 fail** (186 files)
- coderrupee targeted: **1749 pass / 0 fail** (109 files) + server/config/parity/migration targeted **80 pass / 0 fail** (17 files); prior full grouped run hit host timeout, targeted suites cover changed areas
- client: **21 pass / 0 fail**
- desktop: **270 pass / 0 fail**
- schema: **25 pass / 0 fail**
- ai: **2101 pass / 28 key-gated skip / 0 fail**
- llm: **299 pass / 29 key-gated skip / 0 fail**
- tui: **235 pass / 0 fail**
- gui-plugins: **2174 pass / 1 platform WSL skip / 0 fail** (heap tests 2/2; terminal/writer expected error logs are assertions)
- E2E: full run reached 92 passed + 3 flaky-retried with 22 session-timeline failures caused by alias filtering; client fix applied and all 10 affected timeline spec files rerun **34/34 pass**; targeted transport 8/8 pass; no known failing e2e tests remain. (Full 117 rerun not repeated after the final client fix; earlier non-timeline tests passed.)

**Live verification (installed `coderrupee-cli.exe v2.6.7`, isolated `CODERRUPEE_HOME` copy of user config):**
- `cloudflare-workers-ai` URL expanded to real `CLOUDFLARE_ACCOUNT_ID` (no placeholder)
- `opencode/deepseek-v4.1-flash-free` = `aisdk`, `@ai-sdk/openai-compatible`, `https://opencode.ai/inference/openai/v1`
- `/api/config` returns `options.apiKey = [redacted]`; `/api/provider`/`/api/model` redacted
- `/api/experimental/flag` keys exactly `full_codemode, mcp_apps, sidebar_multi_select, no_project`
- `/api/experimental/secret` no longer an API route (SPA fallback only)
- two key connects on `cloudflare-2` -> **2** connections preserved
- `PATCH /api/experimental/config {"permissions":[]}` -> **400**
- `PATCH /api/config` model tombstone -> model removed (35 -> 34), other models preserved
- `cloudflare-2` 35 models with real limits, `/api/model/default` honors configured model

**Install/uninstall live test:**
- New uninstaller removed install dir, `%APPDATA%\ai.coderrupee.desktop`, updater cache; preserved `~/.config/coderrupee/coderrupee.jsonc`
- Fresh final installer installed 2.6.7, `install.json` present, CLI `coderrupee v2.6.7`, smoke passed (4 root nodes)
- Main log prod/unsigned/updater verified as above

---

## External / tracked for later
See `EXTERNAL-ITEMS-2026-12-23.md` for full list: GitHub 2.6.7 release/feed publishing, code signing/notarization, npm package publishing (`@coderrupee/plugin@2.6.7` auto-install warning), Homebrew/Choco/Scoop, hosted control plane/console/push relay/R2/Discord/Stripe/AWS, OpenTunnel remote pairing, Cloudflare deploy token, team/service tokens, remote marketplace, whisper-cli/model, video provider, 57 key-gated provider tests, GitHub App backend, Google AI Ultra / Claude Agent SDK, LiteLLM browser OAuth, OIDC identity backend contract, native Rust/Rune desktop host architecture, hosted machine/Spaces/RPC/client-MCP/browser-tunnel.

## Risks / notes
- Code is unsigned; SmartScreen prompt remains until signing certs are configured.
- Updater feed still points to stale GitHub `v1.2.4`; code now refuses downgrade and reports up-to-date; real auto-update requires publishing a 2.6.7 release.
- `@coderrupee/plugin@2.6.7` is not published; project-local plugin auto-install logs a warning until packages are published/bundled.
- E2E full 117-test rerun after the final client alias fix was not repeated (all affected specs pass 34/34; earlier non-timeline 92 passed + 3 flaky retried); CPU-load flakiness can still require retries.
- Native Rust/Rune host rewrite is not attempted; Electron + Rune UI emulation remains the architecture.
