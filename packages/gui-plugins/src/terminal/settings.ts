import { createSignal, onCleanup, type Accessor } from "solid-js"

export type TerminalPlacement = "side" | "bottom"

export type ShellMarking = "bash" | "cmd" | "powershell"

export type TerminalSettings = {
  readonly placement: TerminalPlacement
  readonly shellMarking: ShellMarking
  readonly optionAsMeta: boolean
  readonly leaderKey: string
}

export const defaultTerminalSettings: TerminalSettings = Object.freeze({
  placement: "side",
  shellMarking: "bash",
  optionAsMeta: false,
  leaderKey: "ctrl+b",
})

const SETTINGS_STORAGE = "settings.v3"
const DESKTOP_STORAGE = "default.dat"

function objectRecord(value: unknown): Readonly<Record<string, unknown>> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined

  return Object.fromEntries(Object.entries(value))
}

/** Decodes the terminal fields of the app's settings document, falling back per field. */
export function normalizeTerminalSettings(value: unknown): TerminalSettings {
  const general = objectRecord(objectRecord(value)?.general)

  if (!general) return defaultTerminalSettings
  const placement: TerminalPlacement = general.terminalPlacement === "bottom" ? "bottom" : "side"
  const shellMarking: ShellMarking =
    general.shellMarking === "cmd" || general.shellMarking === "powershell" ? general.shellMarking : "bash"
  const leader = typeof general.terminalLeaderKey === "string" ? general.terminalLeaderKey.trim() : ""

  return {
    placement,
    shellMarking,
    optionAsMeta: general.optionAsMeta === true,
    leaderKey: leader || defaultTerminalSettings.leaderKey,
  }
}

export function settingsFromJson(raw: string | null | undefined): TerminalSettings {
  if (!raw) return defaultTerminalSettings

  try {
    return normalizeTerminalSettings(JSON.parse(raw))
  } catch {
    return defaultTerminalSettings
  }
}

export type TerminalSettingsReader = () => Promise<string | null> | string | null

function desktopSettingsReader(): (() => Promise<string | null>) | undefined {
  if (typeof window !== "object") return undefined
  const api: unknown = Reflect.get(window, "api")
  const record = objectRecord(api)
  const get = record?.storeGet

  if (typeof get !== "function") return undefined

  return async () => {
    const raw: unknown = await Reflect.apply(get, api, [DESKTOP_STORAGE, SETTINGS_STORAGE])

    return typeof raw === "string" ? raw : null
  }
}

function browserSettingsReader(): string | null {
  try {
    return typeof localStorage === "object" ? localStorage.getItem(SETTINGS_STORAGE) : null
  } catch {
    return null
  }
}

/** Reads the app's persisted terminal settings: the desktop store when available, else localStorage. */
export async function readTerminalSettings(read?: TerminalSettingsReader): Promise<TerminalSettings> {
  if (read) return settingsFromJson(await read())
  const desktop = desktopSettingsReader()

  if (desktop) {
    try {
      const raw = await desktop()

      if (raw !== null) return settingsFromJson(raw)
    } catch {
      // Fall through to localStorage on a desktop bridge that is not ready yet.
    }
  }

  return settingsFromJson(browserSettingsReader())
}

/** Reactive terminal settings for one plugin instance; refreshes on focus and storage changes. */
export function createTerminalSettings(): {
  readonly value: Accessor<TerminalSettings>
  readonly refresh: () => void
} {
  const [value, setValue] = createSignal(settingsFromJson(browserSettingsReader()))
  let disposed = false

  const refresh = () => {
    void Promise.try(() => readTerminalSettings()).then(
      (next) => {
        if (!disposed) setValue(next)
      },
      () => undefined,
    )
  }

  if (typeof window === "object") {
    window.addEventListener("focus", refresh)
    window.addEventListener("storage", refresh)
    if (typeof document === "object") document.addEventListener("visibilitychange", refresh)
    onCleanup(() => {
      disposed = true
      window.removeEventListener("focus", refresh)
      window.removeEventListener("storage", refresh)
      if (typeof document === "object") document.removeEventListener("visibilitychange", refresh)
    })
    refresh()
  }

  return { value, refresh }
}

/** The pane a new terminal tab should open in. */
export function terminalPane(placement: TerminalPlacement) {
  return placement === "bottom" ? "bottom" : "side"
}

/** The syntax language shell commands are marked with in the composer and terminal. */
export function shellMarkingLanguage(marking: ShellMarking) {
  return marking
}

/** Environment passed to a new terminal so its shell startup can advertise the chosen marking syntax. */
export function shellStartupEnv(marking: ShellMarking): Record<string, string> {
  return {
    CODER_RUPEE_SHELL_MARKING: marking,
    CODER_RUPEE_SHELL_INTEGRATION: marking,
  }
}
