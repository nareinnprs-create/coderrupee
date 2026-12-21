import { KEEP_RUNNING_IN_BACKGROUND_KEY } from "./store-keys"

type SettingStore = {
  get(key: string): unknown
  set(key: string, value: unknown): void
}

// Default off: closing the last window keeps quitting unless the user opts in.
export function createKeepRunningInBackgroundSetting(store: SettingStore) {
  return {
    get: () => store.get(KEEP_RUNNING_IN_BACKGROUND_KEY) === true,
    set: (enabled: boolean) => store.set(KEEP_RUNNING_IN_BACKGROUND_KEY, enabled),
  }
}
