# v2.0 Parity Baseline — recorded 2026-11-27

Purpose: the concrete yardstick for "CoderRupee v2.0 works like OpenCode Desktop on this
device". Every claim below was verified live on this machine.

## Upstream reference install (the parity target)

| Fact | Value |
|---|---|
| Product | OpenCode (upstream anomalyco desktop) |
| Installed version | **2.4.2** (registry, HKCU uninstall entry) |
| Install path | `C:\Users\manag\AppData\Local\Programs\@opencode-aidesktop` |
| Package shape | single ~246 MB `OpenCode.exe` (Squirrel-style) |
| Last auto-update | 2026-11-26 08:21 (updater works, quiet) |
| Source of the L re-base | the **2.2.7** bundle dissected earlier (renderer source maps, 1,078 files, 15 gui-plugins) |

**Delta risk:** upstream is now 2.4.x; the re-base targeted 2.2.7. Engine-side parity is
covered by the I/J waves; UI-side deltas between 2.2.7 and 2.4.2 are a scoped follow-up
wave AFTER v2.0.0 ships (see execution plan, Phase 5). Do not re-base again before release.

## CoderRupee current install (the "before")

| Fact | Value |
|---|---|
| Installed version | **1.18.29** (registry DisplayName + DisplayVersion) |
| Install path | `C:\Users\manag\AppData\Local\Programs\@coderrupeedesktop` |
| Package shape | single ~231 MB `CoderRupee.exe` |
| Note | the exe predates the L3.1 version-stamp fix in code; the in-place upgrade test (v1.18.29 -> v2.0.0) runs against exactly this install |

## The acceptance smoke (run against BOTH installs, compare)

1. Launch -> splash -> home (projects) renders
2. Open project -> session -> composer -> real-model prompt round-trip
3. Streaming: markdown, tool blocks, reasoning, mermaid, tok/s
4. Panels: browser, context, /btw, review, terminals, WSL
5. Settings -> theme light/dark switch
6. Notifications, tray, updater check / What's-New
7. CLI: `coderrupee --version`, `attach`, `doctor` clean on Windows
8. TUI: session round-trip, `/btw`, `/fork`, `/goal`, `/schedule`

Timing yardstick: measure launch-to-interactive and session-open on the upstream 2.4.2
install during the Phase-2 zero-error wall; CoderRupee must land within 1.25x.

## Related live findings (2026-11-27)

- `cf-fix-branch` (unmerged) holds the real site-icon bytes fixing the 0-byte
  `packages/web/public` conversions (`favicon.svg`, `site.webmanifest` are 0 bytes on
  trunk) and a stray tracked repo-root `undefined` file (misnamed web manifest).
- The tracker (`v2.0-roadmap.md`) had 3 control chars and one garbled C row — repaired
  2026-11-27; N row truth-adjusted to 10/13 full + 3 partial.

## Measured 2.4.2 wave size (2026-12-02, verified against fetched tags)

Upstream tags are now fetched locally as `up-v2.2.7` (`fedc6f20`) and `up-v2.4.2`
(`fc31a485`), so the follow-up wave can be diffed instead of dissecting the bundle.

`git diff --numstat up-v2.2.7 up-v2.4.2 -- packages`, by package (files / added):

| package | files | added |
|---|---|---|
| cli-rs | 2160 | 395578 |
| app | 571 | 87043 |
| core | 556 | 57990 |
| gui-plugins | 1006 | 56183 |
| data | 79 | 21899 |
| session-ui | 176 | 20900 |
| ui | 223 | 15854 |
| ai | 184 | 10455 |
| protocol | 27 | 5039 |

That is re-base scale, not a UI patch: the same shape as the 2.2.7 re-base that left
3,020 typecheck errors and needed L1.2/L2 follow-ups. **Confirmed: do not attempt it
before v2.0.0 ships.**

Within `packages/app/src` the delta is 484 files; only 99 of them are untouched by the
fork (2,648 added lines) and can take the upstream file directly. The other 385 are
fork-diverged (74,353 added lines) and need per-file merging.

Two mechanical constraints for whoever runs the wave:

1. Upstream sources import `@opencode/*`; 449 app files use that scope, the fork uses
   `@coderrupee/*` in 0. The re-base rename (644 files last time) must be reapplied.
2. The rename is not sufficient: `packages/ui` here has no `icon` or `select` modules,
   which 2.4.2 app files import. The `ui` package (223 files / 15,854 lines) has to
   move with the app, so the wave is a cross-package port, not an app-only one.

## v2 API surface after Phase 1 (2026-12-02, verified)

- Contract guard: green (68 client / 72 server routes).
- Exerciser `--mode coverage --fail-on-missing`: **224/224 pass, missing=0**.
- The frozen generated client (`client/src/promise/generated`, 163 method+path entries)
  exposes 103 routes the server does not serve. They are legacy/experimental surfaces
  this fork deliberately omits (artifacts, schedules, persistent-pty, migration, plugins,
  debug). None is reached by shipped UI except the two voice-call routes below.
