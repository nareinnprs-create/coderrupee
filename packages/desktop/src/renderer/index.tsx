// @refresh reload

import {
  ACCEPTED_FILE_EXTENSIONS,
  AppBaseProviders,
  AppInterface,
  loadLocaleDict,
  normalizeLocale,
  type Locale,
  type Platform,
  PlatformProvider,
  createDraftStore,
  ServerConnection,
  useCommand,
  useLanguage,
} from "@coderrupee/app"
import * as Sentry from "@sentry/solid"
import type { AsyncStorage } from "@solid-primitives/storage"
import { createMemoryHistory, MemoryRouter, type BaseRouterProps } from "@solidjs/router"
import { createEffect, createMemo, createResource, createSignal, onCleanup, Show } from "solid-js"
import { render } from "solid-js/web"
import pkg from "../../package.json"
import { t } from "./i18n"
import { initializationData } from "./initialization"
import { DesktopFirstLaunchOnboarding } from "./onboarding"
import { resetZoom, setPinchZoomEnabled, webviewZoom, zoomIn, zoomOut } from "./webview-zoom"
import { windowFullscreen } from "./window-fullscreen"
import "./styles.css"
import appIcon from "./assets/app-icon.png"
import { useTheme } from "@coderrupee/ui/theme/context"

const root = document.getElementById("root")
if (import.meta.env.DEV && !(root instanceof HTMLElement)) {
  throw new Error(t("desktop.error.dev.rootNotFound"))
}

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
    release: import.meta.env.VITE_SENTRY_RELEASE ?? `desktop@${pkg.version}`,
    initialScope: {
      tags: {
        platform: "desktop",
      },
    },
    integrations: (integrations) => {
      return integrations.filter(
        (i) =>
          i.name !== "Breadcrumbs" &&
          !(
            import.meta.env.VITE_CODERRUPEE_CHANNEL === "prod" &&
            (i.name === "GlobalHandlers" || i.name === "BrowserApiErrors")
          ),
      )
    },
  })
}

const deepLinkEvent = "coderrupee:deep-link"

type DesktopWindowState = {
  id?: string
}

const emitDeepLinks = (urls: string[]) => {
  if (urls.length === 0) return
  window.__CODERRUPEE__ ??= {}
  const pending = window.__CODERRUPEE__.deepLinks ?? []
  window.__CODERRUPEE__.deepLinks = [...pending, ...urls]
  window.dispatchEvent(new CustomEvent(deepLinkEvent, { detail: { urls } }))
}

const listenForDeepLinks = () => {
  void window.api.consumeInitialDeepLinks().then((urls) => emitDeepLinks(urls))
  return window.api.onDeepLink((urls) => emitDeepLinks(urls))
}

function windowLastActiveUrlKey(windowID: string) {
  return `coderrupee.desktop.window.${windowID}.last-active-url`
}

function getLastActiveUrl(windowID: string) {
  if (typeof localStorage !== "object") return "/"
  try {
    const value = localStorage.getItem(windowLastActiveUrlKey(windowID))
    if (value?.startsWith("/") && !value.startsWith("//")) return value
  } catch {}
  return "/"
}

function setLastActiveUrl(windowID: string, value: string) {
  if (typeof localStorage !== "object") return
  try {
    localStorage.setItem(windowLastActiveUrlKey(windowID), value)
  } catch {}
}

function DesktopMemoryRouter(props: BaseRouterProps & { windowID: string }) {
  const history = createMemoryHistory()
  const initialUrl = getLastActiveUrl(props.windowID)
  if (initialUrl !== "/") history.set({ value: initialUrl, replace: true, scroll: false })
  onCleanup(history.listen((value) => setLastActiveUrl(props.windowID, value)))
  return <MemoryRouter {...props} history={history} />
}

