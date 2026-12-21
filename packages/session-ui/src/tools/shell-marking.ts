import { createSignal } from "solid-js"

// Mirrors packages/gui-plugins/src/terminal/settings.ts so the terminal plugin and rendered shell output agree on the
// setting key, values and startup env names without session-ui importing the plugin package.
export type ShellMarking = "bash" | "cmd" | "powershell"

export const defaultShellMarking: ShellMarking = "bash"

export const SHELL_MARKING_STORAGE = "settings.v3"
export const SHELL_MARKING_DESKTOP_STORAGE = "default.dat"

export const SHELL_MARKING_ENV = {
  marking: "CODER_RUPEE_SHELL_MARKING",
  integration: "CODER_RUPEE_SHELL_INTEGRATION",
} as const

export type ShellSegmentKind =
  | "command"
  | "argument"
  | "flag"
  | "string"
  | "variable"
  | "comment"
  | "operator"
  | "path"
  | "folder"
  | "prompt"
  | "whitespace"

export type ShellSegment = {
  kind: ShellSegmentKind
  text: string
  start: number
  end: number
  command?: number
  commandStart?: boolean
  commandEnd?: boolean
  folder?: boolean
}

export type ShellCommand = {
  index: number
  start: number
  end: number
  text: string
}

export type ShellMarkingResult = {
  readonly marking: ShellMarking
  readonly segments: readonly ShellSegment[]
  readonly commands: readonly ShellCommand[]
}

/** The syntax language shell commands are marked with. */
export function shellMarkingLanguage(marking: ShellMarking) {
  return marking
}

/** Accepts the setting's canonical values and common shell aliases, defaulting to Bash for anything else. */
export function normalizeShellMarking(value: unknown): ShellMarking {
  const text = typeof value === "string" ? value.trim().toLowerCase() : ""

  if (text === "cmd" || text === "bat" || text === "batch") return "cmd"
  if (text === "powershell" || text === "pwsh" || text === "ps" || text === "ps1") return "powershell"

  return defaultShellMarking
}

function objectRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

/** Reads the marking from a settings document or terminal runtime snapshot, tolerating missing fields. */
export function shellMarkingFromSettings(value: unknown): ShellMarking {
  const root = objectRecord(value)

  if (!root) return normalizeShellMarking(value)
  const general = objectRecord(root.general)
  const terminal = objectRecord(root.terminal)
  const candidates = [
    general?.shellMarking,
    general?.shellMarkingLanguage,
    root.shellMarking,
    root.shellMarkingLanguage,
    terminal?.shellMarking,
    terminal?.shellMarkingLanguage,
  ]
  const found = candidates.find((candidate) => typeof candidate === "string" && candidate.trim())

  return normalizeShellMarking(found)
}

export function parsePersistedShellMarking(raw: string | null | undefined): ShellMarking {
  if (!raw) return defaultShellMarking

  try {
    return shellMarkingFromSettings(JSON.parse(raw))
  } catch {
    return defaultShellMarking
  }
}

function storageReader(): Pick<Storage, "getItem"> | undefined {
  try {
    return typeof localStorage === "object" ? localStorage : undefined
  } catch {
    return undefined
  }
}

/** Reads the persisted app setting from browser storage, falling back to the Bash default when absent. */
export function readPersistedShellMarking(): ShellMarking {
  return parsePersistedShellMarking(storageReader()?.getItem(SHELL_MARKING_STORAGE))
}

function desktopSettingsReader(): (() => Promise<string | null>) | undefined {
  if (typeof window !== "object") return undefined
  const api = objectRecord(Reflect.get(window, "api"))
  const get = api?.storeGet

  if (typeof get !== "function") return undefined

  return async () => {
    const raw: unknown = await Reflect.apply(get, api, [SHELL_MARKING_DESKTOP_STORAGE, SHELL_MARKING_STORAGE])

    return typeof raw === "string" ? raw : null
  }
}

async function readDesktopShellMarking(): Promise<ShellMarking | undefined> {
  const read = desktopSettingsReader()

  if (!read) return undefined

  try {
    const raw = await read()

    return raw === null ? undefined : parsePersistedShellMarking(raw)
  } catch {
    return undefined
  }
}

export type ShellMarkingReader = () => Promise<string | null> | string | null

export async function readTerminalShellMarking(read?: ShellMarkingReader): Promise<ShellMarking> {
  if (read) return parsePersistedShellMarking(await read())
  const desktop = await readDesktopShellMarking()

  return desktop ?? readPersistedShellMarking()
}

