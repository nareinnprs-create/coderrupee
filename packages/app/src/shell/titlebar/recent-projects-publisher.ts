import type { Platform } from "@/runtime/platform/platform"

export type RecentProjectEntry = { name: string; path: string }

const MAX_RECENT_PROJECTS = 10

/** Merges the project lists of every connected server into the jump list's recent projects. */
export function createRecentProjectsPublisher(platform: Pick<Platform, "setRecentProjects">) {
  const byServer = new Map<string, RecentProjectEntry[]>()
  let last = ""

  const push = () => {
    const seen = new Set<string>()
    const merged: RecentProjectEntry[] = []

    for (const entries of byServer.values()) {
      for (const entry of entries) {
        if (!entry.path || seen.has(entry.path)) continue
        seen.add(entry.path)
        merged.push(entry)
        if (merged.length >= MAX_RECENT_PROJECTS) break
      }
      if (merged.length >= MAX_RECENT_PROJECTS) break
    }

    const serialized = JSON.stringify(merged)

    if (serialized === last) return
    last = serialized
    void Promise.resolve(platform.setRecentProjects?.(merged)).catch(() => undefined)
  }

  return {
    set(server: string, entries: RecentProjectEntry[]) {
      byServer.set(server, entries.slice(0, MAX_RECENT_PROJECTS))
      push()
    },
    clear(server: string) {
      if (!byServer.delete(server)) return
      push()
    },
  }
}
