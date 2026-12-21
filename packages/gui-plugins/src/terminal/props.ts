import type { ServerRef } from "@coderrupee/plugin/gui"
import type { TerminalModel } from "./model"
import type { TerminalQuoteTarget } from "./quote"
import type { TerminalSettings } from "./settings"
import type { TerminalLeaderAction } from "./terminal-key-event"

export type TerminalProps = {
  ptyID: string
  server: ServerRef
  ghostty: TerminalModel["ghostty"]
  quote?: TerminalQuoteTarget
  autoFocus?: boolean
  onAutoFocus?: () => void
  onSubmit?: () => void
  /** The connection failed or closed; the pane shows why and stays until it unmounts. */
  onFailure?: () => void
  /** Current app terminal settings; defaults apply until they load. */
  settings?: () => TerminalSettings
  /** Re-reads the app settings when the terminal gains focus. */
  refreshSettings?: () => void
  /** Runs a terminal action from a leader chord. */
  onLeaderAction?: (action: TerminalLeaderAction) => void
  class?: string
}
