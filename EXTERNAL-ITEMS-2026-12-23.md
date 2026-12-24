# CoderRupee 2.6.7 Parity - External / Deferred Items (tracked for later)

**Timestamp:** 2026-12-25 06:05 +08:00 (2.6.8 update)  
These items cannot be completed purely in this repository/device because they require external accounts, credentials, publishing rights, hosted services, or a separate architecture track. Local behavior is implemented with clear errors/fallbacks where possible; no fake success or stubs were added.

## 2026-12-25 update — CoderRupee 2.6.8 released (unsigned, all OS)

- **DONE — GitHub `v2.6.8`**: published `2026-12-24T21:59:51Z`, latest, 33 assets (Windows x64/arm64, macOS x64/arm64, Linux x64/arm64, CLI archives, `latest*.yml`); tag `v2.6.8` -> `a57da5ee74437ec3119bd0fc2491b5fb1705a8fb`; workflow run `51668766206` success. Windows x64/arm64 installers verified unsigned (cert size 0).
- **DONE — npm 2.6.8**: `coderrupee-ai`, `@coderrupee/{sdk,plugin,ui}`, and all 9 `@coderrupee/coderrupee-*` platform packages at `2.6.8` with `latest` tag.
- **DONE — Homebrew/Docker**: tap `coderrupee.rb` `2.6.8` with matching sha256; GHCR `:2.6.8`/`:latest` multi-arch `linux/amd64`+`arm64`.
- **DONE — Cloudflare Pages/DNS**: `cloudflare-fix.yml` run `51652830731`; `https://coderrupee.opraiz.com/changelog.json` verified HTTP 200.
- **DONE — Branding/parity local items**: all approved M1–M25 local items (Secrets page removal, deep links, Vite env, missing-directory crash, locale/WSL/SSH/plugin-browser/provider/docs/hosted packages branding, installer notices + InstallLocation, publish hardening, Graphify skill, preview CLI rename) completed in commits `a33d52b4dd`, `a993aa89e3`, `36dce76a8c`, `b9a7fc84cf`; device upgraded to 2.6.8 and verified prod/unsigned/up-to-date with CLI `coderrupee v2.6.8`.
- **OPEN — external only**: code signing/notarization (Apple/Azure cert secrets), AUR (`AUR_KEY`), Tauri `latest.json` (`TAURI_SIGNING_PRIVATE_KEY`), Chocolatey/Scoop accounts, STRIX gate (`vars.STRIX_LLM`), hosted control plane/console/push relay/R2/Discord/Stripe/AWS, OpenTunnel/team tokens/remote marketplace, whisper-cli/model + hosted voice/video providers, GitHub App/Google AI Ultra/Claude Agent SDK/LiteLLM OAuth/OIDC backend, machine/iroh remote transport/Spaces/RPC/client MCP/browser tunnel, 57 key-gated provider live tests, native Rust/Rune host rewrite.
- **Keep (legal/attribution)**: `THIRDPARTY_LICENSES.txt`, `THIRD_PARTY_NOTICES.md`, vendored plugin NOTICE files, `migrate opencode`/migration code, `specs/opencode-2.6.7/*`; upstream provider endpoint/model IDs `opencode`/`opencode-go` kept for compatibility until a CoderRupee-owned endpoint/ID migration is approved.
- **DONE — device cleanup**: removed `coderrupee.db.bak-20261225` (714 MB), `Local Storage.stale-20261225`, `coderrupee.window….dat.stale-20261225` after 2.6.8 verification.
- **DONE — dev branch sync**: remote `dev` force-synced to `984f92495c` (`v2-completion` + docs); `publish.yml` push trigger limited to `beta` + `workflow_dispatch` so dev pushes cannot publish previews.

## Publishing / release / signing
- **DONE — GitHub 2.6.7 release feed**: `v2.6.7` published 2026-12-24T17:13:38Z (not draft/prerelease, latest) by Actions run `51625499350` on branch `v2-completion`; tag `v2.6.7` -> `608f14d9293ec9fdb1b1456f8be26b6f42e62ba9` (parent `71936292d5`). Assets cover Windows x64/arm64, macOS x64/arm64 (dmg/zip/blockmap/app.tar.gz), Linux x64/arm64 (AppImage/deb/rpm), CLI zips/tarballs, and `latest.yml`, `latest-mac.yml`, `latest-linux.yml`, `latest-linux-arm64.yml`. All artifacts are unsigned. Release: https://github.com/nareinnprs-create/coderrupee/releases/tag/v2.6.7
- **DONE — npm 2.6.7 packages**: `coderrupee-ai`, `@coderrupee/sdk`, `@coderrupee/plugin`, `@coderrupee/ui`, and all 9 `@coderrupee/coderrupee-{darwin,linux,windows}-{x64,arm64}*` platform packages published at `2.6.7` with `latest` dist-tag. Published `coderrupee-ai@2.6.7` postinstall verified to resolve `@coderrupee/coderrupee-${platform}-${arch}`.
- **DONE — Homebrew tap + Docker**: `nareinnprs-create/homebrew-tap` `coderrupee.rb` updated to `2.6.7` (formula class fixed to `Coderrupee`; macOS sha256 corrected in tap commit `0263599e02` to the ad-hoc signed release zips). GHCR `ghcr.io/nareinnprs-create/coderrupee:{2.6.7,latest}` is a multi-arch index for `linux/amd64` + `linux/arm64`.
- **Code signing / notarization (OPEN)**: Windows/Azure Trusted Signing and Apple Developer ID/notarization certificates are not configured. Release policy is intentionally unsigned on all OS (`CODERRUPEE_UNSIGNED=1`); Windows x64/arm64 installers verified with no Authenticode security directory. SmartScreen/Gatekeeper warnings remain until cert secrets are added.
- **AUR (OPEN)**: `AUR_KEY` secret is not configured; publish job skipped AUR cleanly. Needs an AUR account key.
- **Tauri `latest.json` (OPEN)**: `TAURI_SIGNING_PRIVATE_KEY` is not configured, so `latest.json` was skipped. Unsigned desktop updater uses GitHub `releases/latest` + `latest*.yml`, not `latest.json`; Tauri clients need the signing key.
- **Chocolatey / Scoop (OPEN)**: no publish scripts/accounts exist in repo; `coderrupee upgrade --method choco|scoop` still reports not published.
- **STRIX security gate (OPEN)**: `vars.STRIX_LLM` / `STRIX_LLM_API_KEY` absent; `security` job skipped in the release run.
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
