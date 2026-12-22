export * as SessionEnvironment from "./environment"

import { EnvSecret } from "../env-secret"

export const METADATA_KEY = "environment"
export const MAX_BYTES = 64 * 1024
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

export class InvalidEnvironmentError extends Error {
  readonly field = "variables"
  constructor(message: string) {
    super(message)
    this.name = "SessionEnvironment.InvalidEnvironmentError"
  }
}

export const validate = (variables: Record<string, string>) => {
  if (!variables || typeof variables !== "object" || Array.isArray(variables)) {
    throw new InvalidEnvironmentError("variables must be an object of strings")
  }
  for (const [key, value] of Object.entries(variables)) {
    if (!NAME.test(key)) throw new InvalidEnvironmentError(`Invalid environment variable name: ${key}`)
    if (typeof value !== "string") throw new InvalidEnvironmentError(`Environment variable ${key} must be a string`)
  }
  const bytes = Buffer.byteLength(JSON.stringify(variables), "utf8")
  if (bytes > MAX_BYTES) throw new InvalidEnvironmentError(`Session environment exceeds ${MAX_BYTES} bytes`)
  return variables
}

export const encode = (variables: Record<string, string>) => {
  validate(variables)
  return EnvSecret.encrypt(JSON.stringify(variables))
}

const sanitize = (value: unknown): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const out: Record<string, string> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (!NAME.test(key) || typeof item !== "string") continue
    out[key] = item
  }
  return out
}

export const decode = (metadata?: Readonly<Record<string, unknown>>): Record<string, string> => {
  const raw = metadata?.[METADATA_KEY]
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {}
  const record = raw as Record<string, unknown>
  try {
    if (
      typeof record.ciphertext === "string" &&
      typeof record.iv === "string" &&
      typeof record.tag === "string"
    ) {
      return sanitize(JSON.parse(EnvSecret.decrypt({ ciphertext: record.ciphertext, iv: record.iv, tag: record.tag })))
    }
    return sanitize(record)
  } catch {
    return {}
  }
}