const createPlatform = (windowState: DesktopWindowState): Platform => {
  const attachmentPaths = new WeakMap<File, string>()
  const os = (() => {
    const ua = navigator.userAgent
    if (ua.includes("Mac")) return "macos"
    if (ua.includes("Windows")) return "windows"
    if (ua.includes("Linux")) return "linux"
    return undefined
  })()

  const runDesktopMenuAction: Platform["runDesktopMenuAction"] = (action) => {
    switch (action) {
      case "view.resetZoom":
        resetZoom()
        return
      case "view.zoomIn":
        zoomIn()
        return
      case "view.zoomOut":
        zoomOut()
        return
    }

    return window.api.runDesktopMenuAction(action as Parameters<typeof window.api.runDesktopMenuAction>[0])
  }

  const storage = (() => {
    const cache = new Map<string, AsyncStorage>()

    const createStorage = (name: string) => {
      const api: AsyncStorage = {
        getItem: (key: string) => window.api.storeGet(name, key),
        setItem: (key: string, value: string) => window.api.storeSet(name, key, value),
        removeItem: (key: string) => window.api.storeDelete(name, key),
        clear: () => window.api.storeClear(name),
        key: async (index: number) => (await window.api.storeKeys(name))[index],
        getLength: () => window.api.storeLength(name),
        get length() {
          return api.getLength()
        },
      }
      return api
    }

    return (name = "default.dat") => {
      const cached = cache.get(name)
      if (cached) return cached
      const api = createStorage(name)
      cache.set(name, api)
      return api
    }
  })()

  return {
    platform: "desktop",
    os,
    version: pkg.version,
    windowID: windowState.id ?? "browser",

    async openDirectoryPickerDialog(opts) {
      return window.api.openDirectoryPicker({
        multiple: opts?.multiple ?? false,
        title: opts?.title,
      })
    },

    async openAttachmentPickerDialog(opts, onFile) {
      const result = await window.api.openFilePicker({
        multiple: opts?.multiple ?? false,
        title: opts?.title,
        defaultPath: opts?.defaultPath,
        extensions: opts?.extensions ?? ACCEPTED_FILE_EXTENSIONS,
      })
      if (!result) return
      try {
        for (const file of result.files) {
          const selected = new File([await window.api.readPickedFile(result.token, file.path)], file.name)
          attachmentPaths.set(selected, file.path)
          await onFile(selected)
        }
      } finally {
        await window.api.releasePickedFiles(result.token)
      }
    },

    getPathForFile(file) {
      return attachmentPaths.get(file) ?? window.api.getPathForFile(file)
    },

    openExternal(url: string) {
      window.api.openExternal(url)
    },
    openLocalFile(url: string) {
      window.api.openLocalFile(url)
    },
    async openPath(path: string, app?: string) {
      if (os === "windows") {
        const resolvedApp = app ? await window.api.resolveAppPath(app).catch(() => null) : null
        return window.api.openPath(path, resolvedApp ?? undefined)
      }
      return window.api.openPath(path, app)
    },
    async revealPath(path: string) {
      return window.api.revealPath(path)
    },

    storage,
    draftStore: createDraftStore({
      get: window.api.draftGet,
      set: (key, value) => window.api.draftSet(key, value).then(() => []),
      remove: window.api.draftDelete,
      putBlob: (blob) => blob.arrayBuffer().then(window.api.draftBlobPut),
      getBlob: (id) => window.api.draftBlobGet(id).then((data) => data && new Blob([data])),
    }),

    exportDebugLogs: () => window.api.exportDebugLogs(),

    setForceFocus: (enabled) => window.api.setForceFocus(enabled),

    recordFatalRendererError: (error) => window.api.recordFatalRendererError(error),

    restart: async () => {
      await window.api.killSidecar().catch(() => undefined)
      window.api.relaunch()
    },

    notify: async (title, description, onClick, options) => {
      if (options?.directory && options?.sessionID) {
        const request = {
          title,
          body: description,
          silent: options.silent,
          detail: options.detail,
          tag: options.tag,
          directory: options.directory,
          sessionID: options.sessionID,
        }
        await window.api.notify(request)
        return
      }
      const notification = new Notification(title, {
        body: description ?? "",
        icon: "https://coderrupee.opraiz.com/favicon-96x96-v3.png",
        silent: options?.silent,
      })
      notification.onclick = () => {
        void window.api.showWindow()
        void window.api.setWindowFocus()
        onClick?.()
        notification.close()
      }
    },

    fetch: (input, init) => {
      if (input instanceof Request) return fetch(input)
      return fetch(input, init)
    },

    webviewZoom,

    windowFullscreen,

    getPinchZoomEnabled: () => window.api.getPinchZoomEnabled(),

    setPinchZoomEnabled,

    getCrashReportsEnabled: () => window.api.getCrashReportsEnabled(),

    setCrashReportsEnabled: (enabled: boolean) => window.api.setCrashReportsEnabled(enabled),

    getCloseToTrayEnabled: () => window.api.getCloseToTrayEnabled(),
    setCloseToTrayEnabled: (enabled: boolean) => window.api.setCloseToTrayEnabled(enabled),
    onCloseToTrayEnabledChanged: (callback) => window.api.onCloseToTrayEnabledChanged(callback),
    getKeepRunningInBackground: () => window.api.getKeepRunningInBackground(),
    setKeepRunningInBackground: (enabled: boolean) => window.api.setKeepRunningInBackground(enabled),
    onKeepRunningInBackgroundChanged: (callback) => window.api.onKeepRunningInBackgroundChanged(callback),
    getAutoStartEnabled: () => window.api.getAutoStartEnabled(),
    setAutoStartEnabled: (enabled: boolean) => window.api.setAutoStartEnabled(enabled),
    getUpdaterAutoCheck: () => window.api.getUpdaterAutoCheck(),
    setUpdaterAutoCheck: (enabled: boolean) => window.api.setUpdaterAutoCheck(enabled),
    getUpdaterInstallOnQuit: () => window.api.getUpdaterInstallOnQuit(),
    setUpdaterInstallOnQuit: (enabled: boolean) => window.api.setUpdaterInstallOnQuit(enabled),
    getSpellcheckEnabled: () => window.api.getSpellcheckEnabled(),
    setSpellcheckEnabled: (enabled: boolean) => window.api.setSpellcheckEnabled(enabled),
    requestAttention: () => window.api.requestAttention(),
    setBadgeCount: (count: number) => window.api.setBadgeCount(count),
    setRecentProjects: (projects) => window.api.setRecentProjects(projects),
    startFileDrag: (path: string) => window.api.startFileDrag(path),
    installCliShim: () => window.api.installCliShim(),
    getCliShimPath: () => window.api.getCliShimPath(),
    hexDictation: {
      start: () => window.api.hexDictation.start(),
      audio: (sessionID, bytes) =>
        window.api.hexDictation.audio(
          sessionID,
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
        ),
      finish: (sessionID) => window.api.hexDictation.finish(sessionID),
      cancel: (sessionID) => window.api.hexDictation.cancel(sessionID),
      onEvent: (listener) =>
        window.api.hexDictation.onEvent((payload) => listener(payload.sessionID, payload.event)),
    },

    runDesktopMenuAction,

    checkAppExists: async (appName: string) => {
      return window.api.checkAppExists(appName)
    },

    async readClipboardImage() {
      const image = await window.api.readClipboardImage().catch(() => null)
      if (!image) return null
      const blob = new Blob([image.buffer], { type: "image/png" })
      return new File([blob], `pasted-image-${Date.now()}.png`, {
        type: "image/png",
      })
    },
  }
}

