import { CRASH_REPORTS_ENABLED_KEY } from "./store-keys"

type SettingStore = {
  get(key: string): unknown
  set(key: string, value: unknown): void
}

// Crash reporting is opt-in: only a stored `true` enables it, matching the
// `crashReportsEnabled` check that the reporter and sidecar env already use.
export function createCrashReportsSetting(store: SettingStore) {
  return {
    get: () => store.get(CRASH_REPORTS_ENABLED_KEY) === true,
    set: (enabled: boolean) => store.set(CRASH_REPORTS_ENABLED_KEY, enabled),
  }
}
