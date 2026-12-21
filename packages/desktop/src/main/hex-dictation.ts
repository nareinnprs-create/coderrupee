import type { WebContents } from "electron"
import {
  hexHeaders,
  hexResponseError,
  parseHexStreamEvent,
  type HexDictationResult,
  type HexDictationStartResult,
  type HexDictationTextResult,
  type HexStreamEvent,
} from "@coderrupee/app/hex-dictation"
import { readHexDiscovery } from "./hex"

type Session = {
  id: string
  streamID: number
  sender: WebContents
  senderID: number
  url: string
  token: string
  streamToken: string
  abort: AbortController
  audioQueue: Promise<void>
  heartbeat: NodeJS.Timeout
  finished: boolean
  cancelled: boolean
}

const sessions = new Map<string, Session>()
let sequence = 0

async function errorResult(response: Response) {
  const text = await response.text().catch(() => "")
  const error = hexResponseError(response.status, text)

  return { code: error.code, message: error.message }
}

function destroySession(session: Session) {
  if (session.finished) return
  session.finished = true
  session.cancelled = true
  clearInterval(session.heartbeat)
  session.abort.abort()
  sessions.delete(session.id)
  void fetch(`${session.url}/streams/${session.streamID}/cancel`, {
    method: "POST",
    headers: hexHeaders(session.token, session.streamToken),
  }).catch(() => undefined)
}

export async function startHexSession(sender: WebContents): Promise<HexDictationStartResult> {
  const discovery = await readHexDiscovery()
  if (!discovery) return { ok: false, code: "hex-not-found", message: "Hex is not running" }

  let response: Response
  try {
    response = await fetch(`${discovery.url}/streams`, {
      method: "POST",
      headers: hexHeaders(discovery.token, undefined, "application/json"),
      body: JSON.stringify({ sampleFormat: "f32le", sampleRate: 16_000 }),
    })
  } catch (error) {
    return { ok: false, code: "hex-unreachable", message: error instanceof Error ? error.message : String(error) }
  }

  if (!response.ok) return { ok: false, ...(await errorResult(response)) }

  const body: unknown = await response.json().catch(() => undefined)
  const record = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined
  const streamID = record?.id
  const ownerToken = record?.ownerToken

  if (typeof streamID !== "number" || typeof ownerToken !== "string" || !ownerToken) {
    return { ok: false, code: "invalid-response", message: "Hex returned an invalid stream" }
  }

  const sessionID = `hex-${streamID}-${++sequence}`
  const session: Session = {
    id: sessionID,
    streamID,
    sender,
    senderID: sender.id,
    url: discovery.url,
    token: discovery.token,
    streamToken: ownerToken,
    abort: new AbortController(),
    audioQueue: Promise.resolve(),
    heartbeat: setInterval(() => {
      if (session.finished || session.cancelled) return
      void fetch(`${session.url}/streams/${session.streamID}/heartbeat`, {
        method: "POST",
        headers: hexHeaders(session.token, session.streamToken),
      }).catch(() => undefined)
    }, 4_000),
    finished: false,
    cancelled: false,
  }
  session.heartbeat.unref?.()
  sessions.set(sessionID, session)
  sender.once("destroyed", () => destroySession(session))
  void pumpEvents(session)
  return { ok: true, sessionID }
}

async function pumpEvents(session: Session) {
  const send = (event: HexStreamEvent) => {
    if (session.sender.isDestroyed()) return
    session.sender.send("hex-dictation-event", { sessionID: session.id, event })
  }

  try {
    const response = await fetch(`${session.url}/streams/${session.streamID}/events`, {
      headers: hexHeaders(session.token, session.streamToken),
      signal: session.abort.signal,
    })
    if (!response.ok || !response.body) return
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ""

    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let newline = buffer.indexOf("\n")

      while (newline !== -1) {
        const line = buffer.slice(0, newline)
        buffer = buffer.slice(newline + 1)
        const event = parseHexStreamEvent(line)
        if (event) send(event)
        newline = buffer.indexOf("\n")
      }
    }
  } catch {
    // Aborted on finish/cancel, or Hex quit; finish() reports the actual error.
  }
}

export async function pushHexAudio(
  sender: WebContents,
  sessionID: string,
  bytes: Uint8Array,
): Promise<HexDictationResult> {
  const session = sessions.get(sessionID)
  if (!session || session.senderID !== sender.id) return { ok: false, code: "stream-not-found" }
  if (session.finished || session.cancelled) return { ok: false, code: "stream-ended" }
  let result: HexDictationResult = { ok: true }

  session.audioQueue = session.audioQueue.then(async () => {
    if (session.finished || session.cancelled) return
    try {
      const response = await fetch(`${session.url}/streams/${session.streamID}/audio`, {
        method: "POST",
        headers: hexHeaders(session.token, session.streamToken, "application/octet-stream"),
        body: Buffer.from(bytes),
      })
      if (response.status === 204 || response.ok) return
      result = { ok: false, ...(await errorResult(response)) }
    } catch (error) {
      result = { ok: false, code: "hex-unreachable", message: error instanceof Error ? error.message : String(error) }
    }
  })
  await session.audioQueue
  return result
}

export async function finishHexSession(sender: WebContents, sessionID: string): Promise<HexDictationTextResult> {
  const session = sessions.get(sessionID)
  if (!session || session.senderID !== sender.id) return { ok: false, code: "stream-not-found" }
  if (session.finished) return { ok: false, code: "stream-ended" }
  session.finished = true
  clearInterval(session.heartbeat)
  await session.audioQueue.catch(() => undefined)

  try {
    const response = await fetch(`${session.url}/streams/${session.streamID}/finish`, {
      method: "POST",
      headers: hexHeaders(session.token, session.streamToken),
    })
    if (!response.ok) return { ok: false, ...(await errorResult(response)) }
    const body: unknown = await response.json().catch(() => undefined)
    const record = body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined
    const text =
      typeof record?.processed === "string" ? record.processed : typeof record?.text === "string" ? record.text : ""

    return { ok: true, text }
  } catch (error) {
    return { ok: false, code: "hex-unreachable", message: error instanceof Error ? error.message : String(error) }
  } finally {
    session.abort.abort()
    sessions.delete(sessionID)
  }
}

export async function cancelHexSession(sender: WebContents, sessionID: string): Promise<void> {
  const session = sessions.get(sessionID)
  if (!session || session.senderID !== sender.id) return
  destroySession(session)
}
