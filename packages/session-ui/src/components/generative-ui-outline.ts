/**
 * Parser for fenced ```ui blocks: a small, tolerant outline schema that renders as native Solid frames, rows,
 * chats, facts and statuses. Both a markdown-ish outline and JSON are accepted; anything else falls back to code.
 */

export type GenerativeUiTone = "neutral" | "info" | "success" | "warning" | "danger"

export type GenerativeUiStatus = {
  readonly label: string
  readonly detail?: string
  readonly tone: GenerativeUiTone
}

export type GenerativeUiFact = {
  readonly label: string
  readonly value: string
}

export type GenerativeUiRow = {
  readonly label: string
  readonly detail?: string
  readonly icon?: string
  readonly tone?: GenerativeUiTone
}

export type GenerativeUiChatMessage = {
  readonly role: "user" | "assistant" | "system"
  readonly text: string
}

export type GenerativeUiNode =
  | { readonly type: "status"; readonly status: GenerativeUiStatus }
  | { readonly type: "facts"; readonly facts: readonly GenerativeUiFact[] }
  | { readonly type: "rows"; readonly rows: readonly GenerativeUiRow[] }
  | { readonly type: "chat"; readonly messages: readonly GenerativeUiChatMessage[] }
  | { readonly type: "frame"; readonly frame: GenerativeUiFrame }

export type GenerativeUiFrame = {
  readonly title?: string
  readonly description?: string
  readonly tone?: GenerativeUiTone
  readonly children: readonly GenerativeUiNode[]
}

export type GenerativeUiOutline = {
  readonly title?: string
  readonly description?: string
  readonly frames: readonly GenerativeUiFrame[]
}

export type GenerativeUiParseResult =
  | { readonly ok: true; readonly outline: GenerativeUiOutline }
  | { readonly ok: false; readonly reason: string; readonly pending: boolean }

const TONES = new Set<GenerativeUiTone>(["neutral", "info", "success", "warning", "danger"])

const TONE_WORDS: Readonly<Record<string, GenerativeUiTone>> = {
  neutral: "neutral",
  info: "info",
  running: "info",
  active: "info",
  working: "info",
  progress: "info",
  success: "success",
  ok: "success",
  done: "success",
  pass: "success",
  passed: "success",
  complete: "success",
  completed: "success",
  warning: "warning",
  warn: "warning",
  pending: "warning",
  queued: "warning",
  waiting: "warning",
  paused: "warning",
  danger: "danger",
  error: "danger",
  failed: "danger",
  fail: "danger",
  failure: "danger",
  blocked: "danger",
}

const LIMITS = {
  title: 160,
  description: 320,
  label: 160,
  value: 400,
  detail: 500,
  chat: 2000,
  frames: 12,
  children: 32,
  facts: 24,
  rows: 32,
  chatMessages: 24,
  depth: 3,
} as const

const controlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g

export function parseGenerativeUi(source: string, options: { streaming?: boolean } = {}): GenerativeUiParseResult {
  const streaming = !!options.streaming
  const raw = source.replace(/\r\n?/g, "\n").trim()

  if (!raw) return { ok: false, reason: "empty", pending: streaming }

  if (raw.startsWith("{") || raw.startsWith("[")) {
    const json = parseJson(raw, streaming)
    if (!json.ok) return { ok: false, reason: json.reason, pending: streaming }
    return normalizeJsonRoot(json.value, streaming)
  }

  return parseTextOutline(raw, streaming)
}

function parseJson(
  raw: string,
  streaming: boolean,
): { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly reason: string } {
  const direct = parseJsonValue(raw)
  if (direct.ok) return direct
  if (!streaming) return { ok: false, reason: "invalid JSON" }

  const repaired = repairJson(raw)
  if (repaired.ok) return repaired

  return { ok: false, reason: "incomplete JSON" }
}

function parseJsonValue(text: string): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false }
  }
}

