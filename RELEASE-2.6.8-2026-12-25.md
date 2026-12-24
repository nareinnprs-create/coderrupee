# CoderRupee 2.6.8 — Branding, Parity & Unsigned Multi-OS Release

**Report timestamp:** 2026-12-25 06:05 +08:00 (2026-12-24 22:05 UTC)  
**Branch:** `v2-completion` (release built from `b9a7fc84cfc334e8bb710dafce25bad03b98d54d`)  
**Release workflow:** GitHub Actions `publish.yml` run **51668766206** (`workflow_dispatch`, `version=2.6.8`) — **SUCCESS**  
**Release:** https://github.com/nareinnprs-create/coderrupee/releases/tag/v2.6.8 — published `2026-12-24T21:59:51Z`, not draft, not prerelease, latest.  
**Tag:** `v2.6.8` → `a57da5ee74437ec3119bd0fc2491b5fb1705a8fb` (`release: v2.6.8`, parent `b9a7fc84cf`).

---

## 1. Approved scope executed

All approved items from the master list were implemented locally where possible; external items requiring unavailable credentials/services remain tracked in `EXTERNAL-ITEMS-2026-12-23.md`.

### Functional / device
- **M1 / G1** — prepared `2.6.8` release containing the post-2.6.7 fixes; desktop version is now baked from `CODERRUPEE_VERSION` (`extraMetadata.version`) so release artifacts match the requested version.
- **M2 / G2** — removed the broken Settings → Secrets tab, panel, command and search entries (`?tab=secrets` now falls back to General); the removed `/api/secret` route is no longer reachable from the UI.
- **M3 / B6** — `coderrupee://` deep links now parse correctly (legacy `opencode://` accepted as alias) with tests.
- **M4 / B7** — renamed undefined `VITE_OPENCODE_*`/`OPENCODE_CHANNEL` env usage to `VITE_CODERRUPEE_*`, defined renderer env in `electron.vite.config.ts`, set plugin-host `app.name` to `coderrupee`.
- **06c7755526** — `FileSystem` location layer boots when a saved project directory is missing (core + server regression tests).
- **Browser proxy auth** — fixed realm mismatch: `gui-plugins/src/browser/network.ts` now matches `CoderRupee Browser Proxy` (plugin proxy sends that realm).
- **Device state** — stale `C:/Users/manag/33STREET` session rows migrated to `C:/Users/manag/33STREET-V1.3`; stale window state/Local Storage reset (backups retained; see cleanup list).

### Branding (100% CoderRupee)
- **M6–M10** — 56 locale files `opencode2` → `coderrupee`; 63 locales `$OPENCODE_WORKTREE_*` → `$CODERRUPEE_WORKTREE_*`; 3 About copyrights + Indonesian locale fixed to Opraiz/CoderRupee; 63 debug locales + env vars renamed `CODERRUPEE_DESKTOP_*` (legacy fallback); WSL locale “Opencode” → “CoderRupee”.
- **M11** — `@coderrupee/plugin-browser` description/skill/proxy realm/temp prefix/README rebranded; plugin id `coderrupee.browser` with legacy `opencode.browser` config mapping.
- **M12** — WSL/SSH internals: `CODERRUPEE_*` env, username, markers, discovery paths, build env, cache paths; legacy OpenCode discovery removed.
- **M13/M14** — provider labels `opencode` → “CoderRupee”, `opencode-go` → “CoderRupee Go” in catalog/integration; `CODERRUPEE_API_KEY` preferred over legacy `OPENCODE_API_KEY`; `CoderRupee` export alias; `CODERRUPEE=1` env; `experimental.coderrupee_event_aliases` preferred with legacy fallback; `CODERRUPEE_EVENT_ALIASES` preferred.
- **M15** — hosted `console/web/stats/enterprise/mail` packages rebranded (Anomaly/`anoma.ly`/`sst.dev`/upstream Discord → Opraiz/CoderRupee); share page uses CoderRupee mark; web docs share URLs updated from `opncd.ai`.
- **M16** — `SECURITY.md` advisories link; README/install docs use `coderrupee-ai`; `bin/opencode` renamed `bin/coderrupee`; preview CLI `lildax` renamed `coderrupee-preview`; postinstall shim names fixed; icons README updated; config schema descriptions rebranded; Graphify bundled skill rewritten to CoderRupee; tips removed that pointed at upstream OpenCode/Anomaly products.
- **M18** — `THIRD_PARTY_NOTICES.md` + `THIRDPARTY_LICENSES.txt` shipped in app `resources/`; NSIS ARP `InstallLocation` written; tests added.

