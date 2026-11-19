# L1.4 — Old-frontend customization inventory (pre-re-base)

Committed per the L. Sequencing rule: "L1.4 inventory (first thing, before any deletion)".
This document is the preserve-list for L1.1 (re-base onto upstream `v2.2.7`) and the retire-list
of surfaces the re-base replaces. Produced 2026-11-17 against fork HEAD (`release-prep`) and
upstream tag `v2.2.7` (`fedc6f20`, fetched to `origin`).

## Sources compared

| Side | Ref | `packages/app` files |
|---|---|---|
| Fork (CoderRupee v2 frontend) | `release-prep` HEAD | 673 tracked |
| Upstream 2.2.7 | tag `v2.2.7` (`fedc6f20`) | 1,264 |

- Paths shared by both sides: 71
- Fork-only paths (customizations): 602 total — **380 runtime source files** (`src/`, no
  `.test`/`.stories`/`e2e`), the rest e2e/performance specs, stories, docs
- 2.2.7-only paths (what the re-base brings in): 1,193

Upstream 2.2.7 `packages/app/src` layout: `runtime/` 233 (global-sync, persistence,
request-queue, health-machine, i18n runtime, server runtime), `session/` 194, `shell/` 139,
`settings/` 102, `composer/` 71, `providers/` 65, `home/` 40, `workspaces/` 40,
`new-session/` 35, `voice/` 34, `servers/` 27, `usage/` 9. Upstream also ships
`packages/gui-plugins` (1,034 files — the K0 substrate L1.2 ports), new `theme`, `util`,
`nav-menus`, `patchmark`, `plugin-browser`, `plugins`, `latex` packages, and
`packages/app/src/runtime/i18n/` (64 locale files — replaces the fork's `src/i18n/`).

## Fork-only customizations to preserve (the keep-list)

### 1. i18n set (L1.4 differentiator: "100+ language i18n set")
- `packages/app/src/i18n/` — 65 locale files (`en.ts` + 64 translations), key inventory grown
  by J-series items (J6 model-picker, J10 tokens/s, J14 badges). Upstream keeps 64 locales at
  a different path with a smaller key set.
- **Preserve**: carry fork `src/i18n/*.ts` into the 2.2.7 `src/runtime/i18n/` slot (rename/
  re-path), keep the fork's larger key inventory, then re-apply L3.5 re-branded strings and
  L3.9 propagation on top.

### 2. Engine compat layer (L1.3 seed — already exists in embryo)
- `src/utils/server-protocol.ts` — `detectServerProtocol` (v2 vs v1 probe)
- `src/utils/server-compat.ts` — `createCompatibleApi` (v2/v1 unified surface)
- Wired through `src/context/server-sdk.tsx` (protocol detection per server connection)
- `src/utils/server-health.ts`, `server-errors.ts`, `server-scope.ts` — health probe, error
  shaping, per-server scoping
- **Preserve + extend (L1.3)**: verify every route the 2.2.7 frontend calls exists on the
  CoderRupee engine; extend `server-compat.ts` where routes diverge. Known divergences to
  check: engine has no `/api/experimental/*` surface (upstream stats/voice/hooks endpoints),
  no `fork_session_id` column (stats/rebase SQL must use `parent_id`).

### 3. Session view (fork-rewritten, carries J-series investment)
- `src/pages/session/` — 78 fork-only files: `timeline/` (22 — virtualizer, benchmarks),
  `composer/` (15 — v2 composer), `v2/` (6), plus session page root
- `src/components/prompt-input/` + `prompt-input-v2.tsx` — composer implementation
- `src/components/session-*` — session page furniture
- **Decision**: the fork session view is the current product surface with J1–J15 polish
  (timeline verbosity J9, TPS display J10, /btw, /goal, quote composer). Preserve as a ported
  panel/feature on the new base OR keep the fork session view as the initial session surface
  until parity is proven — decision at L1.1 execution, do NOT silently delete.

### 4. Contexts (fork sync + state machinery)
- `src/context/global-sync/` — bootstrap, child-store, event-reducer, eviction,
  home-session-index, mcp (fork's server-sync architecture)
- `src/context/file/` — watcher, tree-store, view-cache, content-cache, path
- `src/context/server.tsx` + server connection state, `src/context/tabs.tsx` (titlebar tabs,
  J7/J8/J14/J16 investment), `src/context/permission*` (J14 auto-approve gave-up), `comments`,
  `directory-sync`, `command`
- `src/context/settings.tsx` — fork settings incl. `permissions.autoApprove` (J14 seed)
- **Preserve**: these implement the CoderRupee multi-server sync model. The 2.2.7
  `runtime/global-sync` supersedes some of it; L1.1 must map fork contexts → new runtime or
  keep them as the data layer behind the new shell.

### 5. Utils (engine/infra glue with tests)
`server-compat`, `server-protocol`, `server-health`, `server-errors`, `server-scope`,
`server.ts(x)`, `persist`, `scoped-cache`, `refcount`, `session-export` (J16 slice(0,250)),
`session-message`, `session-route`, `session-title`, `terminal-websocket-url`, `terminal-writer`,
`worktree`, `draft-store`, `file-manager`, `menu-dismiss-controller`, `sound`, `toast`,
`solid-dnd`, `aim`, `base64`, `id`, `path-key`, `search-keydown`, `time`, `uuid`, `worktree`,
`comment-note`, `diffs`, `prompt`.

### 6. Components (dialogs + surfaces with CoderRupee logic)
`dialog-connect-provider` (J16 size normalization), `dialog-manage-models`,
`dialog-select-model*` family, `dialog-export-session` (J16 filename cap), `dialog-fork`,
`dialog-release-notes`, `dialog-settings`, `dialog-usage-exceeded`, `dialog-select-server`,
`dialog-select-directory-v2`, `dialog-select-file`, `dialog-select-mcp`,
`dialog-edit-project*`, `dialog-agent-dashboard`, `dialog-command-palette-v2` (+frecency),
`file-tree-v2*`, `directory-picker*`, `debug-bar`, `help-button`, `external-link`,
`titlebar-tab-strip` + `titlebar-tab-*` (J7/J8/J16 tabs), `recently-closed-tabs-menu`,
`session-read-menu-item`, `terminal.tsx`, `windows-app-menu.tsx`, `settings-*`.

### 7. WSL surface (K1e-equivalent, already built)
`src/wsl/` — 8 files: add-server-probes, context, dialog-add-server (+css), settings-model,
settings, types. **Preserve**; re-surface on the new shell as a panel (K1e slot).

### 8. Brand + assets
- `src/assets/` (4 files — brand marks), `brand/tokens/brand-tokens.json` (L2.2 source of
  truth, referenced by roadmap), TUI logo/splash assets (L3.6 keeps)
- `packages/web/` — 703 files: server pages (docs landing, go/zen/index pages — L3.7 targets)

### 9. e2e/performance (J-series verification assets)
- `e2e/performance/timeline-stability/` (18 specs), `e2e/performance/timeline/` (benchmarks),
  `e2e/performance/` config — port onto the new session view or consciously retire with the
  J-series features they protect.

### 10. Docs
- `V1_API_MIGRATION.md`, `create-effect-simplification-spec.md` — historical; archive, don't
  carry into the new base.

## Retire-list (replaced by 2.2.7; delete during L1.1, not before)

- `src/pages/layout-new.tsx`, old `home/`, old `session/` page roots once 2.2.7
  `shell/home/session` render the same flows
- `src/components/settings-v2/` (incl. the 401-prone diagnostics fetch — roadmap names it)
- Old `dialog-select-directory.tsx` (superseded by v2), old `prompt-input.tsx` if v2 composer
  wins, `dialog-select-model-unpaid.tsx` (superseded by unpaid-v2)
- Old `src/i18n/` path once locales move to `src/runtime/i18n/`
- Duplicate file-tree/prompt-input v1 implementations after parity check

## L1.4 retire half — executed (post-re-base, 2026-11-19)

Import-graph verification (entry.tsx → shell/routes routes.tsx): 0 of 87 `pages/` files
reachable from the app entry; every fork-era page surface is dead code. Corrections to the
pre-re-base conclusions above:

- `components/settings-v2/` — post-re-base it is DEAD (its importers — settings-dialog,
  settings-general, settings-keybinds — are themselves unwired). Deleted the settings-v2
  surfaces; kept `parts/list.tsx`, `parts/row.tsx`, `settings-v2.css` because kept
  `dialog-manage-models.tsx` and `settings-keybinds.tsx` import them.
- `dialog-select-model-unpaid.tsx` — its only importer was `prompt-input.tsx` v1 (deleted);
  clean delete.
- `file-tree.tsx` v1 parity check FAILED: `file-tree-v2.tsx` imports its helpers
  (`pathToFileUrl`, `withFileDragImage`, `Kind`) and kept
  `pages/session/session-side-panel.tsx` renders the v1 component. Retained; revisit when
  session-side-panel ports.

Deleted (32 files): `pages/layout-new.tsx`, `pages/layout.tsx`, `pages/session.tsx`,
`pages/new-session.tsx`, `pages/error.tsx`, `pages/error-description.ts`,
`pages/directory-layout.tsx`, `pages/home-session-archive.ts`, `pages/home-session-open.ts`,
`pages/home/**` (10), `components/settings-v2/**` minus parts+css (10),
`components/dialog-select-directory.tsx`, `components/prompt-input.tsx`,
`components/dialog-select-model-unpaid.tsx`.

Patches (6 sites):
- `components/settings-dialog.tsx` / `components/settings-general.tsx`: dynamic import of the
  deleted `settings-v2/index` retargeted to kept `dialog-settings.tsx` (v1); the v2-preview
  affordance in settings-general removed; orphaned `useDialog`/`useParams` cleanup.
- `components/directory-picker.tsx`: v1 modal fallback collapsed to the already-lazy v2
  dialog (retire-list: v1 superseded by v2); orphaned `useSettings` cleanup.
- `context/server-sync.tsx`: `InitError` type rehomed to `utils/server-errors.ts`
  (pages/error deleted; server-sync was the only consumer, type-only).
- `pages/session/composer/session-composer-region-controller.ts`: `PromptInputState` now
  imported from `components/prompt-input/contracts.ts`.

Retained (do-not-silently-delete port material, keep-list item 3): `pages/session/**`
(timeline/composer/v2 — J-series), `pages/new-session/*` sub-controllers, `pages/layout/*`
helpers (imported by kept dialog/titlebar components), `pages/session/helpers.ts` +
`session-layout.ts` + `agent-tree.ts`. Old `src/i18n/` locale merge remains tracked under
L1.4/L3.9 — not part of this pass.

Gates: app typecheck 0 (official runner), vite build green, client tests 16/16.

## Locale math

Fork app i18n: 65 files; upstream 2.2.7 `runtime/i18n`: 64 files. Fork carries the richer key
inventory (J-series keys). Locale *codes* overlap almost 1:1; the port is path + key-merge
work, tracked as L1.4/L3.9.

## Re-base mechanical shape (for L1.1)

1. Branch `l1-rebase` from `release-prep`.
2. Replace `packages/app/src` with 2.2.7 `packages/app/src` (minus upstream e2e/stories as
   decided), then re-apply the keep-list above.
3. Add upstream packages the 2.2.7 app imports: `gui-plugins`, `theme`, `util`, `nav-menus`,
   `patchmark`, `plugin-browser`, `plugins`, `latex` (+ `stories` optionally).
4. Wire compat: keep `utils/server-compat.ts` + `utils/server-protocol.ts` and
   `context/server-sdk.tsx` as the transport; L1.3 verifies each 2.2.7 call against the engine.
5. Run `bun install` at root; resolve workspace additions (new packages' deps).
6. `bun run typecheck` in app; `vite build`; then L1.2 panels, L2 themes, L3 branding.

## Open decisions for L1.1 execution

- Fork session view vs 2.2.7 session view as the initial surface (item 3).
- Fork `context/global-sync` vs upstream `runtime/global-sync` as the data layer (item 4).
- `packages/llm`, `packages/sdk-next`, `packages/llm`-adjacent fork-only packages are engine/
  CLI-side and NOT affected by the app re-base (engine untouched per approved plan).
