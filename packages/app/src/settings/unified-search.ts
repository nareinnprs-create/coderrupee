import type { Project } from "@/runtime/server/types"

type ProjectEntry = {
  project?: { id?: string; worktree?: string }
  directory?: string
}

/** Whether a session row belongs to the selected project, matching its ID or a directory under the project root. */
export function sessionMatchesProject(entry: ProjectEntry, project: Project | undefined) {
  if (!project) return true
  const directory = entry.project?.worktree ?? entry.directory

  if (!directory) return false
  const root = project.worktree.replace(/[\\/]+$/, "")

  return (
    entry.project?.id === project.id ||
    directory === root ||
    directory.startsWith(`${root}/`) ||
    directory.startsWith(`${root}\\`)
  )
}
