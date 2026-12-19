export * as ServerInfo from "./server-info"

import { Context, Layer } from "effect"
import { networkInterfaces } from "node:os"

export interface Interface {
  readonly urls: () => ReadonlyArray<string>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/ServerInfo") {}

export const layer = (urls: () => ReadonlyArray<string>) => Layer.succeed(Service, Service.of({ urls }))

export function connectionURLs(value: string | URL | undefined, requestedHostname?: string) {
  if (!value) return []
  const url = new URL(value)
  const hostname = requestedHostname ?? url.hostname
  const family = hostname === "0.0.0.0" ? "IPv4" : hostname === "::" || hostname === "[::]" ? "IPv6" : undefined
  const clean = (item: URL) => item.toString().replace(/\/$/, "")
  if (family === undefined) return [clean(url)]

  const loopback = new URL(url)
  loopback.hostname = family === "IPv6" ? "[::1]" : "127.0.0.1"
  return [
    ...new Set([
      clean(loopback),
      ...Object.values(networkInterfaces())
        .flatMap((entries) => entries ?? [])
        .filter((entry) => !entry.internal && entry.family === family)
        .map((entry) => {
          const result = new URL(url)
          result.hostname = family === "IPv6" ? `[${entry.address}]` : entry.address
          return clean(result)
        }),
    ]),
  ]
}
