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

/**
 * Resolves a named kickoff preset into the values `coderrupee start` applies.
 * `stack` and `verification` are instructions, not configuration: they become
 * part of the kickoff prompt so any agent/model pairing follows them.
 */
export function resolve(templates: Templates, name: string): Resolved | undefined {
  const template = templates[name]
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