let menuTrigger = null as null | ((id: string) => void)
const pendingMenuCommands: string[] = []
const dispatchMenuCommand = (id: string) => {
  if (menuTrigger) {
    menuTrigger(id)

    return
  }
  pendingMenuCommands.push(id)
}
window.api.onMenuCommand(dispatchMenuCommand)
void window.api.consumeInitialMenuCommands().then((ids) => ids.forEach(dispatchMenuCommand))
listenForDeepLinks()

function LoadingSplash() {
  return (
    <div
      data-testid="loading-splash"
      class="h-dvh w-screen flex flex-col items-center justify-center bg-background-base"
    >
      <img src={appIcon} alt="" class="w-16 h-16 opacity-70 animate-pulse" draggable={false} />
    </div>
  )
}

function DesktopRoot(props: { windowState: DesktopWindowState }) {
  const platform = createPlatform(props.windowState)
  const loadLocale = async () => {
    const current = await platform.storage?.("coderrupee.global.dat").getItem("language")
    const legacy = current ? undefined : await platform.storage?.().getItem("language.v1")
    const raw = current ?? legacy
    if (!raw) return
    const locale = raw.match(/"locale"\s*:\s*"([^"]+)"/)?.[1]
    if (!locale) return
    const next = normalizeLocale(locale)
    if (next !== "en") await loadLocaleDict(next)
    return next satisfies Locale
  }

  // Fetch sidecar credentials (available immediately, before health check)
  const [sidecar] = createResource(() => window.api.awaitInitialization())

  const [locale] = createResource(loadLocale)
  const router = (props: BaseRouterProps) => (
    <DesktopMemoryRouter {...props} windowID={platform.windowID ?? "browser"} />
  )

  function Inner() {
    const cmd = useCommand()
    menuTrigger = (id) => cmd.trigger(id)
    for (const pending of pendingMenuCommands.splice(0)) cmd.trigger(pending)

    const theme = useTheme()

    createEffect(() => {
      theme.themeId()
      theme.mode()
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--background-base").trim()
      if (bg) {
        void window.api.setBackgroundColor(bg)
      }
    })

    return null
  }

  function App() {
    const language = useLanguage()
    const ready = createMemo(() => !sidecar.loading && !locale.loading)
    const servers = createMemo(() => {
      const data = initializationData(sidecar)
      const list: ServerConnection.Any[] = []
      if (data) {
        list.push({
          displayName: language.t("desktop.server.local"),
          type: "sidecar",
          variant: "base",
          http: {
            url: data.url,
            password: data.password ?? undefined,
          },
        })
      }
      return list
    })
    const effectiveDefaultServer = createMemo(() => ServerConnection.Key.make("sidecar"))
    return (
      <Show when={ready()} fallback={<LoadingSplash />}>
        <Show when={effectiveDefaultServer()} keyed>
          {(key) => (
            <AppInterface canonicalLocalServer={key} servers={servers()} router={router}>
              <Inner />
              <DesktopFirstLaunchOnboarding
                initialUrl={getLastActiveUrl(platform.windowID ?? "browser")}
                onLoaded={() => undefined}
              />
            </AppInterface>
          )}
        </Show>
      </Show>
    )
  }

  return (
    <PlatformProvider value={platform}>
      {/* shortcut: native menu translations stay off until the fork and upstream desktop-native key sets are
          unified (110 vs 75 keys); the main process rejects either bundle today. */}
      <AppBaseProviders locale={locale.latest}>
        <Show when={true}>{(_) => <App />}</Show>
      </AppBaseProviders>
    </PlatformProvider>
  )
}

render(() => {
  const [windowState] = createResource(async () => {
    const api = window.api as typeof window.api & {
      getWindowID?: () => Promise<string>
    }
    return { id: await api.getWindowID?.() }
  })

  return (
    <Show when={windowState.latest} fallback={<LoadingSplash />} keyed>
      {(state) => <DesktopRoot windowState={state} />}
    </Show>
  )
}, root!)