// Streaming JSON is repaired by trimming the unfinished tail and closing the open containers. A block that still
// does not parse keeps its code rendering until the next delta.
function repairJson(source: string): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
  const text = source.trimEnd()
  const candidates = new Set<string>([text])

  for (let index = text.length - 1; index >= Math.max(0, text.length - 400); index--) {
    const char = text[index]

    if (char === "\n" || char === ",") candidates.add(text.slice(0, index).replace(/,\s*$/, "").trimEnd())
  }

  for (const candidate of candidates) {
    const closed = closeContainers(candidate)
    if (!closed) continue
    const parsed = parseJsonValue(closed)
    if (parsed.ok) return parsed
  }

  return { ok: false }
}

function closeContainers(text: string) {
  const stack: string[] = []
  let inString = false
  let escaped = false

  for (const char of text) {
    if (inString) {
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === '"') inString = false
      continue
    }

    if (char === '"') inString = true
    else if (char === "{") stack.push("}")
    else if (char === "[") stack.push("]")
    else if (char === "}" || char === "]") stack.pop()
  }

  if (inString || escaped) return undefined
  if (stack.length === 0) return text

  return text.replace(/,\s*$/, "") + stack.reverse().join("")
}

function parseTextOutline(raw: string, streaming: boolean): GenerativeUiParseResult {
  let title: string | undefined
  let description: string | undefined
  const frames: GenerativeUiFrame[] = []
  let current: MutableFrame | undefined
  let list: "facts" | "rows" | "chat" | undefined

  const ensureFrame = () => {
    if (!current) {
      current = { children: [] }
      frames.push(current)
    }

    return current
  }

  const startFrame = (frameTitle?: string) => {
    current = { ...(frameTitle ? { title: frameTitle } : {}), children: [] }
    frames.push(current)
    list = undefined
  }

  for (const rawLine of raw.split("\n")) {
    const line = rawLine.trim()
    if (!line) continue

    const heading = /^(#{1,3})\s+(.+)$/.exec(line)

    if (heading) {
      const value = cleanLine(heading[2], LIMITS.title)
      if (!value) continue

      if (heading[1].length === 1 && !title && !current) title = value
      else startFrame(value)

      continue
    }

    const frameLine = /^frame\s*:\s*(.*)$/i.exec(line)

    if (frameLine) {
      startFrame(cleanLine(frameLine[1], LIMITS.title))
      continue
    }

    const titled = /^(title|name)\s*:\s*(.+)$/i.exec(line)

    if (titled) {
      const value = cleanLine(titled[2], LIMITS.title)
      if (!value) continue

      if (!current && !title) title = value
      else ensureFrame().title = value

      continue
    }

    const described = /^(description|subtitle|summary)\s*:\s*(.+)$/i.exec(line)

    if (described) {
      const value = cleanLine(described[2], LIMITS.description)
      if (!value) continue

      if (!current) description = value
      else ensureFrame().description = value

      continue
    }

    const status = /^status\s*:\s*(.+)$/i.exec(line)

    if (status) {
      const parsed = parseStatusText(status[1])
      if (parsed) ensureFrame().children.push({ type: "status", status: parsed })
      list = undefined
      continue
    }

    const section = /^(facts|rows|steps|tasks|chat|messages)\s*:\s*$/i.exec(line)

    if (section) {
      const name = section[1].toLowerCase()
      list = name === "facts" ? "facts" : name === "chat" || name === "messages" ? "chat" : "rows"
      ensureFrame()
      continue
    }

    const item = /^[-*]\s+(.+)$/.exec(line)

    if (!item) {
      // A non-list line inside a chat section continues the previous message.
      if (list === "chat") {
        const target = ensureFrame()
        const last = target.children.at(-1)
        if (last?.type === "chat" && last.messages.length > 0) {
          const messages = [...last.messages]
          const previous = messages[messages.length - 1]!
          const text = cleanBlock(previous.text + "\n" + line, LIMITS.chat)
          if (text) messages[messages.length - 1] = { ...previous, text }
          target.children[target.children.length - 1] = { type: "chat", messages }
        }
      }

      continue
    }

    const value = item[1]!
    const target = ensureFrame()

    if (list === "facts") {
      const fact = parseFact(value)
      if (fact) pushFacts(target, [fact])
      continue
    }

    if (list === "chat") {
      const message = parseChat(value)
      if (message) pushChat(target, [message])
      continue
    }

    const row = parseRow(value)
    if (row) pushRows(target, [row])
  }

  // A title-only outline still draws its frame.
  const usable = frames.filter(
    (frame) =>
      frame.title ||
      frame.description ||
      frame.children.length > 0 ||
      (frames.length === 1 && (title || description)),
  )

  if (usable.length === 0) return { ok: false, reason: "no outline content", pending: streaming }

  if (title || description) {
    const first = usable[0]

    // Content written directly under a top-level title belongs to that title, not a second untitled card.
    if (usable.length === 1 && first && !first.title && !first.description) {
      return {
        ok: true,
        outline: {
          ...(title ? { title } : {}),
          ...(description ? { description } : {}),
          frames: [first],
        },
      }
    }
  }

  return {
    ok: true,
    outline: {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      frames: usable.slice(0, LIMITS.frames),
    },
  }
}

type MutableFrame = {
  title?: string
  description?: string
  tone?: GenerativeUiTone
  children: GenerativeUiNode[]
}

function parseFact(text: string): GenerativeUiFact | undefined {
  const cleaned = cleanLine(text, LIMITS.value + LIMITS.label)
  if (!cleaned) return undefined

  const match = /^(.+?)\s*(?::|\||=)\s*(.+)$/.exec(cleaned)

  if (match) {
    const label = cleanLine(match[1], LIMITS.label)
    const value = cleanLine(match[2], LIMITS.value)
    if (label && value) return { label, value }
  }

  const label = cleanLine(cleaned, LIMITS.label)
  return label ? { label, value: "" } : undefined
}

function parseRow(text: string): GenerativeUiRow | undefined {
  let value = text.trim()
  let icon: string | undefined
  let tone: GenerativeUiTone | undefined

  const checkbox = /^\[([ xX])\]\s*(.+)$/.exec(value)

  if (checkbox) {
    icon = checkbox[1] === " " ? undefined : "check"
    tone = checkbox[1] === " " ? "warning" : "success"
    value = checkbox[2]!
  }

  const leadingIcon = /^\[([a-z0-9-]{1,24})\]\s+(.+)$/i.exec(value)

  if (leadingIcon) {
    icon = leadingIcon[1]!.toLowerCase()
    value = leadingIcon[2]!
  }

  const segments = value.split("|").map((part) => cleanLine(part, LIMITS.detail))

  if (segments.length === 0) return undefined

  const bracketIcon = /^\[([a-z0-9-]{1,24})\]$/i.exec(segments[0]!)

  if (bracketIcon) {
    icon = bracketIcon[1]!.toLowerCase()
    segments.shift()
  } else if (segments.length >= 3 && /^[a-z][a-z0-9-]{1,23}$/i.test(segments[0]!)) {
    icon = segments[0]!.toLowerCase()
    segments.shift()
  }

  if (segments.length >= 2) {
    const last = segments[segments.length - 1]!.toLowerCase()
    const mapped = TONE_WORDS[last]

    if (mapped) {
      tone = mapped
      segments.pop()
    }
  }

  const label = cleanLine(segments[0], LIMITS.label)
  if (!label) return undefined
  const detail = cleanLine(segments.slice(1).join(" · "), LIMITS.detail)

  return {
    label,
    ...(detail ? { detail } : {}),
    ...(icon ? { icon } : {}),
    ...(tone ? { tone } : {}),
  }
}

function parseChat(text: string): GenerativeUiChatMessage | undefined {
  const cleaned = text.replace(/^\*\*(.+?)\*\*\s*:/, "$1:").trim()
  const match = /^(user|assistant|system|agent|ai)\s*:\s*(.*)$/i.exec(cleaned)
  const role = match ? normalizeRole(match[1]) : "assistant"
  const body = cleanBlock(match ? match[2]! : cleaned, LIMITS.chat)

  if (!body) return undefined
  return { role: role ?? "assistant", text: body }
}

function parseStatusText(text: string): GenerativeUiStatus | undefined {
  const cleaned = cleanLine(text, LIMITS.detail + LIMITS.label)
  if (!cleaned) return undefined

  let value = cleaned
  let tone: GenerativeUiTone | undefined
  const segments = value.split("|").map((part) => cleanLine(part, LIMITS.detail))

  if (segments.length > 1) {
    const mapped = TONE_WORDS[segments[0]!.toLowerCase()]

    if (mapped) {
      tone = mapped
      segments.shift()
    }
  }

  const label = cleanLine(segments[0], LIMITS.label)
  if (!label) return undefined

  value = label
  const detail = cleanLine(segments.slice(1).join(" · "), LIMITS.detail)

  if (!tone) {
    const prefixed = /^([a-z-]+)\s*[:,-]\s*(.+)$/i.exec(value)
    const mapped = prefixed ? TONE_WORDS[prefixed[1]!.toLowerCase()] : undefined

    if (prefixed && mapped) {
      tone = mapped
      value = cleanLine(prefixed[2], LIMITS.label) ?? label
    }
  }

  return {
    label: value,
    ...(detail ? { detail } : {}),
    tone: tone ?? inferTone(value),
  }
}

function inferTone(text: string): GenerativeUiTone {
  const words = text.toLowerCase().split(/[^a-z-]+/).filter(Boolean)

  for (const word of words) {
    const tone = TONE_WORDS[word]
    if (tone && tone !== "neutral") return tone
  }

  return "neutral"
}

function normalizeJsonRoot(
  value: unknown,
  streaming: boolean,
): GenerativeUiParseResult {
  if (Array.isArray(value)) {
    const frames = value
      .slice(0, LIMITS.frames)
      .flatMap((item) => {
        const frame = normalizeFrame(item, 0)
        return frame ? [frame] : []
      })

    if (frames.length === 0) return { ok: false, reason: "empty outline", pending: streaming }
    return { ok: true, outline: { frames } }
  }

  if (!isRecord(value)) return { ok: false, reason: "invalid outline", pending: streaming }

  const title = cleanLine(value.title ?? value.name, LIMITS.title)
  const description = cleanLine(value.description ?? value.subtitle ?? value.summary, LIMITS.description)
  const frames: GenerativeUiFrame[] = []

  if (Array.isArray(value.frames)) {
    for (const item of value.frames.slice(0, LIMITS.frames)) {
      const frame = normalizeFrame(item, 0)
      if (frame) frames.push(frame)
    }
  }

  const direct = normalizeFrame(value, 0)

  if (direct && direct.children.length > 0) {
    frames.unshift({
      ...(direct.tone ? { tone: direct.tone } : {}),
      children: direct.children,
    })
  }

  if (frames.length === 0) {
    if (title || description)
      return {
        ok: true,
        outline: { ...(title ? { title } : {}), ...(description ? { description } : {}), frames: [] },
      }
    return { ok: false, reason: "empty outline", pending: streaming }
  }

  return {
    ok: true,
    outline: {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      frames: frames.slice(0, LIMITS.frames),
    },
  }
}

function normalizeFrame(value: unknown, depth: number): GenerativeUiFrame | undefined {
  if (!isRecord(value) || depth > LIMITS.depth) return undefined

  const title = cleanLine(value.title ?? value.name, LIMITS.title)
  const description = cleanLine(value.description ?? value.subtitle ?? value.summary, LIMITS.description)
  const tone = normalizeTone(value.tone)
  const children: GenerativeUiNode[] = []

  if (value.status !== undefined) {
    const status = normalizeStatus(value.status)
    if (status) children.push({ type: "status", status })
  }

  const facts = normalizeFacts(value.facts)
  if (facts.length > 0) children.push({ type: "facts", facts })

  const rows = normalizeRows(value.rows ?? value.steps ?? value.tasks)
  if (rows.length > 0) children.push({ type: "rows", rows })

  const messages = normalizeChat(value.chat ?? value.messages ?? value.conversation)
  if (messages.length > 0) children.push({ type: "chat", messages })

  if (Array.isArray(value.children)) {
    for (const child of value.children) {
      if (children.length >= LIMITS.children) break
      normalizeNode(child, depth + 1, children)
    }
  }

  if (Array.isArray(value.frames)) {
    for (const child of value.frames) {
      if (children.length >= LIMITS.children) break
      const frame = normalizeFrame(child, depth + 1)
      if (frame) children.push({ type: "frame", frame })
    }
  }

  if (!title && !description && !tone && children.length === 0) return undefined

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(tone ? { tone } : {}),
    children,
  }
}

