import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { FSUtil } from "@coderrupee/core/fs-util"
import { Context, Effect, Layer } from "effect"

import { InstanceState } from "@/effect/instance-state"
import { Git } from "@/git"
import { RepoMap } from "./repo-map"

import PROMPT_ANTHROPIC from "./prompt/anthropic.txt"
import PROMPT_DEFAULT from "./prompt/default.txt"
import PROMPT_BEAST from "./prompt/beast.txt"
import PROMPT_GEMINI from "./prompt/gemini.txt"
import PROMPT_GPT from "./prompt/gpt.txt"
import PROMPT_ASTRA from "./prompt/gpt-astra.txt"
import PROMPT_KIMI from "./prompt/kimi.txt"
import PROMPT_META from "./prompt/meta.txt"

import PROMPT_CODEX from "./prompt/codex.txt"
import PROMPT_TRINITY from "./prompt/trinity.txt"
import type { Provider } from "@/provider/provider"
import type { Agent } from "@/agent/agent"
import { Permission } from "@/permission"
import { Skill } from "@/skill"
import { AbsolutePath } from "@coderrupee/core/schema"
import { Location } from "@coderrupee/core/location"
import { LocationServiceMap, locationServiceMapLayer } from "@coderrupee/core/location-services"
import { Reference } from "@coderrupee/core/reference"
import path from "path"
import { nodeRuntimeNotice, packageNodeEngines } from "@coderrupee/core/util/node-runtime"
import { Config } from "@/config/config"
import { MCP } from "@/mcp"
import { stackRules } from "./stack"
import { PermissionV1 } from "@coderrupee/core/v1/permission"

export function provider(model: Provider.Model) {
  if (model.api.id.includes("muse")) {
    const name = model.api.id.includes("muse-glimmer") ? "Muse Glimmer" : "Muse Spark"
    return [PROMPT_META.replaceAll("{{MODEL_NAME}}", name)]
  }
  if (model.api.id.includes("gpt-4") || model.api.id.includes("o1") || model.api.id.includes("o3"))
    return [PROMPT_BEAST]
  if (model.api.id.includes("gpt")) {
    if (model.api.id.includes("gpt-6")) return [PROMPT_ASTRA]
    if (model.api.id.includes("codex")) {
      return [PROMPT_CODEX]
    }
    return [PROMPT_GPT]
  }
  if (model.api.id.includes("gemini-")) return [PROMPT_GEMINI]
  if (model.api.id.includes("claude")) return [PROMPT_ANTHROPIC]
  if (model.api.id.toLowerCase().includes("trinity")) return [PROMPT_TRINITY]
  if (
    model.api.id.toLowerCase().includes("kimi") ||
    ["kimi-for-coding", "moonshotai", "moonshotai-cn"].includes(model.providerID)
  )
    return [PROMPT_KIMI]
  return [PROMPT_DEFAULT]
}

/**
 * The project memory the agent sees every turn, from `.coderrupee/memory.md`. The newest lines win when the file is
 * longer than the cap, so an appended gotcha is never the one that falls off.
 */
export const MEMORY_LIMIT = 4_000

export function memorySection(text: string, limit = MEMORY_LIMIT) {
  const trimmed = text.trim()
  if (!trimmed) return undefined

  const body = trimmed.length > limit ? `…\n${trimmed.slice(-limit)}` : trimmed

  return ["<project_memory>", body, "</project_memory>"].join("\n")
}

export interface Interface {
  readonly environment: (model: Provider.Model) => Effect.Effect<string[]>
  readonly skills: (agent: Agent.Info) => Effect.Effect<string | undefined>
  readonly mcp: (agent: Agent.Info, permission?: PermissionV1.Ruleset) => Effect.Effect<string | undefined>
  /** Compact repo structure map, only when `experimental.repo_map` is enabled. */
  readonly repoMap: () => Effect.Effect<string | undefined>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/SystemPrompt") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const config = yield* Config.Service
    const skill = yield* Skill.Service
    const mcp = yield* MCP.Service
    const locations = yield* LocationServiceMap.Service
    const git = yield* Git.Service
    const fs = yield* FSUtil.Service

    // The repo map costs a full `git ls-files` + read pass, so it is built once per instance and reused.
    const cachedMap = yield* Effect.cached(
      Effect.gen(function* () {
        const ctx = yield* InstanceState.context
        const listing = yield* git.run(["ls-files"], { cwd: ctx.worktree }).pipe(Effect.orDie)
        const entries: RepoMap.MapEntry[] = []
        for (const file of listing.text().split("\n")) {
          const trimmed = file.trim()
          if (!trimmed || !/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(trimmed)) continue
          const content = yield* fs.readFileStringSafe(path.join(ctx.worktree, trimmed)).pipe(Effect.orDie)
          if (!content || content.length > 200_000) continue
          entries.push(RepoMap.extractSymbols(trimmed, content))
        }
        return RepoMap.render(entries, ctx.worktree)
      }).pipe(Effect.orDie),
    )

