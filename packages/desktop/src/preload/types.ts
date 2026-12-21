import type { DesktopMenuAction } from "@coderrupee/app/desktop-menu"
import type {
  DesktopNotificationRequest,
  DesktopNotificationResult,
} from "@coderrupee/app/notification-decision"
import type { WslServersPlatform } from "@coderrupee/app/wsl/types"
import type { UpdaterState } from "@coderrupee/app/updater"
import type {
  HexDictationResult,
  HexDictationStartResult,
  HexDictationTextResult,
  HexStreamEvent,
} from "@coderrupee/app/hex-dictation"
import type { DesktopNativeBundle } from "@coderrupee/app/i18n/desktop-native"
export type {
  WslDistroProbe,
  WslInstalledDistro,
  WslJob,
  WslOnlineDistro,
  WslCoderrupeeCheck,
  WslRuntimeCheck,
  WslServerConfig,
  WslServerItem,
  WslServerRuntime,
  WslServersEvent,
  WslServersState,
} from "@coderrupee/app/wsl/types"

export type ServerReadyData = {
  url: string
  username: string | null
  password: string | null
}

export type SidecarSupervisorState = "stopped" | "starting" | "running" | "crashed" | "restarting" | "failed"

export type WslServersAPI = WslServersPlatform
export type UpdaterAPI = {
  subscribe: (cb: (state: UpdaterState) => void) => Promise<() => void>
  check: () => Promise<UpdaterState>
  install: () => Promise<void>
}

export type LinuxDisplayBackend = "wayland" | "auto"
export type TitlebarTheme = {
  mode: "light" | "dark"
  scheme?: "system" | "light" | "dark"
}
export type FatalRendererError = {
  error: string
  url: string
  version?: string
  platform: string
  os?: string
}

