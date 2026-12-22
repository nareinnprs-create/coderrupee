import { RECENT_PROJECTS_KEY } from "./store-keys"

export type RecentProject = { name: string; path: string }
export const MAX_RECENT_PROJECTS = 10

export function parseRecentProjects(value: unknown): RecentProject[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const projects: RecentProject[] = []
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue
    const name = (item as Record<string, unknown>).name
    const path = (item as Record<string, unknown>).path
    if (typeof name !== "string" || typeof path !== "string") continue
    const trimmedName = name.trim()
    const trimmedPath = path.trim()
    if (!trimmedName || !trimmedPath || seen.has(trimmedPath)) continue
    seen.add(trimmedPath)
    projects.push({ name: trimmedName.slice(0, 200), path: trimmedPath.slice(0, 1024) })
    if (projects.length >= MAX_RECENT_PROJECTS) break
  }
  return projects
}

export function buildJumpList(input: {
  newSessionLabel: string
  openProjectLabel?: string
  newWindowLabel?: string
  settingsLabel?: string
  quitLabel?: string
  recentProjectsLabel: string
  recentProjects: RecentProject[]
  execPath: string
}) {
  const tasks = [
    { type: "task" as const, title: input.newSessionLabel, program: input.execPath, args: "--new-session" },
    ...(input.openProjectLabel
      ? [{ type: "task" as const, title: input.openProjectLabel, program: input.execPath, args: "--open-project" }]
      : []),
    ...(input.newWindowLabel
      ? [{ type: "task" as const, title: input.newWindowLabel, program: input.execPath, args: "--new-window" }]
      : []),
    ...(input.settingsLabel
      ? [{ type: "task" as const, title: input.settingsLabel, program: input.execPath, args: "--settings" }]
      : []),
    ...(input.quitLabel
      ? [{ type: "task" as const, title: input.quitLabel, program: input.execPath, args: "--quit" }]
      : []),
  ]
  const recent = parseRecentProjects(input.recentProjects).map((project) => ({
    type: "task" as const,
    title: project.name,
    program: input.execPath,
    args: /\s/.test(project.path) ? `"${project.path}"` : project.path,
  }))
  return [
    { type: "tasks" as const, items: tasks },
    ...(recent.length ? [{ type: "custom" as const, name: input.recentProjectsLabel, items: recent }] : []),
  ]
}

export async function applyJumpList(projects: RecentProject[]) {
  if (process.platform !== "win32") return
  const { app } = await import("electron")
  const { nativeT } = await import("./native-translations")
  app.setJumpList(
    buildJumpList({
      newSessionLabel: nativeT("desktop.menu.newSession"),
      openProjectLabel: nativeT("desktop.menu.openProject"),
      newWindowLabel: nativeT("desktop.menu.newWindow"),
      settingsLabel: nativeT("desktop.menu.settings"),
      quitLabel: nativeT("desktop.recovery.action.quit"),
      recentProjectsLabel: nativeT("desktop.menu.app"),
      recentProjects: projects,
      execPath: process.execPath,
    }),
  )
}

export async function updateRecentProjects(value: unknown) {
  const projects = parseRecentProjects(value)
  const { getStore } = await import("./store")
  getStore().set(RECENT_PROJECTS_KEY, projects)
  await applyJumpList(projects)
  return projects
}

export async function restoreJumpList() {
  if (process.platform !== "win32") return
  const { getStore } = await import("./store")
  await applyJumpList(parseRecentProjects(getStore().get(RECENT_PROJECTS_KEY)))
}
