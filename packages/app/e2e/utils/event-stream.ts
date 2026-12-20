import { createServer, type ServerResponse } from "node:http"

/**
 * The mock server answers the event stream with one finite body, so the client reconnects every second and anything
 * that reads the connection status flaps. A spec that needs a stable connection serves the stream from a real socket
 * instead: the mock leaves the event path to the network, and this server keeps it open with keepalives.
 */

const CONNECTED = JSON.stringify({ id: "evt_live_connected", type: "server.connected", data: {} })
const KEEPALIVE_MS = 15_000
const EVENT_PATHS = ["/api/event", "/event", "/global/event"]

let shared: { clients: Set<ServerResponse>; ready: Promise<void>; url: () => string } | undefined

export function liveEventStream() {
  if (shared) return shared

  const clients = new Set<ServerResponse>()
  const server = createServer((request, response) => {
    if (!EVENT_PATHS.some((path) => request.url?.startsWith(path))) {
      response.writeHead(404).end()
      return
    }

    response.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      "access-control-allow-origin": "*",
    })
    response.write(`data: ${CONNECTED}\n\n`)
    clients.add(response)

    const keepalive = setInterval(() => response.write(": keepalive\n\n"), KEEPALIVE_MS)
    request.on("close", () => {
      clearInterval(keepalive)
      clients.delete(response)
    })
  })

  let url: string | undefined
  // Each worker binds its own ephemeral port; the mock server routes event-stream requests here via route.continue.
  const ready = new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const address = server.address()
      if (!address || typeof address === "string") {
        reject(new Error("live event stream did not bind a TCP port"))
        return
      }
      url = `http://127.0.0.1:${address.port}`
      resolve()
    })
  })

  shared = {
    clients,
    ready,
    url: () => {
      if (!url) throw new Error("live event stream is not ready")
      return url
    },
  }
  return shared
}