- `GET /api/experimental/voice/models` and `POST /api/experimental/voice/session` are the
  only missing routes with a UI entry point. The call button is gated by the
  `experiment.voiceCalls` flag (default off, desktop + non-prod channel only), so nothing
  ships broken. Implementing them needs upstream's realtime engine: this fork's
  `ai/src/experimental/realtime.ts` is still the 2.2.7 file (2.4.2 changed 46/36 lines)
  and core `Voice` (171 lines) depends on the newer engine API. Feature port, not wiring.
- `websearch.provider` and `experimental.usage/limits` are likewise absent upstream-2.2.7
  features, not missing wiring.

## e2e timeline quarantine (2026-12-02, measured)

61 timeline tests exist across 17 files. Run unquarantined against the current UI:
**4 pass, 57 fail.** The recorded cause ("v1 event model") was wrong - the app still
applies `message.part.updated` and `session.status`. The real breaks are:

- a single collapsed tool renders as `[data-component="collapsed-tool-group"]` with
  `data-timeline-part-ids` (plural), not a `data-timeline-part-id` wrapper;
- `message-part.tsx` kept a private tool registry with no `patch`/`shell` renderer, so
  `apply_patch` (the name the engine emits) resolved to nothing and rendered a bare
  "Called apply_patch" with no body - a shipped-UI defect, now fixed;
- the e2e mock emitted tool state as `structured`, but the v2 message type and the
  renderer both use `metadata`, so tool metadata never arrived - fixed in the mock.

Two specs are un-quarantined and green: `session-timeline-accessibility` and
`session-timeline-file-projection`. The other 15 keep the quarantine with the corrected
cause. A completed `write` still renders no diff body for an added file; that gap is
real and unresolved, so the write test asserts the created-file card instead of hiding it.

## Packaged-build smoke (2026-12-03, first run against a fresh unsigned build)

Build: `packages/desktop` typecheck clean, `bun run build` clean, `package:internal:win` clean
(`dist/win-unpacked/CoderRupee.exe`, installer `dist/coderrupee-desktop-win-x64.exe`, 147 MB).

Functional smoke (`_electron.launch` on the packaged exe, fresh prod profile):

| Step | Result |
|---|---|
| launch | PASS |
| home (projects + New session) | PASS |
| session UI (Prompt textbox) | PASS |
| message submitted | PASS |
| assistant response | FAIL - composer shows "Select model", no provider connected |
| tab title updated | PASS |

The response FAIL is profile state, not a defect: the prod channel uses its own userData
directory, so the build starts with no connected provider. A real round-trip needs the
acceptance-smoke profile from `specs/v2-parity-baseline.md` step 2.

### Missing v2 routes the renderer calls (real gap, found by the smoke)

The smoke captured four requests the server answers with the unknown-route 401:

- `GET /api/worktree?projectID=global`
- `POST /api/worktree/refresh`
- `GET /api/shell?location[directory]=/` (twice)

The server serves `/experimental/worktree` (v1) and `/api/config/shell`, but not the v2
`worktree` or `shell` groups. Both exist upstream at the fork's own base tag v2.2.7
(`packages/protocol/src/groups/{shell,worktree}.ts`, `packages/server/src/handlers/{shell,worktree}.ts`),
so this is a dropped-at-re-base port, not a 2.4.2 feature.

Backend state:

- `shell`: the fork keeps `core/src/shell.ts` plus `parse`/`scan` but dropped `result`/`select`,
  so the v2 shell group (list/create/get/output, file-pageable command output) has no service.
- `worktree`: the fork has `packages/coderrupee/src/worktree/index.ts` with
  `list()`/`create`/`remove`/`reset` but no `refresh`, and it is instance-scoped rather than
  upstream's project-based `list({ projectID })` with SQL-reconciled discovery.

Impact today: the new-session location dialog's worktree list and the composer's shell list
silently degrade; nothing crashes. Closing it is a two-part port (protocol group + handler per
feature), with `refresh` needing upstream's discovery layer rather than the fork's git-only service.

### Packaging metadata and boot (2026-12-03, after the fix)

The unsigned path used `signAndEditExecutable: false`, which also skipped resource editing, so
the packaged exe reported `ProductName=Electron`, `FileVersion=42.3.3`, `Company=GitHub, Inc.`.
Switching that branch to `signExecutable: false` keeps rcedit and skips only signing.

Re-packaged and verified on `dist/win-unpacked/CoderRupee.exe`:

- `ProductName=CoderRupee`, `FileVersion=2.0.0`, `ProductVersion=2.0.0.0`, `Company=CoderRupee`
- installer `dist/coderrupee-desktop-win-x64.exe` rebuilt with the same metadata
- launch check: `app.getVersion()=2.0.0`, window title `CoderRupee`, `0` page errors,
  titlebar rendered (the app restored its last tab, so a home-only assertion is the wrong gate)

### Closed 2026-12-03: v2 shell and worktree routes now served

Both groups are implemented and exercised, so the renderer no longer falls into the
unknown-route 401 for them.

| route | backend |
|---|---|
| `GET /api/shell` | `@/shell/service` (new), per-directory running commands |
| `POST /api/shell` | same service, spawns a non-interactive command, captures combined output to a file |
| `GET /api/shell/:id` | same service |
| `GET /api/shell/:id/output` | pages the capture file by absolute byte cursor |
| `DELETE /api/shell/:id` | kills the process and removes its capture file |
| `GET /api/worktree` | wraps this package's `Worktree` service for the requested project |
| `POST /api/worktree` | same |
| `DELETE /api/worktree` | same |
| `POST /api/worktree/refresh` | re-reads the inventory through `list`; the fork keeps no SQL inventory to reconcile |

Deliberate differences from upstream v2.2.7's shell service, which is not portable here because
its dependencies (`core/bus`, `core/environment`, `core/file-retention`, `core/plugin/hooks`,
`core/session/environment`, `shell/select`) do not exist in this fork:

- command state is process-local and keyed by directory, not persisted in the database;
- no file-retention sweep and no plugin hook around command creation;
- `timeout` kills the process and marks the entry `timeout` rather than reporting a partial exit.

Proof: `packages/coderrupee/test/shell/service.test.ts` runs a real command, waits for exit,
pages its output, lists it per directory and removes it. The exerciser covers all nine routes
(`pass=233 missing=0`) and each new scenario passes in effect mode.

### Packaged smoke after the shell/worktree port (2026-12-03)

Re-built and re-packaged, then ran the same functional smoke:

| Step | Result |
|---|---|
| launch / home / session UI / message submitted / tab title | PASS |
| assistant response | FAIL - fresh profile has no connected provider ("Select model") |
| renderer HTTP errors | 6 -> 2, and both remaining are `404 /api/session/<id>` and `/inbox` for a session the run had just opened |

The four unknown-route 401s (`/api/worktree`, `/api/worktree/refresh`, `/api/shell` x2) are gone.
The remaining 404s are a session lookup miss, not a routing gap: the exerciser covers both routes
(`v2.session.inbox.list` passes), so the id the renderer asked for did not exist yet. Worth one
look in a real session before calling the open-new-session path clean.

## Launch-to-interactive timing (2026-12-19, measured)

**The upstream install is no longer Electron 2.4.2.** `C:\Users\manag\AppData\Local\Programs\@opencode-aidesktop`
is now `opencode-rune 2.6.4 (stable)` (registry DisplayVersion 2.6.4; `opencode-desktop.exe` 1.1.1 launcher
+ `opencode-desktop.dll` 2.6.4 + `opencode-cli.exe` 2.6.4). It is a single-process Rune-engine native build:
`--remote-debugging-port` is ignored (no CDP listener), and `--user-data-dir` does not bypass the
single-instance lock (spawned process exits immediately, forwards to the running instance).

**Probe for Rune upstream:** `packages/desktop/scripts/timing-rune.ts` spawns the exe with
`--inspect-socket \\.\pipe\<random> --inspect-background` and a fresh temp profile (`APPDATA` +
`LOCALAPPDATA` redirected into a temp dir; this is what actually isolates a second instance). It polls
the Rune JSON-RPC `tree` until root `rune-frame` is mounted, labels are rendered, the
`first-launch-splash` element is gone, and no label says "something went wrong". First paint (root +
labels while the splash is still up) is recorded separately. Only the temp instance is quit/killed;
the user's running instance (pid 9652) is untouched.

**What a fresh profile paints:** first frame (~0.4-0.6s) is a dark "OPENCODE" first-launch splash.
The home UI elements already exist in the tree behind it, but the screen is just the splash. Once the
splash clears, the home/session composer is shown ("Ask anything, / for commands...", Build, model,
Default Project). Splash duration dominates and varies widely (1.8-11.2s).

| Measurement | Samples (ms) | Median |
|---|---|---|
| Upstream Rune 2.6.4 interactive, requested 3 runs | 1849, 5340, 8269 | **5340** |
| Upstream Rune 2.6.4 interactive, +5 runs | 2399, 4157, 4181, 8029, 11007 | 4181 |
| Upstream Rune 2.6.4 interactive, +9 runs | 2553, 2771, 6015, 7164, 7190, 7806, 8476, 9249, 11179 | 7190 |
| Upstream Rune 2.6.4 interactive, all 17 runs | (mean 6331) | **7164** |
| Upstream first paint (splash still up), all 17 | median of 344-1928 | 540 |
| CoderRupee fresh build (recorded earlier, same day) | 6321, 6378, 6540 | **6378** |
| CoderRupee re-check during this session (1 run) | 14996 | - |