### Release hardening (M17)
- Pinned `@tauri-apps/cli@2.13.1` in `finalize-latest-json.ts`.
- Docker/AUR/Homebrew publish failures are logged and no longer abort release finalization; Homebrew header updated.
- Release is finalized before optional `dev` branch version sync; tag push uses force; dev sync failure is non-fatal.
- Added workflow fallback `Ensure release is published` step (runs when desktop assets uploaded).
- Release body includes explicit unsigned-builds note.
- Old broken `release-unsigned-mac` workflow disabled remotely.

### External completed
- **E7 / Cloudflare Pages + DNS** — `cloudflare-fix.yml` run **51652830731** succeeded; `https://coderrupee.opraiz.com/changelog.json` verified HTTP **200**.

---

## 2. Commits

- `06c7755526` — fix(core): keep locations bootable when project directory is missing
- `a33d52b4dd` — feat(release): complete 2.6.8 branding, parity and unsigned multi-OS release readiness (332 files)
- `a993aa89e3` — fix(release): bake requested release version into desktop artifacts
- `36dce76a8c` — chore(web): replace upstream share icon with CoderRupee mark
- `b9a7fc84cf` — fix(branding): close audit gaps in browser proxy, docs and CLI surfaces

---

## 3. Verification performed

- Typechecks passed: `app`, `core`, `coderrupee`, `server`, `schema`, `ai`, `desktop`, `gui-plugins`, `plugin-browser`, `cli`.
- Targeted tests passed:
  - core: `models-dev`, `event-alias` (8 pass)
  - app: `console`, `model-label`, `deep-links/machine`, settings `route` + `search-results` (59 pass)
  - coderrupee: provider + config-v2 (113 pass)
  - ai: provider opencode + exports (9 pass)
  - desktop: electron-builder config + deep-links (36 pass)
  - gui-plugins: wsl/ssh/debug targeted (29 pass; live WSL VM test skipped/timeout on host)
  - plugin-browser: 91 pass
- Branding audit: read-only subagent audit found browser proxy realm mismatch, Indonesian About copyright, README install package, CLI codenames, docs `opncd.ai`, Figma id, config descriptions, Graphify skill; all fixed in `b9a7fc84cf`.
- Cloudflare site check: HTTP 200 after fix.

---

## 4. Release run 51668766206 — published

- **Status:** success (all jobs success; `security` skipped because `vars.STRIX_LLM` is unset; `sign-cli-windows` ran unsigned no-op).
- **Release:** `v2.6.8` published `2026-12-24T21:59:51Z`, latest, not draft/prerelease. Notes include unsigned warning and highlights.
- **Assets (33):**
  - Windows: `coderrupee-desktop-win-x64.exe` 226,675,378; `coderrupee-desktop-win-arm64.exe` 209,628,564 (+ blockmaps); CLI `coderrupee-windows-{x64,x64-baseline,arm64}.zip`.
  - macOS: `coderrupee-desktop-mac-{x64,arm64}.{dmg,zip,app.tar.gz}` (+ blockmaps); CLI `coderrupee-darwin-{x64,x64-baseline,arm64}.zip`.
  - Linux: `coderrupee-desktop-linux-x86_64.{AppImage,rpm}`, `coderrupee-desktop-linux-amd64.deb`, `coderrupee-desktop-linux-arm64.{AppImage,deb,rpm}`, `coderrupee-desktop-linux-aarch64.rpm`; CLI `coderrupee-linux-{x64,x64-baseline,arm64}.tar.gz`.
  - Feeds: `latest.yml`, `latest-mac.yml`, `latest-linux.yml`, `latest-linux-arm64.yml` all `version: 2.6.8`.
