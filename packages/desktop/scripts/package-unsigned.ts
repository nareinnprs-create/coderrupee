#!/usr/bin/env bun
import { $ } from "bun"
import { existsSync, readFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { checkPackagedAsar, packagedAsarPaths } from "./check-package"
import { cleanStaleDistInstallers, CLI_VERSION_FILE } from "./utils"
import { verifyBuiltChannel } from "./verify-build"

const packageDir = join(import.meta.dir, "..")
const pkg = await Bun.file(join(packageDir, "package.json")).json()

// Bake the channel/unsigned flags into out/main before electron-builder runs. Previously these
// were only set for electron-builder, so `bun run build` left a dev-channel, signed-path bundle
// inside the "prod" package.
process.env.CODERRUPEE_CHANNEL = "prod"
process.env.CODERRUPEE_UNSIGNED = "1"
process.env.CODERRUPEE_VERSION ??= pkg.version

const removed = await cleanStaleDistInstallers(join(packageDir, "dist"))
if (removed.length) console.log(`removed stale dist installers: ${removed.join(", ")}`)

rmSync(join(packageDir, "out"), { recursive: true, force: true })
await $`bun ./scripts/prebuild.ts`
if (!existsSync(join(packageDir, CLI_VERSION_FILE))) {
  throw new Error(`Missing ${CLI_VERSION_FILE}; prebuild did not bundle the CLI version`)
}
await $`bun x electron-vite build`
verifyBuiltChannel({ outDir: join(packageDir, "out"), channel: "prod", unsigned: true })

const flags = process.argv.slice(2)
if (flags.length === 0) {
  await $`bun x electron-builder --config electron-builder.config.ts`
} else {
  await $`bun x electron-builder ${flags} --config electron-builder.config.ts`
}

for (const asar of packagedAsarPaths(join(packageDir, "dist"))) {
  const result = checkPackagedAsar(asar)
  console.log(`verified ${asar}: ${result.entries} files, no source maps`)
}

const asar = packagedAsarPaths(join(packageDir, "dist"))[0]
const version = asar ? readFileSync(join(packageDir, CLI_VERSION_FILE), "utf8").trim() : undefined
if (version) console.log(`packaged CLI version ${version}`)