const [shellMarking, setShellMarking] = createSignal<ShellMarking>(readPersistedShellMarking())

/** Reactive shell marking setting; refreshes on focus, storage changes and when the desktop bridge is available. */
export const shellMarkingSetting = shellMarking

export function refreshShellMarking(): ShellMarking {
  const next = readPersistedShellMarking()

  if (next !== shellMarking()) setShellMarking(next)
  void readDesktopShellMarking().then(
    (desktop) => {
      if (desktop && desktop !== shellMarking()) setShellMarking(desktop)
    },
    () => undefined,
  )

  return next
}

let synced = false

function ensureShellMarkingSync() {
  if (synced || typeof window !== "object" || typeof window.addEventListener !== "function") return
  synced = true
  const refresh = () => void refreshShellMarking()
  window.addEventListener("focus", refresh)
  window.addEventListener("storage", refresh)
  if (typeof document === "object" && typeof document.addEventListener === "function")
    document.addEventListener("visibilitychange", refresh)
}

ensureShellMarkingSync()

/** Uses an explicit fence language when it names a shell syntax, otherwise the configured terminal marking. */
export function shellMarkingForLanguage(language: string | undefined, fallback: ShellMarking = shellMarking()): ShellMarking {
  const value = language?.toLowerCase()

  if (value === "cmd" || value === "bat" || value === "batch") return "cmd"
  if (value === "powershell" || value === "pwsh" || value === "ps1") return "powershell"

  return fallback
}

export function shellSegmentMarkers(segment: ShellSegment): string | undefined {
  const markers = [
    segment.commandStart ? "command-start" : undefined,
    segment.commandEnd ? "command-end" : undefined,
    segment.folder ? "folder" : undefined,
  ].filter((value): value is string => !!value)

  return markers.length ? markers.join(" ") : undefined
}

function variableLength(text: string, index: number, marking: ShellMarking) {
  const ch = text[index]

  if (marking === "cmd") {
    if (ch !== "%" && ch !== "!") return 0
    const close = text.indexOf(ch, index + 1)

    if (close <= index + 1) return 0
    const body = text.slice(index + 1, close)

    return /\s/.test(body) ? 0 : close - index + 1
  }

  if (ch !== "$") return 0
  const rest = text.slice(index)
  const match =
    marking === "powershell"
      ? /^\$(?:[A-Za-z_][A-Za-z0-9_]*(?::[A-Za-z_][A-Za-z0-9_]*)?|\{[^}\n]+\}|[?$^_])/.exec(rest)
      : /^\$(?:[A-Za-z_][A-Za-z0-9_]*|\{[^}\n]+\}|[0-9]+|[?$!#@*-])/.exec(rest)

  return match ? match[0].length : 0
}

function stringLength(text: string, index: number, marking: ShellMarking) {
  const quote = text[index]

  if (marking === "cmd" && quote !== '"') return 0
  if (quote !== '"' && quote !== "'") return 0
  let cursor = index + 1

  while (cursor < text.length) {
    const ch = text[cursor]

    if (ch === "\n") return cursor - index
    if (marking === "powershell" && quote === "'" && ch === "'") {
      if (text[cursor + 1] === "'") {
        cursor += 2
        continue
      }

      return cursor + 1 - index
    }
    if (ch === quote) {
      if (marking !== "cmd" && quote === '"' && text[cursor - 1] === "\\") {
        cursor++
        continue
      }

      return cursor + 1 - index
    }
    if (marking === "powershell" && quote === '"' && ch === "`") {
      cursor += 2
      continue
    }
    if (marking === "bash" && quote === '"' && ch === "\\") {
      cursor += 2
      continue
    }
    cursor++
  }

  return cursor - index
}

function operatorLength(text: string, index: number, marking: ShellMarking) {
  const rest = text.slice(index)
  const match =
    marking === "powershell"
      ? /^(?:\d+)?(?:>>|<<|>&|<&|\|&|&&|\|\||[|&;<>(){}])/.exec(rest)
      : /^(?:\d+)?(?:>>|<<|>&|<&|\|&|&&|\|\||[|&;<>()])/.exec(rest)

  return match ? match[0] : undefined
}

function isCommandSeparator(operator: string) {
  const bare = operator.replace(/^\d+/, "")

  return bare === "|" || bare === "||" || bare === "&&" || bare === ";" || bare === "&" || bare === "|&"
}

function isWordBoundary(text: string, index: number, marking: ShellMarking) {
  const ch = text[index] ?? ""

  if (/\s/.test(ch)) return true
  if ("|&;<>()".includes(ch)) return true
  if (marking === "powershell" && "{}".includes(ch)) return true
  if (ch === '"') return true
  if ((marking === "bash" || marking === "powershell") && ch === "'") return true

  return variableLength(text, index, marking) > 0
}