- **Unsigned verification:** downloaded Windows x64/arm64 installer PEs parsed: security directory size `0` → **UNSIGNED**; no signing certs imported; `CODERRUPEE_UNSIGNED=1` enforced; macOS CLI ad-hoc signed only.
- **npm:** `coderrupee-ai`, `@coderrupee/sdk`, `@coderrupee/plugin`, `@coderrupee/ui`, and all 9 `@coderrupee/coderrupee-*` platform packages are `2.6.8` with `latest` dist-tag (verified via registry after processing).
- **GHCR:** `ghcr.io/nareinnprs-create/coderrupee:{2.6.8,latest}` OCI index with `linux/amd64` + `linux/arm64`.
- **Homebrew:** `nareinnprs-create/homebrew-tap` `coderrupee.rb` `version "2.6.8"`, `class Coderrupee`; macOS/Linux sha256 match release asset digests (`4a62e915…` x64, `4e202226…` arm64, `2e9a69b2…` linux x64, `326ed3b0…` linux arm64).
- **Skipped:** AUR (`AUR_KEY` unset), `latest.json` (`TAURI_SIGNING_PRIVATE_KEY` unset), STRIX security gate (`vars.STRIX_LLM` unset).
- **Cloudflare:** `coderrupee.opraiz.com/changelog.json` HTTP 200 after DNS fix run 51652830731.
- **Notes:** release body edited to include CoderRupee v2.6.8 highlights/unsigned warning before publication; publish script tag `v2.6.8` -> `a57da5ee7`; remote `dev` was then force-synced to `984f92495c` (`v2-completion` with docs), and `publish.yml` push trigger limited to `beta` + `workflow_dispatch` so dev pushes cannot publish previews.

---

## 5. Device install verification (2.6.8)

- **Installer:** `coderrupee-desktop-win-x64.exe` from release `v2.6.8`; silent install exit 0 at `2026-12-25T05:58:55+08:00`.
- **Installed files:** `CoderRupee.exe` ProductVersion `2.6.8.0` / FileVersion `2.6.8`; `Uninstall CoderRupee.exe` `2.6.8`; bundled `resources/coderrupee-cli.exe --version` → `coderrupee v2.6.8`; `coderrupee-cli.version` `2.6.8`; `resources/THIRD_PARTY_NOTICES.md` + `resources/THIRDPARTY_LICENSES.txt` present.
- **Registry:** `DisplayName=CoderRupee 2.6.8`, `DisplayVersion=2.6.8`, `InstallLocation=C:\Users\manag\AppData\Local\Programs\@coderrupeedesktop`, `Publisher=CoderRupee`.
- **App launch:** 6 `CoderRupee.exe` processes; main log `version: '2.6.8', packaged: true, channel: 'prod', unsigned: true`, userData `ai.coderrupee.desktop`, updater `2.6.8` up-to-date, stale updater cache cleaned; no renderer fatal errors, no `server.log` errors; only expected `server thrashing detected` warning during first load.
- **UI:** window opened normally; session UI rendered; What's New dialog showed live changelog content (Windows zip names) with Next / hide-future actions; prior device state/DB preserved.
- **Not verified on device:** Settings → Secrets removal visual click-through (covered by source/tests/typecheck; installed app built from fixed commit); deep-link click test; real-hardware installs on macOS/Linux/Windows ARM64 (CI builds/smokes only).
- **Device cleanup:** removed `coderrupee.db.bak-20261225` (714 MB), `Local Storage.stale-20261225`, `coderrupee.window….dat.stale-20261225` after 2.6.8 verification; installed `CoderRupee.exe` confirmed `NotSigned`.

---

## 6. Remaining external / tracked

See `EXTERNAL-ITEMS-2026-12-23.md`: signing/notarization, AUR_KEY, Tauri `latest.json` key, Chocolatey/Scoop, STRIX gate, hosted services, provider live keys, native Rust/Rune host, remote machine/Spaces/RPC/client-MCP/browser-tunnel.  
Known non-branding internal compatibility identifiers intentionally kept: provider/model ids `opencode`/`opencode-go`, `OPENCODE_API_KEY` legacy fallback, `opencode_event_aliases` legacy config, `opencode://` legacy scheme, `x-opencode-*` header stripping, `OpenCode*` SDK type/function names, `opencode.browser.dat` legacy restore read, upstream inference endpoint `https://opencode.ai/inference/systemone/v1` (no CoderRupee-owned endpoint exists), and legal attribution files.
