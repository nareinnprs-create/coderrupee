import type { SecretEntry, SecretScope } from "../experimental-api"

export type SecretFormError =
  | "settings.secrets.error.name"
  | "settings.secrets.error.value"
  | "settings.secrets.error.directory"

export type SecretFormResult =
  | { name: string; value: string; scope: SecretScope; projectID?: string; error?: undefined }
  | { error: SecretFormError; name?: undefined; value?: undefined; scope?: undefined; projectID?: undefined }

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

export function buildSecretInput(input: {
  name: string
  value: string
  scope: SecretScope
  projectID?: string
}): SecretFormResult {
  const name = input.name.trim()

  if (!name || !NAME.test(name)) return { error: "settings.secrets.error.name" }

  if (!input.value) return { error: "settings.secrets.error.value" }

  if (input.scope === "project" && !input.projectID?.trim()) return { error: "settings.secrets.error.directory" }

  return {
    name,
    value: input.value,
    scope: input.scope,
    projectID: input.scope === "project" ? input.projectID?.trim() : undefined,
  }
}

/** Display names only; secret values are never requested, stored, or rendered. */
export function secretRows(entries: readonly SecretEntry[]) {
  return [...entries].toSorted((a, b) => a.name.localeCompare(b.name))
}

export const secretMask = "••••••••"