function normalizeNode(value: unknown, depth: number, out: GenerativeUiNode[]) {
  if (Array.isArray(value)) {
    for (const item of value) normalizeNode(item, depth, out)
    return
  }

  if (isRecord(value) && typeof value.type === "string") {
    const type = value.type.toLowerCase()

    if (type === "status") {
      const status = normalizeStatus(value.status ?? value)
      if (status) out.push({ type: "status", status })
      return
    }

    if (type === "facts" || type === "facts-list") {
      const facts = normalizeFacts(value.facts ?? value.items ?? value.values)
      if (facts.length > 0) out.push({ type: "facts", facts })
      return
    }

    if (type === "rows" || type === "list" || type === "steps") {
      const rows = normalizeRows(value.rows ?? value.items ?? value.steps)
      if (rows.length > 0) out.push({ type: "rows", rows })
      return
    }

    if (type === "chat" || type === "messages") {
      const messages = normalizeChat(value.messages ?? value.chat ?? value.items)
      if (messages.length > 0) out.push({ type: "chat", messages })
      return
    }

    if (type === "frame") {
      const frame = normalizeFrame(value.frame ?? value, depth)
      if (frame) out.push({ type: "frame", frame })
      return
    }
  }

  if (!isRecord(value)) return

  const before = out.length

  if (value.status !== undefined) {
    const status = normalizeStatus(value.status)
    if (status) out.push({ type: "status", status })
  }

  const facts = normalizeFacts(value.facts)
  if (facts.length > 0) out.push({ type: "facts", facts })

  const rows = normalizeRows(value.rows ?? value.steps ?? value.tasks)
  if (rows.length > 0) out.push({ type: "rows", rows })

  const messages = normalizeChat(value.chat ?? value.messages)
  if (messages.length > 0) out.push({ type: "chat", messages })

  if (out.length > before) return
  const frame = normalizeFrame(value, depth)
  if (frame) out.push({ type: "frame", frame })
}