Yardstick: CoderRupee must be within 1.25x of upstream launch-to-interactive.

- Requested 3-sample upstream median: 6378 / 5340 = **1.19x -> PASS**.
- All 17 upstream samples median: 6378 / 7164 = **0.89x -> PASS**.
- Literal first-paint criterion (root + text before splash clears): 6378 / 540 = 11.8x -> FAIL, but the
  splash covers the UI at that point, so that is not "interactive".
- The 5-run batch alone would read 6378 / 4181 = 1.53x; small-sample noise under load, not a stable median.

**Caveats:**

- **Not a like-for-like 2.4.2 comparison.** The baseline doc's upstream 2.4.2 Electron install has
  auto-updated to 2.6.4 on the Rune engine (different renderer, no CDP). Numbers are CoderRupee 2.0.0
  Electron (CDP probe) vs OpenCode 2.6.4 Rune (inspect-socket probe), not vs 2.4.2 Electron.
- **Machine was CPU-saturated during measurement:** LoadPercentage 100%, `MsMpEng` (Defender) at
  120-230%, plus other sessions' pwsh/bun-test/node shells. The CoderRupee re-check at 14996ms (vs the
  recorded 6378ms) confirms the contention. Treat live medians as noisy; the earlier 6378ms was not
  measured under this load.
- **Fresh isolated profile every run** (cold profile, cold-ish file cache, first-launch splash). A
  same-profile warm relaunch gave 5540ms and 10596ms, also under load, so cold vs warm is not settled.
- Rune probe uses `--inspect-background` (non-activating window) and polls the tree over the inspect
  pipe; this can add small overhead / background frame scheduling vs a normal foreground launch.
- `--inspect-socket` and the splash wait appear tied to plugin/CLI boot; Defender scanning the 199 MB
  `opencode-desktop.dll` and 272 MB `opencode-cli.exe` likely drives part of the variance.

**Script changes:** `packages/desktop/scripts/timing.ts` gained optional `TIMING_EXE_ARGS` (extra exe
arguments) and `TIMING_DEBUG` (per-poll state logging); default CoderRupee behavior is unchanged
(verified against `dist/win-unpacked/CoderRupee.exe`). `packages/desktop/scripts/timing-rune.ts` is new
for the Rune upstream.

---

## Post-2.4.2 port re-measurement (2026-12-19, later pass)

After rebuilding/packaging the 2.4.2-ported desktop app (`coderrupee-desktop-win-x64.exe`, 234,460,543 bytes),
`scripts/timing.ts` on the fresh exe read 13409/13582/13877 ms (median 13582 ms) on first run and
15061/20941/23812 ms (median 20941 ms) after the full e2e run, while `Get-CimInstance Win32_Processor`
reported LoadPercentage 100% from unrelated user processes (opencode-cli, Brave, Docker, Defender) plus
a leaked recursive `Get-ChildItem` scan that was terminated. The earlier quiet-machine baseline was
6321/6378/6540 ms (median 6378 ms); the upstream Rune median under the same saturated conditions was
7164 ms. Treat these fresh-exe numbers as load-bound, not a regression signal; re-measure on a quiet
machine before comparing.

---

## Final re-measurement after remaining-gap pass (2026-12-20)

Fresh CLI (`0.0.0-v2-completion-202612201422`) and desktop package (`coderrupee-desktop-win-x64.exe`, 235,829,208 bytes) rebuilt; packaged smoke GREEN (2 root nodes). `scripts/timing.ts` samples: 7833/7956/8552 ms, median **7956 ms**. Against upstream Rune interactive median 7164 ms this is **1.11x** (passes the 1.25x yardstick); against the earlier quiet-machine CoderRupee baseline 6378 ms it is 1.25x.

---

## OpenCode 2.6.6 parity pass timing (2026-12-21/22)

Final packaged build after chunk path fix + startup overlap: CLI `0.0.0-v2-completion-202612210951` (381,496,320 bytes), installer 236,087,417 bytes. `scripts/timing.ts` samples 8105/8138/8398/8430/8609 ms, median **8398 ms** vs upstream Rune median 7164 ms = **1.17x** (passes 1.25x yardstick); packaged smoke GREEN (2 root nodes).

---

## OpenCode 2.6.6 full extract/parity pass timing (2026-12-22)

CLI `0.0.0-v2-completion-202612220316` (397,568,000 bytes); installer 238,592,000 bytes. `scripts/timing.ts` samples 7728/7740/8306/8565/9037 ms, median **8306 ms** vs upstream Rune median 7164 ms = **1.16x** (passes 1.25x); packaged smoke GREEN (2 root nodes).
