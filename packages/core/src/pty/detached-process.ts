import net from "node:net"
import { randomUUID } from "node:crypto"
import { rm } from "node:fs/promises"
import { readServiceRecord, removeServiceRecord, serviceDir, writeServiceRecord, PROTOCOL } from "./detached"

type Config = {
  id: string
  command: string
  args?: string[]
  cwd?: string
  env?: Record<string, string>
  size?: { cols: number; rows: number }
  title?: string
  sessionID?: string
  directory?: string
}

const raw = process.env.CODERRUPEE_PTY_CONFIG
if (!raw) {
  console.error("coderrupee-pty: CODERRUPEE_PTY_CONFIG is required")
  process.exit(1)
}
const config = JSON.parse(raw) as Config
const token = randomUUID()
const size = config.size ?? { cols: 80, rows: 24 }

async function main() {
  const pty = await import("#pty")
  const env: Record<string, string> = {
    ...(process.env as Record<string, string>),
    ...config.env,
    TERM: "xterm-256color",
    CODERRUPEE_TERMINAL: "1",
  }
  const proc = pty.spawn(config.command, config.args ?? [], {
    name: "xterm-256color",
    cwd: config.cwd,
    env,
    cols: size.cols,
    rows: size.rows,
  })
  let buffer = ""
  let bufferCursor = 0
  let cursor = 0
  let status: "running" | "exited" = "running"
  let exitCode: number | undefined
  const limit = 2 * 1024 * 1024
  const streams = new Set<net.Socket>()

  proc.onData((chunk) => {
    cursor += chunk.length
    buffer += chunk
    if (buffer.length > limit) {
      const excess = buffer.length - limit
      buffer = buffer.slice(excess)
      bufferCursor += excess
    }
    for (const stream of streams) {
      stream.write(JSON.stringify({ type: "data", data: chunk }) + "\n")
    }
  })
  proc.onExit(({ exitCode: code }) => {
    status = "exited"
    exitCode = code
    for (const stream of streams) {
      stream.write(JSON.stringify({ type: "exit", exitCode: code }) + "\n")
      stream.end()
    }
    streams.clear()
  })

  const info = () => ({
    id: config.id,
    title: config.title ?? `Terminal ${config.id.slice(-4)}`,
    command: config.command,
    args: config.args ?? [],
    cwd: config.cwd ?? process.cwd(),
    pid: proc.pid,
    status,
    ...(exitCode === undefined ? {} : { exitCode }),
    size,
    sessionID: config.sessionID,
    directory: config.directory,
    output: { head: bufferCursor, tail: cursor },
    cursor,
  })

  const server = net.createServer((socket) => {
    let buf = ""
    let attached = false
    const close = () => socket.destroy()
    socket.on("error", close)
    socket.on("close", () => {
      streams.delete(socket)
    })
    socket.on("data", (chunk) => {
      buf += chunk.toString("utf8")
      let index = buf.indexOf("\n")
      while (index !== -1) {
        const line = buf.slice(0, index)
        buf = buf.slice(index + 1)
        index = buf.indexOf("\n")
        if (!line.trim()) continue
        let message: Record<string, unknown>
        try {
          message = JSON.parse(line) as Record<string, unknown>
        } catch {
          socket.write(JSON.stringify({ ok: false, error: "Invalid JSON" }) + "\n")
          continue
        }
        if (message.token !== token) {
          socket.write(JSON.stringify({ ok: false, error: "Unauthorized" }) + "\n")
          continue
        }
        const op = message.op
        if (op === "info") {
          socket.write(JSON.stringify({ ok: true, info: info() }) + "\n")
        } else if (op === "output") {
          socket.write(JSON.stringify({ ok: true, head: bufferCursor, tail: cursor, text: buffer }) + "\n")
        } else if (op === "write") {
          if (typeof message.data === "string" && status === "running") proc.write(message.data)
          socket.write(JSON.stringify({ ok: true }) + "\n")
        } else if (op === "resize") {
          const cols = Number(message.cols)
          const rows = Number(message.rows)
          if (Number.isInteger(cols) && Number.isInteger(rows) && cols > 0 && rows > 0 && status === "running") {
            proc.resize(cols, rows)
          }
          socket.write(JSON.stringify({ ok: true }) + "\n")
        } else if (op === "attach") {
          const from = typeof message.cursor === "number" ? message.cursor : 0
          const start = Math.max(0, from - bufferCursor)
          const replay = buffer.slice(Math.min(start, buffer.length))
          attached = true
          streams.add(socket)
          socket.write(JSON.stringify({ ok: true, replay, cursor, info: info() }) + "\n")
        } else if (op === "stop") {
          try {
            proc.kill()
          } catch {}
          socket.write(JSON.stringify({ ok: true }) + "\n")
          void shutdown()
        } else if (op === "kill") {
          try {
            proc.kill()
          } catch {}
          socket.write(JSON.stringify({ ok: true }) + "\n")
        } else {
          socket.write(JSON.stringify({ ok: false, error: `Unknown op: ${String(op)}` }) + "\n")
        }
        if (attached) continue
      }
    })
  })

  let closing = false
  const shutdown = async () => {
    if (closing) return
    closing = true
    try {
      proc.kill()
    } catch {}
    for (const stream of streams) stream.destroy()
    streams.clear()
    server.close()
    await removeServiceRecord(config.id)
    await rm(serviceDir(config.id), { recursive: true, force: true }).catch(() => undefined)
    process.exit(0)
  }
  process.on("SIGTERM", () => void shutdown())
  process.on("SIGINT", () => void shutdown())

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", () => resolve())
  })
  const address = server.address()
  if (!address || typeof address === "string") throw new Error("coderrupee-pty: failed to bind socket")
  await writeServiceRecord({
    id: config.id,
    pid: process.pid,
    protocol: PROTOCOL,
    socket: `127.0.0.1:${address.port}`,
    token,
    features: { attach: true, replay: true, resize: true, write: true, snapshot: true, persistent: true },
  })
}

main().catch((error) => {
  console.error(error)
  void removeServiceRecord(config.id).finally(() => process.exit(1))
})

// Keep the helper alive independently of any parent process.
setInterval(() => {}, 60_000)
