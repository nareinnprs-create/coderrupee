/** Shared between the attach client and the server: header name and the local/remote boundary. */

export const ATTACH_TOKEN_HEADER = "x-coderrupee-attach-token"

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1", "0:0:0:0:0:0:0:1", "[::1]"])

/** A server bound to a non-loopback address is a team server and requires per-user attach tokens. */
export function isLoopbackHost(hostname: string | undefined) {
  if (!hostname) return true
  return LOOPBACK.has(hostname)
}
