/**
 * Assembles `site/out`, the directory Cloudflare Pages serves.
 *
 * The Pages workflow and a manual deploy must produce the same tree, so both call this script instead of repeating a
 * list of `cp` lines: a page added to `site/` is published by being listed here, and nothing is silently left behind.
 *
 * Docs are built separately (`packages/web` with `DOCS_STATIC=1`) and copied in afterwards, because that build is slow.
 */

import { cp, mkdir, rm, stat } from "node:fs/promises"
import path from "node:path"

const site = import.meta.dir
const out = path.join(site, "out")

const files = [
  ["../install", "install"],
  ["index.html", "index.html"],
  ["zen.html", "zen.html"],
  ["go.html", "go.html"],
  ["emblem.svg", "emblem.svg"],
  ["inbox.html", "inbox.html"],
  ["account.html", "account.html"],
  ["spend.html", "spend.html"],
  ["crashes.html", "crashes.html"],
]

await rm(out, { recursive: true, force: true })
await mkdir(path.join(out, "team"), { recursive: true })

for (const [from, to] of files) {
  await cp(path.join(site, from), path.join(out, to))
}

await cp(path.join(site, "inbox.json"), path.join(out, "team", "inbox.json"))

// The changelog needs a GitHub token in CI; a local run without one still produces the file from local tags.
await Bun.$`bun ${path.join(site, "generate-changelog.ts")} ${path.join(out, "changelog.json")}`.quiet()

const schema = path.join(site, "..", "packages", "coderrupee", "script", "schema.ts")
await Bun.$`bun ${schema} ${path.join(out, "config.json")} ${path.join(out, "tui.json")}`.cwd(
  path.join(site, "..", "packages", "coderrupee"),
).quiet()

// Docs are optional: a fresh checkout has no build yet, and CI builds them in a later step.
const docs = path.join(site, "..", "packages", "web", "dist", "docs")
if (await stat(docs).then(() => true, () => false)) {
  await cp(docs, path.join(out, "docs"), { recursive: true })
}

const published = (await Array.fromAsync(new Bun.Glob("*").scan({ cwd: out }))).sort()
console.log(`site/out: ${published.join(", ")}`)