    return Service.of({
      environment: Effect.fn("SystemPrompt.environment")(function* (model: Provider.Model) {
        const ctx = yield* InstanceState.context
        const rules = stackRules((yield* config.get()).stack)
        const engines = yield* Effect.promise(async () => {
          const file = Bun.file(path.join(ctx.directory, "package.json"))
          if (!(await file.exists())) return undefined
          return packageNodeEngines(await file.json().catch(() => undefined))
        })
        const nodeNotice = nodeRuntimeNotice({ engines, runtime: process.versions.node })
        const memory = yield* Effect.promise(async () => {
          const file = Bun.file(path.join(ctx.directory, ".coderrupee", "memory.md"))
          if (!(await file.exists())) return undefined

          return memorySection(await file.text().catch(() => ""))
        })
        const references = yield* Effect.gen(function* () {
          return (yield* (yield* Reference.Service).list()).filter((reference) => reference.description !== undefined)
        }).pipe(Effect.provide(locations.get(Location.Ref.make({ directory: AbsolutePath.make(ctx.directory) }))))
        return [
          [
            `You are powered by the model named ${model.api.id}. The exact model ID is ${model.providerID}/${model.api.id}`,
            `Here is some useful information about the environment you are running in:`,
            `<env>`,
            `  Working directory: ${ctx.directory}`,
            `  Workspace root folder: ${ctx.worktree}`,
            `  Is directory a git repo: ${ctx.project.vcs === "git" ? "yes" : "no"}`,
            `  Platform: ${process.platform}`,
            `  Today's date: ${new Date().toDateString()}`,
            `</env>`,
          ].join("\n"),
          ...rules,
          nodeNotice,
          memory,
          references.length === 0
            ? undefined
            : [
                "Project references provide additional directories that can be accessed when relevant.",
                "<available_references>",
                ...references
                  .toSorted((a, b) => a.name.localeCompare(b.name))
                  .flatMap((reference) => [
                    "  <reference>",
                    `    <name>${reference.name}</name>`,
                    `    <path>${reference.path}</path>`,
                    ...(reference.description === undefined
                      ? []
                      : [`    <description>${reference.description}</description>`]),
                    "  </reference>",
                  ]),
                "</available_references>",
              ].join("\n"),
        ].filter((part): part is string => part !== undefined)
      }),

      skills: Effect.fn("SystemPrompt.skills")(function* (agent: Agent.Info) {
        if (Permission.disabled(["skill"], agent.permission).has("skill")) return

        const list = yield* skill.available(agent)

        return [
          "Skills provide specialized instructions and workflows for specific tasks.",
          "Use the skill tool to load a skill when a task matches its description.",
          // the agents seem to ingest the information about skills a bit better if we present a more verbose
          // version of them here and a less verbose version in tool description, rather than vice versa.
          Skill.fmt(list, { verbose: true }),
        ].join("\n")
      }),

      mcp: Effect.fn("SystemPrompt.mcp")(function* (agent: Agent.Info, permission?: PermissionV1.Ruleset) {
        const ruleset = Permission.merge(agent.permission, permission ?? [])
        const instructions = (yield* mcp.instructions()).filter(
          (item) => item.tools.length === 0 || Permission.disabled(item.tools, ruleset).size < item.tools.length,
        )
        if (instructions.length === 0) return

        return [
          "<mcp_instructions>",
          ...instructions.flatMap((item) => [
            `  <server name="${item.name}">`,
            ...item.instructions.split("\n").map((line) => `    ${line}`),
            "  </server>",
          ]),
          "</mcp_instructions>",
        ].join("\n")
      }),

      repoMap: Effect.fn("SystemPrompt.repoMap")(function* () {
        const cfg = yield* config.get()
        if (!cfg.experimental?.repo_map) return undefined
        const map = yield* cachedMap
        if (!map) return undefined
        return [
          "Repository structure: exported functions, classes and methods per file. Use it to pick files to read, not as a substitute for reading them.",
          "<repo_map>",
          map,
          "</repo_map>",
        ].join("\n")
      }),
    })
  }),
)

const locationServiceMapNode = LayerNode.make({
  service: LocationServiceMap.Service,
  layer: locationServiceMapLayer,
  deps: [],
})

export const node = LayerNode.make({
  service: Service,
  layer: layer,
  deps: [Config.node, Skill.node, MCP.node, FSUtil.node, Git.node, locationServiceMapNode],
})

export * as SystemPrompt from "./system"
