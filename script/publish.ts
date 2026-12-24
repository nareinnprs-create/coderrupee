#!/usr/bin/env bun

import { Script } from "@coderrupee/script"
import { $ } from "bun"
import { fileURLToPath } from "url"

console.log("=== publishing ===\n")

const dir = fileURLToPath(new URL("..", import.meta.url))
process.chdir(dir)
const tag = `v${Script.version}`

const pkgjsons = await Array.fromAsync(
  new Bun.Glob("**/package.json").scan({
    absolute: true,
  }),
).then((arr) => arr.filter((x) => !x.includes("node_modules") && !x.includes("dist")))

async function prepareReleaseFiles() {
  for (const file of pkgjsons) {
    let pkg = await Bun.file(file).text()
    pkg = pkg.replaceAll(/"version": "[^"]+"/g, `"version": "${Script.version}"`)
    // Internal-only packages (client, protocol, schema, script, httpapi-codegen) carry no
    // version, and `bun pm pack` cannot resolve `workspace:*` deps without one.
    if (!/"version":/.test(pkg)) pkg = pkg.replace(/("name":\s*"[^"]+",)/, `$1\n  "version": "${Script.version}",`)
    console.log("updated:", file)
    await Bun.file(file).write(pkg)
  }

  await $`bun install`
  await $`./packages/sdk/js/script/build.ts`
}

if (Script.release && !Script.preview) {
  await $`git fetch origin --tags`
  await $`git switch --detach`
}

if (!Script.preview) {
  await prepareReleaseFiles()

  console.log("\n=== cli ===\n")
  await $`bun ./packages/coderrupee/script/publish.ts`

  console.log("\n=== sdk ===\n")
  await $`bun ./packages/sdk/js/script/publish.ts`

  console.log("\n=== plugin ===\n")
  await $`bun ./packages/plugin/script/publish.ts`

  console.log("\n=== ui ===\n")
  await $`bun ./packages/ui/script/publish.ts`
}

if (Script.release && !Script.preview) {
  if (process.env.TAURI_SIGNING_PRIVATE_KEY) await $`bun ./packages/desktop/scripts/finalize-latest-json.ts`
  else console.log("TAURI_SIGNING_PRIVATE_KEY not set, skipping latest.json finalize")
  await $`bun ./packages/desktop/scripts/finalize-latest-yml.ts`
}

if (Script.release && !Script.preview) {
  await $`git commit -am "release: ${tag}"`
  await $`git tag -d ${tag}`.nothrow()
  await $`git tag ${tag}`
  await $`git push origin refs/tags/${tag} --force --no-verify`
  await new Promise((resolve) => setTimeout(resolve, 5_000))
  await $`git fetch origin`
}

if (Script.release) {
  // Finalize the GitHub release before optional dev-branch sync so a failed sync never strands a draft.
  if (Script.preview) await $`gh release edit ${tag} --draft=false --prerelease --repo ${process.env.GH_REPO}`
  else await $`gh release edit ${tag} --draft=false --latest --repo ${process.env.GH_REPO}`
}

if (Script.release && !Script.preview) {
  try {
    await $`git checkout -B dev origin/dev`
    await prepareReleaseFiles()
    await $`git commit -am "sync release versions for ${tag}"`
    await $`git push origin HEAD:dev --no-verify`
  } catch (error) {
    console.error("dev branch version sync failed; release is already published", error)
  }
}