export type ElectronAPI = {
  killSidecar: () => Promise<void>
  awaitInitialization: () => Promise<ServerReadyData>
  wslServers: WslServersAPI
  updater: UpdaterAPI
  consumeInitialDeepLinks: () => Promise<string[]>
  consumeInitialMenuCommands: () => Promise<string[]>
  hexDictation: {
    start: () => Promise<HexDictationStartResult>
    audio: (sessionID: string, bytes: ArrayBuffer) => Promise<HexDictationResult>
    finish: (sessionID: string) => Promise<HexDictationTextResult>
    cancel: (sessionID: string) => Promise<void>
    onEvent: (cb: (payload: { sessionID: string; event: HexStreamEvent }) => void) => () => void
  }
  getDefaultServerUrl: () => Promise<string | null>
  setDefaultServerUrl: (url: string | null) => Promise<void>
  isFirstLaunchOnboardingPending: () => Promise<boolean>
  finishFirstLaunchOnboarding: (createDefaultProject: boolean) => Promise<string | null>
  isOldLayoutEligible: () => Promise<boolean>
  getDisplayBackend: () => Promise<LinuxDisplayBackend | null>
  setDisplayBackend: (backend: LinuxDisplayBackend | null) => Promise<void>
  checkAppExists: (appName: string) => Promise<boolean>
  resolveAppPath: (appName: string) => Promise<string | null>
  storeGet: (name: string, key: string) => Promise<string | null>
  storeSet: (name: string, key: string, value: string) => Promise<void>
  storeDelete: (name: string, key: string) => Promise<void>
  storeClear: (name: string) => Promise<void>
  storeKeys: (name: string) => Promise<string[]>
  storeLength: (name: string) => Promise<number>
  draftGet: (key: string) => Promise<string | null>
  draftSet: (key: string, value: string) => Promise<void>
  draftDelete: (key: string) => Promise<void>
  draftBlobPut: (data: ArrayBuffer) => Promise<string>
  draftBlobGet: (id: string) => Promise<ArrayBuffer | null>

  getWindowID: () => Promise<string>
  onMenuCommand: (cb: (id: string) => void) => () => void
  onDeepLink: (cb: (urls: string[]) => void) => () => void

  openDirectoryPicker: (opts?: {
    multiple?: boolean
    title?: string
    defaultPath?: string
  }) => Promise<string | string[] | null>
  openFilePicker: (opts?: {
    multiple?: boolean
    title?: string
    defaultPath?: string
    extensions?: string[]
  }) => Promise<{ token: string; files: { path: string; name: string; size: number }[] } | null>
  readPickedFile: (token: string, path: string) => Promise<ArrayBuffer>
  releasePickedFiles: (token: string) => Promise<void>
  getPathForFile: (file: File) => string
  saveFilePicker: (opts?: { title?: string; defaultPath?: string }) => Promise<string | null>
  openExternal: (url: string) => void
  openLocalFile: (url: string) => void
  openPath: (path: string, app?: string) => Promise<void>
  revealPath: (path: string) => Promise<boolean>
  readClipboardImage: () => Promise<{ buffer: ArrayBuffer; width: number; height: number } | null>
  getWindowFocused: () => Promise<boolean>
  getWindowFullscreen: () => Promise<boolean>
  onWindowFullscreenChanged: (cb: (fullscreen: boolean) => void) => () => void
  setWindowFocus: () => Promise<void>
  showWindow: () => Promise<void>
  relaunch: () => void
  getZoomFactor: () => Promise<number>
  setZoomFactor: (factor: number) => Promise<void>
  getPinchZoomEnabled: () => Promise<boolean>
  setPinchZoomEnabled: (enabled: boolean) => Promise<void>
  onPinchZoomEnabledChanged: (cb: (enabled: boolean) => void) => () => void
  getCloseToTrayEnabled: () => Promise<boolean>
  setCloseToTrayEnabled: (enabled: boolean) => Promise<void>
  onCloseToTrayEnabledChanged: (cb: (enabled: boolean) => void) => () => void
  getKeepRunningInBackground: () => Promise<boolean>
  setKeepRunningInBackground: (enabled: boolean) => Promise<void>
  onKeepRunningInBackgroundChanged: (cb: (enabled: boolean) => void) => () => void
  getAutoStartEnabled: () => Promise<boolean>
  setAutoStartEnabled: (enabled: boolean) => Promise<void>
  getUpdaterAutoCheck: () => Promise<boolean>
  setUpdaterAutoCheck: (enabled: boolean) => Promise<void>
  getUpdaterInstallOnQuit: () => Promise<boolean>
  setUpdaterInstallOnQuit: (enabled: boolean) => Promise<void>
  setBadgeCount: (count: number) => Promise<void>
  requestAttention: () => Promise<void>
  startFileDrag: (path: string) => Promise<boolean>
  setRecentProjects: (projects: { name: string; path: string }[]) => Promise<void>
  installCliShim: () => Promise<{ ok: true; path: string } | { ok: false; error: string }>
  getCliShimPath: () => Promise<string>
  getSpellcheckEnabled: () => Promise<boolean>
  setSpellcheckEnabled: (enabled: boolean) => Promise<void>
  getCrashReportsEnabled: () => Promise<boolean>
  setCrashReportsEnabled: (enabled: boolean) => Promise<void>
  onZoomFactorChanged: (cb: (factor: number) => void) => () => void
  setTitlebar: (theme: TitlebarTheme) => Promise<void>
  runDesktopMenuAction: (action: DesktopMenuAction) => Promise<void>
  setBackgroundColor: (color: string) => Promise<void>
  exportDebugLogs: () => Promise<string>
  setForceFocus: (enabled: boolean) => Promise<void>
  notify: (request: DesktopNotificationRequest) => Promise<DesktopNotificationResult>
  recordFatalRendererError: (error: FatalRendererError) => Promise<void>
  setNativeTranslations: (bundle: DesktopNativeBundle) => Promise<void>
}