function normalizeStatus(value: unknown): GenerativeUiStatus | undefined {
  if (typeof value === "string") return parseStatusText(value)
  if (!isRecord(value)) return undefined

  const label = cleanLine(value.label ?? value.text ?? value.title ?? value.message, LIMITS.label)
  if (!label) return undefined
  const detail = cleanLine(value.detail ?? value.description ?? value.subtitle, LIMITS.detail)
  const tone = normalizeTone(value.tone ?? value.state ?? value.status)

  return {
    label,
    ...(detail ? { detail } : {}),
    tone: tone ?? inferTone(label),
  }
}

function normalizeFacts(value: unknown): GenerativeUiFact[] {
  if (value === undefined || value === null) return []

  if (isRecord(value)) {
    return Object.entries(value)
      .slice(0, LIMITS.facts)
      .flatMap(([label, entry]) => {
        const key = cleanLine(label, LIMITS.label)
        const text = cleanLine(entry, LIMITS.value)
        return key && text ? [{ label: key, value: text }] : []
      })
  }

  if (!Array.isArray(value)) return []

  return value.slice(0, LIMITS.facts).flatMap((entry) => {
    if (typeof entry === "string") {
      const fact = parseFact(entry)
      return fact ? [fact] : []
    }

    if (!isRecord(entry)) return []
    const label = cleanLine(entry.label ?? entry.name ?? entry.key, LIMITS.label)
    const factValue = cleanLine(entry.value ?? entry.text ?? entry.detail, LIMITS.value)
    return label ? [{ label, value: factValue ?? "" }] : []
  })
}

