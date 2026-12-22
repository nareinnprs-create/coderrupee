import { For, Show, type JSX } from "solid-js"
import {
  isContainer,
  isYou,
  nodeWords,
  toneOf,
  type GenerativeUiNode,
  type GenerativeUiOutline,
  type GenerativeUiPart,
  type GenerativeUiTone,
} from "./generative-ui-outline"

type Group = { readonly panel: true; readonly nodes: readonly GenerativeUiNode[] } | { readonly panel: false; readonly node: GenerativeUiNode }

/** Top-level frames stand alone; loose lines (chat, controls, facts) share one quiet panel, as a picture of an interface. */
function groups(nodes: readonly GenerativeUiNode[]): Group[] {
  const out: Group[] = []
  let loose: GenerativeUiNode[] = []

  const flush = () => {
    if (loose.length > 0) out.push({ panel: true, nodes: loose })
    loose = []
  }

  for (const node of nodes) {
    if (framed(node)) {
      flush()
      out.push({ panel: false, node })
    } else loose.push(node)
  }
  flush()
  return out
}

function framed(node: GenerativeUiNode): boolean {
  return isContainer(node.part.name) || (unknown(node.part) && node.kids.length > 0)
}

function unknown(part: GenerativeUiPart): boolean {
  return !KNOWN.has(part.name)
}

const KNOWN = new Set([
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
])

export function GenerativeUi(props: { outline: GenerativeUiOutline }) {
  return (
    <div data-component="generative-ui" dir="auto">
      <For each={groups(props.outline.nodes)}>
        {(group) =>
          group.panel ? (
            <div data-slot="generative-ui-panel">
              <For each={group.nodes}>{(node) => <Node node={node} />}</For>
            </div>
          ) : (
            <Node node={group.node} />
          )
        }
      </For>
    </div>
  )
}

function Node(props: { node: GenerativeUiNode }): JSX.Element {
  const part = () => props.node.part
  const line = () => String(props.node.line)

  switch (part().name) {
    case "row":
      return (
        <div data-slot="generative-ui-row" data-line={line()}>
          <For each={props.node.kids}>{(kid) => <Node node={kid} />}</For>
        </div>
      )
    case "col":
      return (
        <div data-slot="generative-ui-col" data-line={line()}>
          <For each={props.node.kids}>{(kid) => <Node node={kid} />}</For>
        </div>
      )
    case "box":
      return <Frame node={props.node} kind="box" />
    case "screen":
      return <Frame node={props.node} kind="screen" />
    case "phone":
      return <Frame node={props.node} kind="phone" />
    case "arrow":
      return (
        <span data-slot="generative-ui-arrow" data-line={line()} aria-hidden="true">
          <Arrow />
        </span>
      )
    case "title":
      return (
        <div data-slot="generative-ui-title" data-line={line()}>
          <InlineText text={part().text} />
        </div>
      )
    case "text":
      return (
        <div data-slot="generative-ui-text" data-line={line()}>
          <InlineText text={part().text} />
        </div>
      )
    case "item":
      return (
        <div data-slot="generative-ui-item" data-tone={toneOf(part().tone)} data-line={line()}>
          <Mark tone={part().tone ? toneOf(part().tone) : "quiet"} />
          <span data-slot="generative-ui-item-body">
            <InlineText text={part().text} />
            <Show when={part().detail}>
              <span data-slot="generative-ui-detail">{part().detail}</span>
            </Show>
          </span>
        </div>
      )
    case "kv":
      return <Kv part={part()} line={line()} />
    case "say":
      return <Say node={props.node} />
    case "tools":
      return (
        <div data-slot="generative-ui-tools" data-line={line()}>
          {`Used ${part().text}`}
        </div>
      )
    case "from":
      return (
        <div data-slot="generative-ui-from" data-line={line()}>
          <span data-slot="generative-ui-from-label">From</span>
          <span data-slot="generative-ui-from-name">{part().text}</span>
          <span data-slot="generative-ui-from-chevron" aria-hidden="true">
            ›
          </span>
        </div>
      )
    case "toggle":
      return (
        <div data-slot="generative-ui-toggle" data-on={part().tone === "on" ? "true" : "false"} data-line={line()}>
          <span data-slot="generative-ui-toggle-label">
            <InlineText text={part().text} />
          </span>
          <span data-slot="generative-ui-switch" aria-hidden="true">
            <span data-slot="generative-ui-switch-knob" />
          </span>
        </div>
      )
    case "button":
      return (
        <span
          data-slot="generative-ui-button"
          data-variant={toneOf(part().tone) === "accent" ? "primary" : "default"}
          data-line={line()}
        >
          {part().text}
        </span>
      )
    case "field":
      return (
        <div data-slot="generative-ui-field" data-line={line()}>
          {part().text}
        </div>
      )
    case "chips":
      return (
        <div data-slot="generative-ui-chips" data-line={line()}>
          <For each={part().text.split(",").map((chip) => chip.trim()).filter(Boolean)}>
            {(chip) => <span data-slot="generative-ui-chip">{chip}</span>}
          </For>
        </div>
      )
    case "rule":
      return <div data-slot="generative-ui-rule" data-line={line()} />
    default:
      return (
        <div data-slot="generative-ui-unknown" data-line={line()}>
          {[part().name, nodeWords(props.node)].filter(Boolean).join(" ")}
        </div>
      )
  }
}

