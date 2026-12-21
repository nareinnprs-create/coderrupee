import { createStore } from "solid-js/store"

export function bulkSessionKey(server: string, sessionID: string) {
  return `${server}\u0000${sessionID}`
}

type BulkSelectionState = {
  active: boolean
  selected: Record<string, boolean>
}

const [state, setState] = createStore<BulkSelectionState>({ active: false, selected: {} })

/** Shared multi-select state for sidebar rows and open tabs. */
export const bulkSelection = {
  get active() {
    return state.active
  },
  get selected() {
    return state.selected
  },
  selectedKeys() {
    return Object.keys(state.selected).filter((key) => state.selected[key])
  },
  toggle(key: string) {
    setState("selected", key, !state.selected[key])
  },
  begin() {
    setState({ active: true, selected: {} })
  },
  end() {
    setState({ active: false, selected: {} })
  },
  clear() {
    setState("selected", {})
  },
}
