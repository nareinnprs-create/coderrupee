import { Option, Schema } from "effect"
import { EOL } from "node:os"
import { Auth } from "../auth"

export function serializeCredentials(credentials: Record<string, Auth.Info>, provider?: string) {
  const entries = Object.entries(credentials)
    .filter(([providerID]) => provider === undefined || providerID === provider)
    .sort(([a], [b]) => a.localeCompare(b))
  if (provider !== undefined && entries.length === 0) {
    throw new Error(`No credentials found for provider: ${provider}`)
  }
  return JSON.stringify(Object.fromEntries(entries), null, 2) + EOL
}

export function parseCredentialsImport(input: string) {
  const raw: unknown = JSON.parse(input)
  const decode = Schema.decodeUnknownOption(Auth.Info)
  const collect = (entries: Array<[string, unknown]>) => {
    const result: Record<string, Auth.Info> = {}
    for (const [providerID, value] of entries) {
      const decoded = decode(value)
      if (Option.isNone(decoded)) throw new Error(`Invalid credential entry for provider: ${providerID}`)
      if (!providerID) throw new Error("Credential entry is missing a provider id")
      result[providerID] = decoded.value
    }
    return result
  }
  const fromArray = (items: unknown[]) =>
    collect(
      items.map((item) => {
        if (typeof item !== "object" || item === null) throw new Error("Invalid credential entry")
        const record = item as Record<string, unknown>
        const providerID = record.providerID ?? record.provider ?? record.id
        if (typeof providerID !== "string") throw new Error("Credential entry is missing a provider id")
        const { providerID: _providerID, provider: _provider, id: _id, ...info } = record
        return [providerID, info]
      }),
    )
  if (Array.isArray(raw)) return fromArray(raw)
  if (typeof raw !== "object" || raw === null) throw new Error("Invalid credentials JSON: expected an object or array")
  const record = raw as Record<string, unknown>
  if ("credentials" in record) {
    if (Array.isArray(record.credentials)) return fromArray(record.credentials)
    if (typeof record.credentials === "object" && record.credentials !== null) {
      return collect(Object.entries(record.credentials as Record<string, unknown>))
    }
    throw new Error("Invalid credentials JSON: credentials must be an object or array")
  }
  return collect(Object.entries(record))
}
