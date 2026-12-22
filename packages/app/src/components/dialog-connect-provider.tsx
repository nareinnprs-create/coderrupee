import type { Component } from "solid-js"
import { createStore } from "solid-js/store"
import { DialogConnectProvider as ConnectDialog } from "@/providers/connect/dialog"

// Compatibility wrapper for dead legacy dialogs that still import this module.
export function useProviderConnectController(options: { onBack?: () => void } = {}) {
  const [store, setStore] = createStore({ selected: undefined as string | undefined })
  const reset = () => setStore("selected", undefined)

  return {
    selected: () => store.selected,
    select: (provider?: string) => setStore("selected", provider),
    reset,
    back: options.onBack ?? reset,
  }
}

export const DialogConnectProvider: Component<{
  directory?: string | (() => string | undefined)
  controller?: ReturnType<typeof useProviderConnectController>
}> = (props) => {
  const fallback = useProviderConnectController()
  const controller = props.controller ?? fallback
  const directory = () => (typeof props.directory === "function" ? props.directory() : props.directory)

  return <ConnectDialog directory={directory()} controller={controller} />
}
