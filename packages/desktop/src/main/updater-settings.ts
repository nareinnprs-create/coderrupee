import { UPDATER_AUTO_CHECK_KEY, UPDATER_INSTALL_ON_QUIT_KEY } from "./store-keys"

type SettingStore = {
  get(key: string): unknown
  set(key: string, value: unknown): void
}

export type UpdaterSettings = {
  autoCheck: boolean
  installOnQuit: boolean
}

export function createUpdaterSettings(store: SettingStore) {
  const listeners = new Set<(settings: UpdaterSettings) => void>()
  const read = (): UpdaterSettings => ({
    autoCheck: store.get(UPDATER_AUTO_CHECK_KEY) !== false,
    installOnQuit: store.get(UPDATER_INSTALL_ON_QUIT_KEY) === true,
  })
  const emit = () => {
    const next = read()
    listeners.forEach((listener) => listener(next))
  }
  return {
    get: read,
    setAutoCheck(enabled: boolean) {
      store.set(UPDATER_AUTO_CHECK_KEY, enabled)
      emit()
    },
    setInstallOnQuit(enabled: boolean) {
      store.set(UPDATER_INSTALL_ON_QUIT_KEY, enabled)
      emit()
    },
    subscribe(listener: (settings: UpdaterSettings) => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
