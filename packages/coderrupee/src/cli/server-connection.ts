import { ServerAuth } from "@/server/auth"
import {
  authHeaders,
  discoverService,
  ensureService,
  readRegistrationSafe,
  servicePaths,
  type ServicePaths,
  type ServiceRegistration,
} from "./service-registry"

export function parseServerURL(value: string): string {
  const url = new URL(value)
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw new Error("Invalid server URL")
  return url.href.replace(/\/+$/, "")
}

export type ServerConnection = {
  url: string
  headers: Record<string, string>
  password?: string
  registration?: ServiceRegistration
}

export function explicitServerURL() {
  return process.env.CODERRUPEE_CLI_SERVER || undefined
}

export async function resolveServerConnection(
  options: { server?: string; autostart?: boolean; requireVersion?: boolean; paths?: ServicePaths } = {},
): Promise<ServerConnection> {
  const paths = options.paths ?? servicePaths()
  const explicit = options.server ?? explicitServerURL()
  if (explicit) {
    const url = parseServerURL(explicit)
    const password = process.env.CODERRUPEE_SERVER_PASSWORD ?? process.env.CODERRUPEE_PASSWORD
    return {
      url,
      headers: { ...ServerAuth.headers({ password }) },
      password,
    }
  }
  if (process.env.CODERRUPEE_CLI_STANDALONE === "1") {
    throw new Error("--standalone is not supported for this command; pass --server <url> instead")
  }
  if (options.autostart === false) {
    const registration = await discoverService({ paths, requireVersion: options.requireVersion ?? false })
    if (!registration) {
      throw new Error(
        "No background server is running. Pass --server <url> to reach a server started another way.",
      )
    }
    return {
      url: registration.url,
      headers: authHeaders(registration.password) ?? {},
      password: registration.password,
      registration,
    }
  }
  const url = await ensureService({ paths })
  const registration = await readRegistrationSafe(paths)
  return {
    url,
    headers: authHeaders(registration?.password) ?? {},
    password: registration?.password,
    registration,
  }
}
