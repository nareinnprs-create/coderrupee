import type { ConfigV1 } from "@coderrupee/core/v1/config/config"

export type Templates = NonNullable<ConfigV1.Info["templates"]>

export type Resolved = {
  name: string
  description?: string
  agent?: string
  model?: string
  budget?: number
  prompt: string
}

// Built-in presets work without any config; a config template of the same name wins.
// For presets, `description` is the full kickoff instruction, not a one-liner.
const BUILT_INS: Templates = {
  "dep-upgrade": {
    description: [
      "Upgrade all dependencies in this repository to their latest compatible versions.",
      "Steps:",
      "1. Run `bun outdated` and list what is outdated, grouped by patch/minor/major.",
      "2. Upgrade patch and minor releases first (`bun update`), then major releases one at a time.",
      "3. After each wave, run the verification gate, fix every breakage the upgrade caused, and only then move on.",
      "4. Finish with a report: what changed, what broke and how it was fixed, and anything deliberately left behind.",
    ].join("\n"),
    verification: "bun test",
  },
}

export function resolve(templates: Templates, name: string): Resolved | undefined {
  const template = templates[name] ?? BUILT_INS[name]
  if (!template) return undefined

  const prompt = [
    template.description ?? `Kickoff: ${name}`,
    template.stack ? `Stack: ${template.stack}` : undefined,
    template.verification
      ? `Verification gate: run \`${template.verification}\` and fix failures before reporting the task complete.`
      : undefined,
  ]
    .filter((line): line is string => line !== undefined)
    .join("\n")

  return {
    name,
    description: template.description,
    agent: template.agent,
    model: template.model,
    budget: template.budget,
    prompt,
  }
}

/** Session budget override for the started process, or undefined when the preset sets none. */
export function budgetConfig(budget: number | undefined): { budget: { sessionMaxUsd: number } } | undefined {
  if (budget === undefined || !Number.isFinite(budget) || budget <= 0) return undefined
  return { budget: { sessionMaxUsd: budget } }
}

export * as Template from "./template"
