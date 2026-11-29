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
