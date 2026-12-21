export * as DetachedPty from "./detached"

import { Global } from "../global"
import { spawn as spawnProcess } from "node:child_process"
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import net from "node:net"
import path from "node:path"
import { fileURLToPath } from "node:url"

export const PROTOCOL = 1

export type Features = {
  readonly attach: boolean
  readonly replay: boolean
  readonly resize: boolean
  readonly write: boolean
  readonly snapshot: boolean
  readonly persistent: boolean
}

export type ServiceRecord = {
  readonly id: string
  readonly pid: number
  readonly protocol: number
  readonly socket: string
  readonly token: string
  readonly features: Features
}

export type SpawnInput = {
  readonly id: string
  readonly command: string
  readonly args?: ReadonlyArray<string>
  readonly cwd?: string
  readonly env?: Record<string, string>
  readonly size?: { readonly cols: number; readonly rows: number }
  readonly title?: string
  readonly sessionID?: string
  readonly directory?: string
}

export function serviceDir(id: string) {
  return path.join(Global.Path.state, "pty", id)
}

export function serviceFile(id: string) {
  return path.join(serviceDir(id), "service.json")
}

export async function writeServiceRecord(record: ServiceRecord) {
  const dir = serviceDir(record.id)
  await mkdir(dir, { recursive: true })
  await writeFile(serviceFile(record.id), JSON.stringify(record, null, 2))
}

export async function readServiceRecord(id: string): Promise<ServiceRecord | undefined> {
  try {
    const raw = await readFile(serviceFile(id), "utf8")
    const parsed = JSON.parse(raw) as Partial<ServiceRecord>
    if (
      typeof parsed.id !== "string" ||
      typeof parsed.pid !== "number" ||
      typeof parsed.protocol !== "number" ||
      typeof parsed.socket !== "string" ||
      typeof parsed.token !== "string" ||
      typeof parsed.features !== "object" ||
      parsed.features === null
    ) {
      return undefined
    }
    return parsed as ServiceRecord
  } catch {
    return undefined
  }
}

export async function listServiceRecords(): Promise<ServiceRecord[]> {
  const root = path.join(Global.Path.state, "pty")
  const entries = await readdir(root, { withFileTypes: true }).catch(() => [])
  const records: ServiceRecord[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const record = await readServiceRecord(entry.name)
    if (record) records.push(record)
  }
  return records
}

export async function removeServiceRecord(id: string) {
  await rm(serviceDir(id), { recursive: true, force: true }).catch(() => undefined)
}

export function helperEntrypoint() {
  return fileURLToPath(new URL("./detached-process.ts", import.meta.url))
}

export async function spawnDetachedPty(input: SpawnInput): Promise<ServiceRecord> {
  const file = helperEntrypoint()
  const child = spawnProcess(process.execPath, [file], {
    detached: true,
    stdio: "ignore",
    windowsHide: true,
    env: {
      ...process.env,
      CODERRUPEE_PTY_CONFIG: JSON.stringify(input),
    },
  })
  child.unref()
  const deadline = Date.now() + 10_000
  while (Date.now() < deadline) {
    const record = await readServiceRecord(input.id)
    if (record) return record
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  throw new Error(`Detached PTY helper did not publish service metadata for ${input.id}`)
}

type Response = {
  readonly ok: boolean
  readonly error?: string
  readonly [key: string]: unknown
}

export function connect(record: ServiceRecord) {
  const [host, portText] = record.socket.split(":")
  const port = Number(portText)
  if (!host || !Number.isFinite(port)) throw new Error(`Invalid detached PTY socket: ${record.socket}`)
  return net.createConnection({ host, port })
}

export async function request(
  record: ServiceRecord,
  op: string,
  params: Record<string, unknown> = {},
): Promise<Response> {
  const socket = connect(record)
  return new Promise<Response>((resolve, reject) => {
    let buffer = ""
    let settled = false
    const finish = (fn: () => void) => {
      if (settled) return
      settled = true
      socket.destroy()
      fn()
    }
    socket.setTimeout(10_000, () => finish(() => reject(new Error(`Detached PTY request timed out: ${op}`))))
    socket.on("error", (error) => finish(() => reject(error)))
    socket.on("connect", () => {
      socket.write(JSON.stringify({ token: record.token, op, ...params }) + "\n")
    })
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8")
      const index = buffer.indexOf("\n")
      if (index === -1) return
      const line = buffer.slice(0, index)
      try {
        const parsed = JSON.parse(line) as Response
        finish(() => resolve(parsed))
      } catch (error) {
        finish(() => reject(error instanceof Error ? error : new Error(String(error))))
      }
    })
    socket.on("close", () => {
      if (!settled) finish(() => reject(new Error(`Detached PTY connection closed before response: ${op}`)))
    })
  })
}

export async function stopDetachedPty(record: ServiceRecord) {
  await request(record, "stop").catch(() => undefined)
  await removeServiceRecord(record.id)
}

export async function stopAllDetachedPtys() {
  const records = await listServiceRecords()
  await Promise.all(records.map((record) => stopDetachedPty(record)))
}
