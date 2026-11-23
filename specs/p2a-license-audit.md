# P2a - bundled-stack license audit

Scope: the four third-party tools the Active Stack (section P) ships or invokes, checked for
redistribution terms before any binary or skill file is bundled into the installer.

Checked 2026-11-22 against each project's published repository metadata and license files.

## Verdict

**All four may be bundled.** Every one is a permissive license (Apache-2.0 or MIT) with no
copyleft, no field-of-use restriction, and no redistribution fee. Obligations are attribution
only.

| Tool | Source | Version basis | License | Redistribution | Verdict |
|---|---|---|---|---|---|
| RTK (**`rtk-oss` edition**) | github.com/rtk-ai/rtk | `develop` @ 2026-11-22 | Apache-2.0 only | permitted | BUNDLE `rtk-oss` |
| Graphify | github.com/Graphify-Labs/graphify | `v8` @ 2026-11-22 | Apache-2.0 (+ NOTICE, LICENSE-MIT) | permitted | BUNDLE |
| Strix (skills) | github.com/usestrix/strix | `main` @ 2026-11-22 | Apache-2.0 | permitted | BUNDLE |
| Ponytail | npm `@dietrichgebert/ponytail` | 5.3.3 | MIT | permitted | BUNDLE |

### RTK is dual-licensed - ship the OSS edition only

The GitHub license metadata says Apache-2.0, but that is only the primary `LICENSE`. The README's
edition table is authoritative:

| Download | Licence | Contains |
|---|---|---|
| `rtk-<target>` | **Apache-2.0 + BUSL-1.1** | hook core, command filters, **and** `rtk-engine` (`engine/`, BUSL) |
| `rtk-oss-<target>` | **Apache-2.0 only** | hook core and every command filter, no engine |
| `rtk-proxy-<target>` | BUSL-1.1 | proxy daemon, never bundled with either `rtk` |

BUSL's additional use grant covers running the engine *as part of the `rtk` binary*, but not using
it "on its own, or inside another product" before the Change Date. Bundling the full binary inside
CoderRupee sits on the wrong side of that line, so:

- **Ship `rtk-oss`.** It keeps every command filter (all the compression we need) and drops the
  pipeline engine, which we do not use.
- **Never ship `rtk-proxy`** (BUSL).
- If we later need the engine, that is a commercial conversation with `contact@rtk-ai.app`, not a
  bundling decision.

This is why the audit checks the README's licence section, not just the repo's license metadata.

## First-party rules (no third-party license)

The stack also ships three rules artifacts that are ours, not vendored: **Caveman** output
discipline, the **noise-filter**, and **graphify-first** navigation.

- **Caveman** - the canonical text is `~/.config/opencode/skills/caveman/SKILL.md` (734 bytes:
  no greetings, telegraphic phrasing, bullets over prose, never compress away correctness or
  safety warnings). It is not present in the ECC skill bundle (`affaan-m/ECC`, MIT) or in the
  Ponytail package, so there is no upstream to attribute; it is authored locally.
- **noise-filter / graphify-first** - same status: local rules text.

Verdict: **SHIP**, with no license file and no third-party attribution. Keep them in the
first-party rules path (`rules/`), not in `third-party/`, so the notices screen never implies an
upstream author. If any of the three is later replaced by an upstream copy, re-run this audit and
add that upstream's notice.

## Per-tool obligations

### RTK - Apache-2.0 (`rtk-oss` edition)
- Ship the upstream `LICENSE` verbatim.
- Ship the upstream `DISCLAIMER.md` (present in the repo root; it is part of the distributed
  artifact upstream ships).
- No `NOTICE` file exists, so no NOTICE propagation is required.
- Ship the `rtk-oss` build, never the full `rtk` (which links the BUSL `rtk-engine`) and never
  `rtk-proxy`.
- State that the bundled binary is unmodified. If we ever patch it, Apache-2.0 §4(b) requires a
  prominent change notice.

### Graphify - Apache-2.0 with a NOTICE
- Ship `LICENSE`, `NOTICE`, and `LICENSE-MIT` verbatim. The NOTICE records copyright
  "Safi Shamsi and the Graphify contributors" and that portions remain available under MIT.
- Do not strip the NOTICE - Apache-2.0 §4(d) makes it mandatory when the work ships a NOTICE.
- The `/graphify` skill files are part of the same repository and carry the same license.

### Strix - Apache-2.0
- Ship the upstream `LICENSE` verbatim alongside the nine bundled skill files.
- No `NOTICE` file exists.
- **Runtime is not redistributed.** P3b runs Strix in CI (scan our own app); the scanner images
  and Python package are pulled at run time by CI, not shipped to users. Only the skill files
  (P3c) are redistributed, so no additional terms apply to the gate itself.
- Strix is an offensive-security tool: our own use is against our own app only. Keep that scope
  statement in the skill docs so staff do not point it at third parties.

### Ponytail - MIT
- Ship the MIT copyright + permission notice verbatim (the package's `LICENSE`).
- P2d bakes the *behavior* (rules text) into our default agent rules; keep the MIT notice in the
  rules file's attribution header and in the third-party notices list.

## What this unblocks

- **P2b** (bundle RTK) - cleared.
- **P2c** (bundle Graphify + Strix skills) - cleared, subject to shipping the three notice files
  above.
- **P2d** (bake Ponytail + Caveman rules) - cleared; MIT notice for Ponytail, no notice for
  Caveman.
- **P3a** (`/graphify` command) - cleared.
- **P3b** (Strix release gate in CI) - not a redistribution question; still needs the founder's
  go-ahead to gate releases.
- **P3c** (Strix skills on demand) - cleared.

## Implementation requirement (applies to P2b/P2c/P2d)

Add a `third-party/` directory to the shipped app with:

```
third-party/
  RTK/LICENSE
  RTK/DISCLAIMER.md
  graphify/LICENSE
  graphify/NOTICE
  graphify/LICENSE-MIT
  strix/LICENSE
  ponytail/LICENSE
```

The RTK entry documents the `rtk-oss` edition; the full `rtk` and `rtk-proxy` builds never ship.

and surface the same list in the in-app notices screen (the settings/about notices already
render crates/npm attributions), so the attribution ships with every installer.

First-party rules ship separately, with no license file:

```
rules/
  caveman.md
  noise-filter.md
  graphify-first.md
```

## Re-check triggers

Re-run this audit when any of the four bumps a major version, or if the bundled artifacts start
diverging from upstream (a local patch turns "redistribute" into "distribute a modified work",
which adds the Apache-2.0 §4(b) change notice).