function isFlag(token: string, marking: ShellMarking) {
  if (marking === "cmd") return /^\/[A-Za-z?][A-Za-z0-9_-]*(?::[^\\/\s]+)?$/.test(token)
  if (marking === "powershell") return /^-{1,2}[A-Za-z][\w-]*(?::.*)?$/.test(token)

  return /^(?:--?|-{1,2}[A-Za-z0-9][\w-]*(?:=.*)?)$/.test(token)
}

function isFolderPath(token: string, marking: ShellMarking) {
  const value = token.replace(/[\\/]+$/, "")
  const pathLike =
    /^[A-Za-z]:[\\/]/.test(token) ||
    token.startsWith("\\\\") ||
    token.startsWith("/") ||
    token.startsWith("./") ||
    token.startsWith("../") ||
    token.startsWith("~/") ||
    token.startsWith(".\\") ||
    token.startsWith("..\\") ||
    token.startsWith("~\\") ||
    (marking !== "cmd" && token.includes("/")) ||
    token.includes("\\")

  if (!pathLike) return false
  if (token.endsWith("/") || token.endsWith("\\")) return true
  if (!value || value === "." || value === ".." || value === "~") return true
  const last = value.split(/[\\/]/).at(-1) ?? ""

  return !last.includes(".")
}

const directoryCommands = new Set(["cd", "pushd", "chdir", "set-location", "sl", "push-location"])

