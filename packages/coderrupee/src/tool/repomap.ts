import { Effect, Schema } from "effect"
import path from "path"
import { FSUtil } from "@coderrupee/core/fs-util"
import { Git } from "@/git"
import { InstanceState } from "@/effect/instance-state"
import { RepoMap } from "@/session/repo-map"
import * as Tool from "./tool"

const MAX_FILE_BYTES = 200_000

export const Parameters = Schema.Struct({
  pattern: Schema.optional(Schema.String).annotate({
    description: "Only include files whose path contains this text (case-insensitive).",
  }),
})

export const RepoMapTool = Tool.define(
  "repomap",
  Effect.gen(function* () {
    const git = yield* Git.Service
    const fs = yield* FSUtil.Service

    return {
      description:
        "Show the repository structure: exported functions, classes and methods per source file, as a compact map. Use it to orient in an unfamiliar codebase before searching or reading files.",
      parameters: Parameters,
      execute: (params: Schema.Schema.Type<typeof Parameters>) =>
        Effect.gen(function* () {
          const ctx = yield* InstanceState.context
          const listing = yield* git.run(["ls-files"], { cwd: ctx.worktree })
          const filter = params.pattern?.toLowerCase()
          const entries: RepoMap.MapEntry[] = []
          for (const file of listing.text().split("\n")) {
            const trimmed = file.trim()
            if (!trimmed) continue
            if (filter && !trimmed.toLowerCase().includes(filter)) continue
            if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(trimmed)) continue
            const full = path.join(ctx.worktree, trimmed)
            const stat = yield* fs.stat(full).pipe(Effect.option)
            if (stat._tag === "None") continue
            if (stat.value.type === "Directory" || (stat.value.size ?? 0) > MAX_FILE_BYTES) continue
            const content = yield* Effect.promise(() => Bun.file(full).text().catch(() => ""))
            entries.push(RepoMap.extractSymbols(trimmed, content))
          }
          const map = RepoMap.render(entries, ctx.worktree)
          return {
            title: "repomap",
            metadata: { files: entries.length },
            output: map || "No matching source files.",
          }
        }),
    }
  }),
)