function normalizeRows(value: unknown): GenerativeUiRow[] {
  if (!Array.isArray(value)) return []

  return value.slice(0, LIMITS.rows).flatMap((entry) => {
    if (typeof entry === "string") {
      const row = parseRow(entry)
      return row ? [row] : []
    }

    if (!isRecord(entry)) return []
    const label = cleanLine(entry.label ?? entry.title ?? entry.name ?? entry.text, LIMITS.label)
    if (!label) return []
    const detail = cleanLine(entry.detail ?? entry.description ?? entry.subtitle, LIMITS.detail)
    const icon = normalizeIcon(entry.icon)
    const tone = normalizeTone(entry.tone ?? entry.state ?? entry.status)

    return [
      {
        label,
        ...(detail ? { detail } : {}),
        ...(icon ? { icon } : {}),
        ...(tone ? { tone } : {}),
      },
    ]
  })
}

function normalizeChat(value: unknown): GenerativeUiChatMessage[] {
  if (!Array.isArray(value)) return []

  return value.slice(0, LIMITS.chatMessages).flatMap((entry) => {
    if (typeof entry === "string") {
      const message = parseChat(entry)
      return message ? [message] : []
    }

    if (!isRecord(entry)) return []
    const role = normalizeRole(entry.role ?? entry.from ?? entry.speaker) ?? "assistant"
    const text = cleanBlock(entry.text ?? entry.content ?? entry.message, LIMITS.chat)
    return text ? [{ role, text }] : []
  })
}

