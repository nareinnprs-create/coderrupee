/**
 * The origin another device opens to reach this machine: the HTTPS tunnel when one is attached, else a LAN address
 * when the server listens beyond loopback, else the loopback address. Undefined while the server advertises none.
 */
export function remoteAddress(urls: readonly string[]): string | undefined {
  const parsed = urls.flatMap((value) => {
    const url = URL.parse(value)
    return url ? [url] : []
  })
  const https = parsed.find((url) => url.protocol === "https:")
  if (https) return https.origin
  const http = parsed.filter((url) => url.protocol === "http:")
  const local = http.find((url) => !isLoopback(url.hostname))
  return (local ?? http[0])?.origin
}

function isLoopback(hostname: string) {
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname.startsWith("127.") || hostname === "[::1]"
}
