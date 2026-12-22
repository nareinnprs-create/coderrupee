import type { ClipboardService } from "../context/clipboard"

type Toast = {
  show: (input: { message: string; variant: "info" | "success" | "warning" | "error" }) => void
  error: (err: unknown) => void
}

type FocusableSelectionTarget = {
  hasSelection: () => boolean
  getClipboardText?: (text: string) => string
}

type Renderer = {
  getSelection: () => { getSelectedText: () => string; selectedRenderables: FocusableSelectionTarget[] } | null
  clearSelection: () => void
  currentFocusedRenderable?: FocusableSelectionTarget | null
  copyToClipboardOSC52?: (text: string, target?: number) => boolean
}

export type CopyMode = "manual" | "select" | "primary" | "both"

// Matches ClipboardTarget.Primary from @opentui/core without loading the native renderer.
const PRIMARY_SELECTION = 1

type SelectionKeyEvent = {
  ctrl?: boolean
  name: string
  preventDefault: () => void
  stopPropagation: () => void
}

function selectedText(renderer: Renderer) {
  const selection = renderer.getSelection()
  if (!selection) return undefined

  const text = selection.getSelectedText()
  if (!text) return undefined

  const focus = renderer.currentFocusedRenderable
  const value =
    focus?.getClipboardText && selection.selectedRenderables.includes(focus) ? focus.getClipboardText(text) : text

  return value
}

export function copy(renderer: Renderer, toast: Toast, clipboard: ClipboardService): boolean {
  const text = selectedText(renderer)
  if (text === undefined) return false

  clipboard
    ?.write?.(text)
    .then(() => toast.show({ message: "Copied to clipboard", variant: "info" }))
    .catch(toast.error)

  renderer.clearSelection()
  return true
}

/** Copies a finished selection according to `terminal.copy`; manual mode leaves copying to explicit commands. */
export function copySelection(
  renderer: Renderer,
  toast: Toast,
  clipboard: ClipboardService,
  mode: CopyMode,
): boolean {
  if (mode === "manual") return false
  const text = selectedText(renderer)
  if (text === undefined) return false

  if (mode === "select" || mode === "both") {
    clipboard
      ?.write?.(text)
      .then(() => toast.show({ message: "Copied to clipboard", variant: "info" }))
      .catch(toast.error)
  }

  if (mode === "primary" || mode === "both") renderer.copyToClipboardOSC52?.(text, PRIMARY_SELECTION)

  renderer.clearSelection()
  return true
}

export function handleSelectionKey(
  renderer: Renderer,
  toast: Toast,
  event: SelectionKeyEvent,
  clipboard: ClipboardService,
) {
  const selection = renderer.getSelection()
  if (!selection) return

  if (event.ctrl && event.name === "c") {
    if (!copy(renderer, toast, clipboard)) {
      renderer.clearSelection()
      return
    }

    event.preventDefault()
    event.stopPropagation()
    return
  }

  if (event.name === "escape") {
    renderer.clearSelection()
    event.preventDefault()
    event.stopPropagation()
    return
  }

  const focus = renderer.currentFocusedRenderable
  if (focus?.hasSelection() && selection.selectedRenderables.includes(focus)) return

  renderer.clearSelection()
}

export * as Selection from "./selection"
