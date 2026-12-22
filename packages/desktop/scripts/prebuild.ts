#!/usr/bin/env bun
import { $ } from "bun"

import {
  downloadCliToResources,
  downloadRtkToResources,
  downloadSkillsToResources,
  resolveChannel,
  syncLocalCliToResources,
} from "./utils"

const channel = resolveChannel()
// Packaged prod/beta builds embed the desktop version (2.6.7) in the in-asar server instead of a
// timestamped pseudo-version; explicit CODERRUPEE_VERSION still wins.
if (channel !== "dev") {
  process.env.CODERRUPEE_VERSION ??= (await Bun.file("./package.json").json()).version
}
await $`bun ./scripts/copy-icons.ts ${channel}`
await $`bun ./scripts/copy-metainfo.ts ${channel}`

await $`cd ../coderrupee && bun script/build-node.ts`
const localCli = await syncLocalCliToResources(channel)
if (channel === "dev" && !localCli) await downloadCliToResources()
// Bundled but off: the shell tool only uses it when the user enables `stack.rtk`.
await downloadRtkToResources()
await downloadSkillsToResources()
