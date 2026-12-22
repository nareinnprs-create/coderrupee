# CoderRupee 2.6.7 Parity — External / Deferred Items (tracked for later)

**Timestamp:** 2026-12-23 (post-fix pass)  
These items cannot be completed purely in this repository/device because they require external accounts, credentials, publishing rights, hosted services, or a separate architecture track. Local behavior is implemented with clear errors/fallbacks where possible; no fake success or stubs were added.

## Publishing / release / signing
- **GitHub 2.6.7 release feed**: `packages/desktop/resources/app-update.yml` targets `nareinnprs-create/coderrupee`; latest published release is still `v1.2.4` (2026-11-12). No 2.6.7 release or assets have been published. Desktop updater code now refuses non-newer versions (verified `manual update check { version: '1.2.4', currentVersion: '2.6.7', newer: false }`), so no downgrade; actual 2.6.7 auto-update requires publishing a 2.6.7 release with matching `latest.yml` and assets.
- **Code signing / notarization**: Windows/Azure Trusted Signing, Apple Developer ID/notarization certificates are not configured on this device. Internal build is intentionally unsigned; `UNSIGNED_BUILD` path is used. SmartScreen warnings remain until signed.
- **npm package publishing**: `@coderrupee/plugin` (local 2.0.0), `@coderrupee/sdk` (local 2.0.0), and CLI packages are not published at 2.6.7. Config auto-install for project-local plugin SDK currently tries `@coderrupee/plugin@2.6.7` and fails with `No matching version found` (logged as background dependency install warning). Publishing 2.6.7 packages (or bundling a local SDK resolver) requires npm registry rights.
- **Homebrew / Chocolatey / Scoop**: `coderrupee upgrade --method brew|choco|scoop` reports not published; requires external package-manager accounts/repos.
- **Public hosted control plane / console / push relay / R2 feed / Discord / Stripe / AWS**: not hosted for CoderRupee; local control-plane/push equivalents exist. Hosted services require deployment and credentials.

## External network services / credentials
- **OpenTunnel remote pairing**: `pair --remote`, `service set remote true` remain unsupported without an OpenTunnel service; CLI now returns a clear error and accepts `--yes/-y` surface. Local pairing links work.
- **Cloudflare deploy**: `coderrupee deploy` requires `CLOUDFLARE_API_TOKEN` (and account/project access); local validation reports the missing token clearly.
- **Team/control-plane commands**: `stats --push`, `account-keys`, `who`, `share`, `control-plane` team flows require `CODERRUPEE_SERVICE_TOKEN`/hosted endpoint.
- **Marketplace**: `coderrupee market` now defaults to a bundled real catalog; remote `coderrupee.opraiz.com/marketplace.json` is still an external service and returns HTML, handled with a clear error.
- **Voice**: realtime provider calls require provider API keys; CLI `voice transcribe` requires external `whisper-cli` binary + model (`ggml-base.bin` not installed); hosted GPT-Live voice requires `CODERRUPEE_VOICE_LIVE_BASE_URL`. `voice say` uses Windows SAPI locally.
- **Video generation**: `generate.video` requires a configured OpenAI-compatible video provider (503 otherwise).
- **Provider live verification**: 57 recorded provider tests remain key-gated (28 `ai` + 29 `llm`) and require real provider API keys/cassettes; no live provider calls were made.
- **GitHub App / PR automation backend**: not deployed; CLI reports clearly.
- **Hosted Google AI Ultra / `google-ai-plan`**: requires hosted Google account/service; local plugin remains unavailable; tracked external.
- **Claude Agent SDK (`claude-agent`)**: requires `@anthropic-ai/claude-agent-sdk`/external method; local Claude subscription support remains via existing `claude-code` provider.
- **LiteLLM browser OAuth dynamic registration**: key/env integrations, named gateways, and `/v1/model/info` discovery are implemented; interactive browser OAuth registration is not implemented (external LiteLLM auth flow).
- **OIDC sign-in status UI**: backend/protocol identity contract does not exist in this fork; no fake UI was added. Needs external identity-provider contract/decision before UI wiring.

## Architecture track (separate decision)
- **Native Rust/Rune desktop host**: upstream 2.6.7 uses `opencode-desktop.exe` (343 KB) + `opencode-desktop.dll` (167 MB) + Bun `opencode-cli.exe` (273 MB) with external `i18n/` and `install.json`; CoderRupee remains Electron 42.3.3 + Rune UI emulation (`app.asar`, in-asar v1 sidecar, optional CLI background service). Rebuilding a native shell (Rust/Tauri-class host, WebView2 assets, native IPC/update/install/CLI lifecycle) is a separate architecture project, not a bug fix; current Electron implementation is complete for this pass.
- **Machine / iroh, Spaces, RPC, client MCP, browser tunnel**: hosted/architecture surfaces documented in `specs/opencode-2.6.7/parity-skip-list.md`; local CLI `machine` registry is implemented/gated, remote worker transport remains external.

## Platform/test environment notes
- **WSL runtime test** `gui-plugins/src/wsl/runtime.test.ts` uses `test.skipIf(!distro)` and skips only when no WSL distro is available on the host.
- **E2E timing**: heavy timeline/Electron fixtures can be flaky under CPU saturation and retry; full suite runs on `PLAYWRIGHT_PORT=3011` (port 3000 is used by an unrelated dev server).
- **Live uninstaller of the newly installed build**: NSIS cleanup script compiled and helper script validated; previous uninstall was done with the old uninstaller, then old appdata was cleaned manually. A final live uninstall/reinstall cycle of the new build can be repeated when convenient.
