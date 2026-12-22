/**
 * Parser for fenced ```ui blocks: the Rune UI outline grammar. Every non-blank line starts with a part name
 * (`row`, `box`, `item`, `say`, `kv` …), children are indented under their parent, and colour comes only from
 * `{tone}` words. The parser never throws: an unknown part stays a node and draws as quiet text, so half-written
 * outlines still render while they stream.
 */

export type GenerativeUiTone = "done" | "risk" | "proposal" | "working" | "accent" | "quiet"

export const GENERATIVE_UI_PART_NAMES = [
  "row",
  "col",
  "box",
  "screen",
  "phone",
  "arrow",
  "title",
  "text",
  "item",
  "kv",
  "say",
  "tools",
  "from",
  "toggle",
  "button",
  "field",
  "chips",
  "rule",
] as const

export type GenerativeUiPartName = (typeof GENERATIVE_UI_PART_NAMES)[number]

/** One line's part: its name as written, its `{word}`, `kv` label or `say` speaker, text and quiet detail. */
export type GenerativeUiPart = {
  readonly name: string
  readonly tone?: string
  readonly key: string
  readonly text: string
  readonly detail: string
}

export type GenerativeUiNode = {
  readonly part: GenerativeUiPart
  /** 1-based line in the outline, so keys stay put as lines stream in below. */
  readonly line: number
  /** Leading spaces (a tab counts as two). */
  readonly indent: number
  readonly kids: readonly GenerativeUiNode[]
}

export type GenerativeUiOutline = {
  readonly nodes: readonly GenerativeUiNode[]
}

export type GenerativeUiParseResult =
  | { readonly ok: true; readonly outline: GenerativeUiOutline }
  | { readonly ok: false; readonly reason: string; readonly pending: boolean }

/** Chat replies draw up to this many lines, nested container frames and words on one line. */
export const GENERATIVE_UI_LIMITS = {
  lines: 120,
  depth: 4,
  leafWords: 32,
  lineChars: 2000,
} as const

const DONE = ["done", "ship", "merged", "after", "works", "pass", "fixed", "live", "landed", "built", "ok", "yes", "on"]
const RISK = ["risk", "blocked", "broken", "bug", "bugs", "fail", "error", "warning", "danger", "revert", "no"]
const PROPOSAL = ["proposal", "proposed", "hold", "draft", "plan", "next", "pending", "waiting", "todo", "review", "decide"]
const WORKING = ["working", "running", "in progress", "building"]
const ACCENT = ["accent", "primary", "pick", "recommended"]

const CONTAINERS = new Set(["row", "col", "box", "screen", "phone"])
const YOU = ["kit", "you", "me"]

const controlCharacters = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g

/** The colour a `{word}` asks for: short words match whole (`on`, not `one`), longer ones by prefix. */
export function toneOf(word: string | undefined): GenerativeUiTone {
  if (!word) return "quiet"
  const value = word.trim().toLowerCase()
  const any = (words: readonly string[]) => words.some((item) => (item.length < 4 ? value === item : value.startsWith(item)))

  if (any(DONE)) return "done"
  if (any(RISK)) return "risk"
  if (any(PROPOSAL)) return "proposal"
  if (any(WORKING)) return "working"
  if (any(ACCENT)) return "accent"
  return "quiet"
}

/** Whether a `say` speaker is the person reading the reply (drawn on the right in a bubble). */
export function isYou(who: string): boolean {
  return YOU.some((name) => who.trim().toLowerCase() === name)
}

/** Whether a part lays out or frames its kids, so it counts towards the depth limit and draws without a panel. */
export function isContainer(name: string): boolean {
  return CONTAINERS.has(name)
}

/** Every word a line shows, for counting and plain-text fallbacks. */
export function partWords(part: GenerativeUiPart): string {
  const head = part.key && part.text ? `${part.key}: ${part.text}` : part.key || part.text
  return part.detail ? `${head} · ${part.detail}` : head
}

export function nodeWords(node: GenerativeUiNode): string {
  return partWords(node.part)
}

/** Parses one line's part the way the name asks: `say` splits its speaker, `kv` its label, `chips`/`tools` stay whole. */
export function parsePart(line: string): GenerativeUiPart {
  const trimmed = line.trim()
  const space = trimmed.indexOf(" ")
  const name = space < 0 ? trimmed : trimmed.slice(0, space)
  const rest = (space < 0 ? "" : trimmed.slice(space + 1)).trim()

  if (name === "say") {
    const colon = rest.indexOf(": ")
    const [head, words] =
      colon >= 0
        ? [rest.slice(0, colon), rest.slice(colon + 2)]
        : rest.endsWith(":")
          ? [rest.slice(0, -1), ""]
          : ["", rest]
    const brace = head.indexOf("{")
    const who = brace >= 0 ? head.slice(0, brace).trim() : head.trim()
    const how =
      brace >= 0
        ? head
            .slice(brace + 1)
            .trimEnd()
            .replace(/}+$/, "")
            .trim()
        : undefined

    return {
      name,
      ...(how ? { tone: how } : {}),
      key: who,
      text: words.trim(),
      detail: "",
    }
  }

  if (name === "kv") {
    const colon = rest.indexOf(":")
    const label = (colon < 0 ? rest : rest.slice(0, colon)).trim()
    const value = colon < 0 ? "" : rest.slice(colon + 1).trim()
    const [tone, body] = tonePrefix(value)
    const [text, detail] = splitDetail(body)

    return { name, ...(tone ? { tone } : {}), key: label, text, detail }
  }

  if (name === "chips" || name === "tools") {
    return { name, key: "", text: rest, detail: "" }
  }

  const [tone, body] = tonePrefix(rest)
  const [text, detail] = splitDetail(body)

  return { name, ...(tone ? { tone } : {}), key: "", text, detail }
}