function Frame(props: { node: GenerativeUiNode; kind: "box" | "screen" | "phone" }) {
  const title = () => nodeWords(props.node)
  return (
    <section
      data-slot="generative-ui-frame"
      data-kind={props.kind}
      data-line={String(props.node.line)}
    >
      <Show when={props.kind === "screen"}>
        <div data-slot="generative-ui-frame-bar" aria-hidden="true">
          <span data-slot="generative-ui-window-dot" />
          <span data-slot="generative-ui-window-dot" />
          <span data-slot="generative-ui-window-dot" />
          <Show when={title()}>
            <span data-slot="generative-ui-window-title">{title()}</span>
          </Show>
        </div>
      </Show>
      <Show when={props.kind !== "screen" && title()}>
        <div data-slot="generative-ui-frame-title">{title()}</div>
      </Show>
      <div data-slot="generative-ui-frame-body">
        <For each={props.node.kids}>{(kid) => <Node node={kid} />}</For>
      </div>
    </section>
  )
}

function Kv(props: { part: GenerativeUiPart; line: string }) {
  const tone = () => (props.part.tone ? toneOf(props.part.tone) : undefined)
  return (
    <div data-slot="generative-ui-kv" data-line={props.line}>
      <div data-slot="generative-ui-kv-label">{props.part.key}</div>
      <div data-slot="generative-ui-kv-value" data-tone={tone() ?? "quiet"}>
        <Show when={tone() && tone() !== "quiet"}>
          <Mark tone={tone() ?? "quiet"} />
        </Show>
        <span data-slot="generative-ui-kv-body">
          <InlineText text={props.part.text} />
          <Show when={props.part.detail}>
            <span data-slot="generative-ui-detail">{props.part.detail}</span>
          </Show>
        </span>
      </div>
    </div>
  )
}

function Say(props: { node: GenerativeUiNode }) {
  const part = () => props.node.part
  const how = () => part().tone ?? ""
  const spoken = () => how().toLowerCase().includes("voice") || how().toLowerCase().includes("spoken")
  const tools = () => props.node.kids.filter((kid) => kid.part.name === "tools").map((kid) => kid.part.text)

  return (
    <Show
      when={isYou(part().key)}
      fallback={
        <div data-slot="generative-ui-say" data-side="other" data-line={String(props.node.line)}>
          <div data-slot="generative-ui-say-head">
            <Show when={spoken()} fallback={<Mark tone="quiet" />}>
              <Voice />
            </Show>
            <span data-slot="generative-ui-say-who">{part().key}</span>
            <Show when={how()}>
              <span data-slot="generative-ui-say-how">{how()}</span>
            </Show>
          </div>
          <Show when={tools().length > 0}>
            <div data-slot="generative-ui-say-tools">{`Used ${tools().join(", ")}`}</div>
          </Show>
          <div data-slot="generative-ui-say-text" data-spoken={spoken() ? "true" : undefined}>
            <InlineText text={part().text} />
          </div>
        </div>
      }
    >
      <div data-slot="generative-ui-say" data-side="you" data-line={String(props.node.line)}>
        <Show when={spoken() || how()}>
          <div data-slot="generative-ui-say-tag">
            <Show when={spoken()}>
              <Voice />
            </Show>
            <Show when={how()}>
              <span data-slot="generative-ui-say-how">{how()}</span>
            </Show>
          </div>
        </Show>
        <div data-slot="generative-ui-say-bubble">
          <InlineText text={part().text} />
        </div>
      </div>
    </Show>
  )
}

function Mark(props: { tone: GenerativeUiTone }) {
  return <span data-slot="generative-ui-mark" data-tone={props.tone} aria-hidden="true" />
}

/** Draws `#123` references as small inline chips; everything else stays plain text. */
function InlineText(props: { text: string }) {
  const pieces = () => props.text.split(/(#\d+)/g).filter((piece) => piece.length > 0)
  return (
    <For each={pieces()}>
      {(piece) =>
        /^#\d+$/.test(piece) ? <span data-slot="generative-ui-inline-chip">{piece}</span> : <bdi dir="auto">{piece}</bdi>
      }
    </For>
  )
}

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  )
}

function Voice() {
  return (
    <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 19v3" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Z" />
    </svg>
  )
}

export type { GenerativeUiTone }
