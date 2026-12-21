import { For, Show, type JSX } from "solid-js"
import { Icon } from "@coderrupee/ui/icon"
import type { IconName } from "@coderrupee/ui/icons/catalog"
import type {
  GenerativeUiChatMessage,
  GenerativeUiFact,
  GenerativeUiFrame,
  GenerativeUiNode,
  GenerativeUiOutline,
  GenerativeUiRow,
  GenerativeUiStatus,
  GenerativeUiTone,
} from "./generative-ui-outline"

const icons: Readonly<Record<string, IconName>> = {
  check: "circle-check",
  "circle-check": "circle-check",
  success: "circle-check",
  done: "circle-check",
  error: "circle-x",
  "circle-x": "circle-x",
  failed: "circle-x",
  warning: "warning",
  warn: "warning",
  pending: "warning",
  clock: "status",
  time: "status",
  status: "status",
  info: "info",
  task: "task",
  subagent: "task",
  agent: "task",
  terminal: "terminal",
  shell: "terminal",
  command: "terminal",
  file: "folder",
  folder: "folder",
  edit: "edit",
  write: "edit",
  patch: "edit",
  search: "magnifying-glass",
  magnifying: "magnifying-glass",
  eye: "eye",
  read: "eye",
  brain: "brain",
  thought: "brain",
  glasses: "glasses",
  mcp: "mcp",
  tool: "mcp",
  code: "code",
  prompt: "prompt",
  chat: "comment",
  comment: "comment",
  archive: "archive",
  checklist: "checklist",
  list: "checklist",
  stop: "stop",
  globe: "globe",
  web: "globe",
  skill: "post-skill",
}

export function GenerativeUi(props: { outline: GenerativeUiOutline }) {
  return (
    <div data-component="generative-ui">
      <Show when={props.outline.title || props.outline.description}>
        <header data-slot="generative-ui-header">
          <Show when={props.outline.title}>
            {(title) => (
              <bdi dir="auto" data-slot="generative-ui-title">
                {title()}
              </bdi>
            )}
          </Show>
          <Show when={props.outline.description}>
            {(description) => (
              <bdi dir="auto" data-slot="generative-ui-description">
                {description()}
              </bdi>
            )}
          </Show>
        </header>
      </Show>
      <For each={props.outline.frames}>{(frame) => <Frame frame={frame} />}</For>
    </div>
  )
}

function Frame(props: { frame: GenerativeUiFrame }) {
  return (
    <section data-slot="generative-ui-frame" data-tone={props.frame.tone ?? "neutral"}>
      <Show when={props.frame.title || props.frame.description}>
        <header data-slot="generative-ui-frame-header">
          <Show when={props.frame.title}>
            {(title) => (
              <bdi dir="auto" data-slot="generative-ui-frame-title">
                {title()}
              </bdi>
            )}
          </Show>
          <Show when={props.frame.description}>
            {(description) => (
              <bdi dir="auto" data-slot="generative-ui-frame-description">
                {description()}
              </bdi>
            )}
          </Show>
        </header>
      </Show>
      <div data-slot="generative-ui-frame-body">
        <For each={props.frame.children}>{(node) => <Node node={node} />}</For>
      </div>
    </section>
  )
}

function Node(props: { node: GenerativeUiNode }): JSX.Element {
  if (props.node.type === "status") return <Status status={props.node.status} />
  if (props.node.type === "facts") return <Facts facts={props.node.facts} />
  if (props.node.type === "rows") return <Rows rows={props.node.rows} />
  if (props.node.type === "chat") return <Chat messages={props.node.messages} />
  return <Frame frame={props.node.frame} />
}

function Status(props: { status: GenerativeUiStatus }) {
  return (
    <div data-slot="generative-ui-status" data-tone={props.status.tone}>
      <span data-slot="generative-ui-status-dot" aria-hidden="true" />
      <bdi dir="auto" data-slot="generative-ui-status-label">
        {props.status.label}
      </bdi>
      <Show when={props.status.detail}>
        {(detail) => (
          <bdi dir="auto" data-slot="generative-ui-status-detail">
            {detail()}
          </bdi>
        )}
      </Show>
    </div>
  )
}

function Facts(props: { facts: readonly GenerativeUiFact[] }) {
  return (
    <dl data-slot="generative-ui-facts">
      <For each={props.facts}>
        {(fact) => (
          <div data-slot="generative-ui-fact">
            <dt>
              <bdi dir="auto">{fact.label}</bdi>
            </dt>
            <Show when={fact.value}>
              <dd>
                <bdi dir="auto">{fact.value}</bdi>
              </dd>
            </Show>
          </div>
        )}
      </For>
    </dl>
  )
}

function Rows(props: { rows: readonly GenerativeUiRow[] }) {
  return (
    <ul data-slot="generative-ui-rows">
      <For each={props.rows}>
        {(row) => (
          <li data-slot="generative-ui-row" data-tone={row.tone ?? "neutral"}>
            <Show when={row.icon} fallback={<span data-slot="generative-ui-row-bullet" aria-hidden="true" />}>
              {(icon) => (
                <span data-slot="generative-ui-row-icon" aria-hidden="true">
                  <Icon name={iconFor(icon())} size="small" />
                </span>
              )}
            </Show>
            <bdi dir="auto" data-slot="generative-ui-row-label">
              {row.label}
            </bdi>
            <Show when={row.detail}>
              {(detail) => (
                <bdi dir="auto" data-slot="generative-ui-row-detail">
                  {detail()}
                </bdi>
              )}
            </Show>
            <Show when={row.tone && row.tone !== "neutral"}>
              <span data-slot="generative-ui-row-pip" data-tone={row.tone} aria-hidden="true" />
            </Show>
          </li>
        )}
      </For>
    </ul>
  )
}

function Chat(props: { messages: readonly GenerativeUiChatMessage[] }) {
  return (
    <div data-slot="generative-ui-chat">
      <For each={props.messages}>
        {(message) => (
          <div data-slot="generative-ui-chat-message" data-role={message.role}>
            <bdi dir="auto">{message.text}</bdi>
          </div>
        )}
      </For>
    </div>
  )
}

export function iconFor(name: string): IconName {
  return icons[name] ?? "status"
}

export type { GenerativeUiTone }