function matchPrompt(text: string, index: number, marking: ShellMarking) {
  const rest = text.slice(index)

  if (marking === "bash") {
    if (/^\$(?=\s|$)/.test(rest)) return { text: "$", folder: false }
    const contextual = /^[\w.-]+@[\w.-]+:([^\s$#]*)[$#](?=\s|$)/.exec(rest)

    if (contextual) return { text: contextual[0], folder: !!contextual[1]?.trim() }
  }

  if (marking === "cmd") {
    if (/^>(?=\s|$)/.test(rest)) return { text: ">", folder: false }
    const drive = /^[A-Za-z]:\\[^>\r\n]*>/.exec(rest)

    if (drive) return { text: drive[0], folder: true }
  }

  if (marking === "powershell") {
    const prompt = /^PS(?:\s+[^>\r\n]*)?>(?=\s|$)/.exec(rest)

    if (prompt) return { text: prompt[0], folder: /\S/.test(prompt[0].slice(2, -1)) }
  }

  return undefined
}

/** Marks shell source into styled segments with command start/end and folder annotations. */
export function markShellText(text: string, markingInput: unknown = shellMarkingSetting()): ShellMarkingResult {
  const marking = normalizeShellMarking(markingInput)
  const segments: ShellSegment[] = []
  const commands: ShellCommand[] = []
  let cursor = 0
  let lineLeading = true
  let expectCommand = true
  let commandIndex = -1
  let previousCommandName = ""
  let lastCommandSegment = -1

  const push = (
    kind: ShellSegmentKind,
    start: number,
    end: number,
    extra?: Pick<ShellSegment, "commandStart" | "folder">,
  ) => {
    if (end <= start) return
    const part = text.slice(start, end)
    const segment: ShellSegment = { kind, text: part, start, end, ...extra }
    const inCommand =
      commandIndex >= 0 &&
      (kind === "command" ||
        kind === "argument" ||
        kind === "flag" ||
        kind === "string" ||
        kind === "variable" ||
        kind === "path" ||
        kind === "folder")

    if (inCommand) {
      segment.command = commandIndex
      const command = commands[commandIndex]
      const previous = segments[lastCommandSegment]

      if (previous && previous.command === commandIndex && previous.commandEnd) delete previous.commandEnd
      segment.commandEnd = true
      lastCommandSegment = segments.length
      if (command) {
        command.end = end
        command.text = text.slice(command.start, end)
      }
    }

    segments.push(segment)
  }

  const startCommand = (name: string, start: number) => {
    commandIndex = commands.length
    lastCommandSegment = -1
    commands.push({ index: commandIndex, start, end: start, text: "" })
    previousCommandName = name.toLowerCase()
    expectCommand = false
  }

  while (cursor < text.length) {
    const ch = text[cursor] ?? ""
    const rest = text.slice(cursor)

    if (ch === "\n" || ch === "\r") {
      push("whitespace", cursor, cursor + 1)
      cursor++
      lineLeading = true
      expectCommand = true
      commandIndex = -1
      previousCommandName = ""
      continue
    }

    if (ch === " " || ch === "\t") {
      const match = /^[ \t]+/.exec(rest)
      const length = match ? match[0].length : 1
      push("whitespace", cursor, cursor + length)
      cursor += length
      continue
    }

    if (lineLeading) {
      const prompt = matchPrompt(text, cursor, marking)

      if (prompt) {
        push("prompt", cursor, cursor + prompt.text.length, { folder: prompt.folder || undefined })
        cursor += prompt.text.length
        lineLeading = false
        expectCommand = true
        previousCommandName = ""
        commandIndex = -1
        continue
      }
      lineLeading = false
    }

    if (
      (marking === "bash" || marking === "powershell") &&
      (ch === "#" || (marking === "powershell" && rest.startsWith("<#")))
    ) {
      const end =
        marking === "powershell" && rest.startsWith("<#")
          ? (() => {
              const close = text.indexOf("#>", cursor + 2)

              return close < 0 ? text.length : close + 2
            })()
          : (() => {
              const newline = text.indexOf("\n", cursor)

              return newline < 0 ? text.length : newline
            })()
      push("comment", cursor, end)
      cursor = end
      continue
    }

    if (
      marking === "cmd" &&
      (lineLeading || expectCommand) &&
      (rest.startsWith("::") || /^rem(?:\s|$)/i.test(rest))
    ) {
      const newline = text.indexOf("\n", cursor)
      const end = newline < 0 ? text.length : newline
      push("comment", cursor, end)
      cursor = end
      continue
    }

    const variable = variableLength(text, cursor, marking)

    if (variable > 0) {
      push("variable", cursor, cursor + variable)
      cursor += variable
      continue
    }

    const string = stringLength(text, cursor, marking)

    if (string > 0) {
      push("string", cursor, cursor + string)
      cursor += string
      continue
    }

    const operator = operatorLength(text, cursor, marking)

    if (operator) {
      push("operator", cursor, cursor + operator.length)
      cursor += operator.length
      if (isCommandSeparator(operator)) {
        expectCommand = true
        previousCommandName = ""
        commandIndex = -1
        lastCommandSegment = -1
      }
      continue
    }

    const start = cursor

    while (cursor < text.length && !isWordBoundary(text, cursor, marking)) cursor++
    if (cursor === start) cursor++

    const token = text.slice(start, cursor)
    if (expectCommand && /^[A-Za-z_][A-Za-z0-9_]*=/.test(token)) {
      push("variable", start, cursor)
      continue
    }
    if (expectCommand) {
      startCommand(token, start)
      push("command", start, cursor, { commandStart: true })
      continue
    }

    if (directoryCommands.has(previousCommandName) && !isFlag(token, marking)) {
      push("folder", start, cursor, { folder: true })
      continue
    }

    if (isFlag(token, marking)) {
      push("flag", start, cursor)
      continue
    }

    if (isFolderPath(token, marking)) {
      push("folder", start, cursor, { folder: true })
      continue
    }

    if (/[\\/]/.test(token) || /^[A-Za-z]:/.test(token)) {
      push("path", start, cursor)
      continue
    }

    push("argument", start, cursor)
  }

  return { marking, segments, commands }
}

/** Renders marked shell source into `container` using spans only, never HTML strings. */
export function renderShellMarking(container: HTMLElement, text: string, marking?: unknown): ShellMarkingResult {
  const resolved = normalizeShellMarking(marking ?? shellMarkingSetting())
  const result = markShellText(text, resolved)
  const doc = container.ownerDocument
  const fragment = doc.createDocumentFragment()

  for (const segment of result.segments) {
    if (segment.kind === "whitespace") {
      fragment.append(doc.createTextNode(segment.text))
      continue
    }
    const span = doc.createElement("span")
    span.dataset.shellSegment = segment.kind
    const marker = shellSegmentMarkers(segment)

    if (segment.command !== undefined) span.dataset.shellCommand = String(segment.command)
    if (marker) span.dataset.shellMarker = marker
    span.textContent = segment.text
    fragment.append(span)
  }

  container.dataset.shellMarking = resolved
  container.replaceChildren(fragment)

  return result
}

/** Marks a markdown code block's `<code>` element with the fence's syntax or the configured terminal marking. */
export function markShellCodeElement(
  code: HTMLElement,
  source: string,
  language: string | undefined,
  fallback?: ShellMarking,
) {
  const marking = shellMarkingForLanguage(language, fallback ?? shellMarking())

  renderShellMarking(code, source, marking)

  return marking
}
