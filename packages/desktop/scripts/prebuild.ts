#!/usr/bin/env bun
import { $ } from "bun"

import { downloadCliToResources, downloadRtkToResources, downloadSkillsToResources, resolveChannel } from "./utils"

const channel = resolveChannel()
await $`bun ./scripts/copy-icons.ts ${channel}`
await $`bun ./scripts/copy-metainfo.ts ${channel}`

await $`cd ../coderrupee && bun script/build-node.ts`
if (channel === "dev") await downloadCliToResources()
// Bundled but off: the shell tool only uses it when the user enables `stack.rtk`.
await downloadRtkToResources()
await downloadSkillsToResources()