function normalizeRole(value: unknown): "user" | "assistant" | "system" | undefined {
  if (typeof value !== "string") return undefined
  const role = value.trim().toLowerCase()

  if (role === "user" || role === "human") return "user"
  if (role === "assistant" || role === "agent" || role === "ai" || role === "model") return "assistant"
  if (role === "system") return "system"
  return undefined
}

function normalizeTone(value: unknown): GenerativeUiTone | undefined {
  if (typeof value !== "string") return undefined
  const tone = value.trim().toLowerCase()

  if (TONES.has(tone as GenerativeUiTone)) return tone as GenerativeUiTone
  return TONE_WORDS[tone]
}

function normalizeIcon(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const icon = value.trim().toLowerCase()
  return /^[a-z][a-z0-9-]{1,23}$/.test(icon) ? icon : undefined
}

function cleanLine(value: unknown, max: number): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined
  const text = String(value).replace(controlCharacters, "").replace(/\s+/g, " ").trim()
  if (!text) return undefined
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}

function cleanBlock(value: unknown, max: number): string | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined
  const text = String(value)
    .replace(controlCharacters, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim()
  if (!text) return undefined
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text
}

function pushFacts(frame: MutableFrame, facts: readonly GenerativeUiFact[]) {
  if (frame.children.length >= LIMITS.children) return
  const existing = frame.children.find((node) => node.type === "facts")

  if (existing?.type === "facts") {
    const merged = [...existing.facts, ...facts].slice(0, LIMITS.facts)
    frame.children[frame.children.indexOf(existing)] = { type: "facts", facts: merged }
    return
  }

  frame.children.push({ type: "facts", facts: facts.slice(0, LIMITS.facts) })
}

function pushRows(frame: MutableFrame, rows: readonly GenerativeUiRow[]) {
  if (frame.children.length >= LIMITS.children) return
  const existing = frame.children.find((node) => node.type === "rows")

  if (existing?.type === "rows") {
    const merged = [...existing.rows, ...rows].slice(0, LIMITS.rows)
    frame.children[frame.children.indexOf(existing)] = { type: "rows", rows: merged }
    return
  }

  frame.children.push({ type: "rows", rows: rows.slice(0, LIMITS.rows) })
}

function pushChat(frame: MutableFrame, messages: readonly GenerativeUiChatMessage[]) {
  if (frame.children.length >= LIMITS.children) return
  const existing = frame.children.find((node) => node.type === "chat")

  if (existing?.type === "chat") {
    const merged = [...existing.messages, ...messages].slice(0, LIMITS.chatMessages)
    frame.children[frame.children.indexOf(existing)] = { type: "chat", messages: merged }
    return
  }

  frame.children.push({ type: "chat", messages: messages.slice(0, LIMITS.chatMessages) })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}
