import type {
  MarkdownCodeBlockRenderer,
  TuiPluginApi,
  TuiPluginInstallOptions,
  TuiPluginInstallResult,
  TuiPluginStatus,
} from "@coderrupee/plugin/tui/legacy"
import type { TuiConfig } from "../config"
import { createMarkdownCodeBlockRenderer, infoStringToFiletype, type MarkdownOptions } from "@opentui/core"
import { createContext, createSignal, useContext, type JSX, type ParentProps } from "solid-js"
import { createPluginRoutes } from "./api"
import { createSlots, type HostSlots } from "./slots"

export function createPluginRuntime() {
  const [commands, setCommands] = createSignal<PluginRuntimeCommands>(emptyCommands)
  const [status, setStatus] = createSignal<ReadonlyArray<TuiPluginStatus>>([])
  const slots = createSlots()
  const markdownRenderers = new Map<string, MarkdownCodeBlockRenderer>()
  const [markdownRevision, setMarkdownRevision] = createSignal(0)

  return {
    Slot: slots.Slot,
    routes: createPluginRoutes(),
    commands,
    status,
    markdown: {
      registerCodeBlockRenderer(language: string, render: MarkdownCodeBlockRenderer): () => void {
        const name = infoStringToFiletype(language)
        if (!name) throw new Error("Markdown code-block language is required")
        if (markdownRenderers.has(name)) throw new Error(`Markdown code-block renderer already registered: ${name}`)
        markdownRenderers.set(name, render)
        setMarkdownRevision((value) => value + 1)
        return () => {
          if (markdownRenderers.get(name) !== render) return
          markdownRenderers.delete(name)
          setMarkdownRevision((value) => value + 1)
        }
      },
    },
    markdownRenderer(): MarkdownOptions["renderNode"] | undefined {
      markdownRevision()
      if (markdownRenderers.size === 0) return undefined
      return createMarkdownCodeBlockRenderer(markdownRenderers)
    },
    update(input: { commands?: PluginRuntimeCommands; status?: ReadonlyArray<TuiPluginStatus> }) {
      if (input.commands) setCommands(input.commands)
      if (input.status) setStatus(input.status)
    },
    clear() {
      setCommands(emptyCommands)
      setStatus([])
      slots.clear()
      markdownRenderers.clear()
      setMarkdownRevision((value) => value + 1)
    },
    setupSlots(api: TuiPluginApi): HostSlots {
      return slots.setup(api)
    },
  }
}

export type PluginRuntimeCommands = {
  activate: (id: string) => Promise<boolean>
  deactivate: (id: string) => Promise<boolean>
  add: (spec: string) => Promise<boolean>
  install: (spec: string, options?: TuiPluginInstallOptions) => Promise<TuiPluginInstallResult>
}

const emptyCommands: PluginRuntimeCommands = {
  async activate() {
    return false
  },
  async deactivate() {
    return false
  },
  async add() {
    return false
  },
  async install() {
    return { ok: false, message: "Plugin runtime is not available." }
  },
}

export type PluginRuntime = ReturnType<typeof createPluginRuntime>

export type TuiPluginHost = {
  start(input: {
    api: TuiPluginApi
    config: TuiConfig.Resolved
    runtime: PluginRuntime
    dispose?: () => void
  }): Promise<void>
  dispose(): Promise<void>
}

const Context = createContext<PluginRuntime>()

export function PluginRuntimeProvider(props: ParentProps<{ value: PluginRuntime }>): JSX.Element {
  return <Context.Provider value={props.value}>{props.children}</Context.Provider>
}

export function usePluginRuntime() {
  const runtime = useContext(Context)
  if (!runtime) throw new Error("usePluginRuntime must be used within PluginRuntimeProvider")
  return runtime
}
