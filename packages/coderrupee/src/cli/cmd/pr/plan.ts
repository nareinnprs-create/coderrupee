export type Diffstat = {
  files: number
  additions: number
  deletions: number
}

/** A branch name derived from a session title: lowercase words, hyphens, at most 50 characters. */
export function branchName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  if (!slug) return "coderrupee-session"
  const clipped = slug.slice(0, 50).replace(/-+$/, "")
  return clipped || "coderrupee-session"
}

/** The session title is the commit subject; the diffstat goes in the body. */
export function commitMessage(title: string, stats: Diffstat): string {
  const subject = title.trim().slice(0, 72) || "Session changes"
  return `${subject}\n\n${formatStats(stats)}`
}

export function prBody(input: {
  title: string
  stats: Diffstat
  session: { id: string; url?: string }
  description?: string
}): string {
  return [
    "## Summary",
    input.description?.trim() || input.title.trim() || "Changes from a coderrupee session.",
    "",
    "## Changes",
    formatStats(input.stats),
    "",
    "## Session",
    input.session.url ? `[${input.session.id}](${input.session.url})` : `\`${input.session.id}\``,
    "",
    "<!-- opened by coderrupee pr -->",
  ].join("\n")
}

function formatStats(stats: Diffstat): string {
  const files = `${stats.files} file${stats.files === 1 ? "" : "s"} changed`
  return `${files}, +${stats.additions} -${stats.deletions}`
}

export * as PrPlan from "./plan"