/**
 * Parses an outline body into nodes. Lines that cannot be placed still become nodes; indentation is tolerant
 * here (the checker is where odd indents become errors), so streaming partials draw without failing.
 */
export function parseOutline(source: string): GenerativeUiNode[] {
  const lines = source
    .split("\n")
    .map((raw, index) => ({ line: index + 1, raw, indent: indentOf(raw) }))
    .filter((entry) => entry.raw.trim().length > 0)

  const take = (at: { index: number }, minimum: number): GenerativeUiNode[] => {
    const out: GenerativeUiNode[] = []

    while (at.index < lines.length) {
      const entry = lines[at.index]
      if (entry.indent < minimum) break
      at.index++

      const next = lines[at.index]
      const kids = next && next.indent > entry.indent ? take(at, next.indent) : []
      out.push({
        part: parsePart(entry.raw),
        line: entry.line,
        indent: entry.indent,
        kids,
      })
    }

    return out
  }

  const nodes = take({ index: 0 }, 0)
  return limitNodes(nodes)
}

/**
 * Parses a fenced ```ui body. While `streaming`, the half-written last line (no trailing newline yet) is kept out
 * so the outline only grows by whole lines. Empty input is the only failure; unknown parts render as quiet text.
 */
export function parseGenerativeUi(source: string, options: { streaming?: boolean } = {}): GenerativeUiParseResult {
  const streaming = !!options.streaming
  const cleaned = source
    .replace(/\r\n?/g, "\n")
    .replace(controlCharacters, "")
    .split("\n")
    .map((line) => (line.length > GENERATIVE_UI_LIMITS.lineChars ? line.slice(0, GENERATIVE_UI_LIMITS.lineChars) : line))

  // A reply still streaming has no newline after its last line: hold it back until the next delta completes it.
  if (streaming && cleaned.length > 0 && cleaned.at(-1) !== "" && !source.endsWith("\n")) cleaned.pop()

  const body = cleaned.join("\n")
  const nodes = parseOutline(body)

  if (nodes.length === 0) return { ok: false, reason: "empty outline", pending: streaming }
  return { ok: true, outline: { nodes } }
}

/** Flattens an outline to indented plain lines, for word counts, copy and screen readers. */
export function outlineText(nodes: readonly GenerativeUiNode[]): string {
  const walk = (list: readonly GenerativeUiNode[], depth: number, out: string[]) => {
    for (const node of list) {
      const words = nodeWords(node)
      if (words) out.push(`${"  ".repeat(depth)}${words}`)
      walk(node.kids, depth + (words ? 1 : 0), out)
    }
  }

  const out: string[] = []
  walk(nodes, 0, out)
  return out.join("\n")
}

function tonePrefix(value: string): [string | undefined, string] {
  if (!value.startsWith("{")) return [undefined, value]
  const close = value.indexOf("}", 1)
  if (close < 0) return [undefined, value]
  const word = value.slice(1, close).trim()
  if (!word || word.length > 32 || word.includes("{")) return [undefined, value]
  return [word, value.slice(close + 1).trimStart()]
}

function splitDetail(value: string): [string, string] {
  const dot = value.indexOf(" · ")
  if (dot < 0) return [value.trim(), ""]
  return [value.slice(0, dot).trim(), value.slice(dot + 3).trim()]
}

/** Leading whitespace, a tab counting as two spaces, as the reference grammar measures it. */
function indentOf(line: string): number {
  let total = 0
  for (const char of line) {
    if (char === "\t") total += 2
    else if (/\s/.test(char)) total += 1
    else break
  }
  return total
}

/** Bounds the tree: at most 120 lines and 4 nested container frames, so a hostile fence cannot bloat the DOM. */
function limitNodes(nodes: readonly GenerativeUiNode[]): GenerativeUiNode[] {
  const budget = { left: GENERATIVE_UI_LIMITS.lines }

  const walk = (list: readonly GenerativeUiNode[], depth: number): GenerativeUiNode[] => {
    const out: GenerativeUiNode[] = []

    for (const node of list) {
      if (budget.left <= 0) break
      const container = isContainer(node.part.name)
      if (container && depth >= GENERATIVE_UI_LIMITS.depth) continue
      budget.left--
      const nextDepth = depth + (container ? 1 : 0)
      const kids = walk(node.kids, nextDepth)
      out.push({ ...node, kids })
    }

    return out
  }

  return walk(nodes, 0)
}
