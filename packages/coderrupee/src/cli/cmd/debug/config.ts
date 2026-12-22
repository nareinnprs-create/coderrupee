import { EOL } from "os"
import path from "node:path"
import { Effect } from "effect"
import { Flag } from "@coderrupee/core/flag/flag"
import { Global } from "@coderrupee/core/global"
import { effectCmd } from "../../effect-cmd"
import { InstanceRef } from "@/effect/instance-ref"
import { ConfigPaths } from "@/config/paths"
import { ConfigParse } from "@/config/parse"
import { ConfigManaged } from "@/config/managed"
import { redactConfig } from "./redact"

export type ConfigSource =
  | { type: "document"; path?: string; info: unknown }
  | { type: "directory"; path: string }

async function readOptional(file: string) {
  const handle = Bun.file(file)
  if (!(await handle.exists())) return undefined
  return handle.text().catch(() => undefined)
}

export function parseConfigDocument(text: string, source: string) {
  return ConfigParse.jsonc(text, source)
}

export const collectConfigSources = Effect.fn("Cli.debug.configSources")(function* (input: {
  directory: string
  worktree?: string
}) {
  const sources: ConfigSource[] = []
  const seen = new Set<string>()
  const addDocument = (file: string, text: string) => {
    if (seen.has(file)) return
    seen.add(file)
    sources.push({ type: "document", path: file, info: redactConfig(parseConfigDocument(text, file)) })
  }
  const addFile = Effect.fnUntraced(function* (file: string) {
    if (seen.has(file)) return
    const text = yield* Effect.promise(() => readOptional(file))
    if (text === undefined) return
    addDocument(file, text)
  })

  for (const name of ["config.json", "coderrupee.json", "coderrupee.jsonc"]) {
    yield* addFile(path.join(Global.Path.config, name))
  }
  if (Flag.CODERRUPEE_CONFIG) yield* addFile(Flag.CODERRUPEE_CONFIG)
  if (!Flag.CODERRUPEE_DISABLE_PROJECT_CONFIG) {
    for (const file of yield* ConfigPaths.files("coderrupee", input.directory, input.worktree).pipe(Effect.orDie)) {
      yield* addFile(file)
    }
  }
  const directories = yield* ConfigPaths.directories(input.directory, input.worktree).pipe(Effect.orDie)
  for (const dir of directories) {
    if (dir.endsWith(".coderrupee") || dir === Flag.CODERRUPEE_CONFIG_DIR) {
      for (const name of ["coderrupee.json", "coderrupee.jsonc"]) {
        yield* addFile(path.join(dir, name))
      }
    }
    sources.push({ type: "directory", path: dir })
  }
  if (process.env.CODERRUPEE_CONFIG_CONTENT) {
    sources.push({
      type: "document",
      info: redactConfig(parseConfigDocument(process.env.CODERRUPEE_CONFIG_CONTENT, "CODERRUPEE_CONFIG_CONTENT")),
    })
  }
  const managedDir = ConfigManaged.managedConfigDir()
  for (const name of ["coderrupee.json", "coderrupee.jsonc"]) {
    yield* addFile(path.join(managedDir, name))
  }
  return sources
})

export const ConfigCommand = effectCmd({
  command: "config",
  describe: "list configuration sources",
  handler: Effect.fn("Cli.debug.config")(function* () {
    const ctx = yield* InstanceRef
    const directory = ctx?.directory ?? process.cwd()
    const sources = yield* collectConfigSources({ directory, worktree: ctx?.worktree })
    process.stdout.write(JSON.stringify(sources, null, 2) + EOL)
  }),
})
