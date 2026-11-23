/**
 * Compares a project's `engines.node` with the runtime the app runs on. Detection only: nothing
 * replaces a project's runtime, the notice just explains why its scripts may fail.
 */
export function nodeRuntimeNotice(input: { engines?: string; runtime: string }): string | undefined {
  if (!input.engines) return
  const required = /(\d+)/.exec(input.engines.replace(/\s+/g, ""))?.[1]
  const running = /^(\d+)/.exec(input.runtime)?.[1]
  if (!required || !running) return
  if (Number(running) >= Number(required)) return
  return `This project asks for Node ${input.engines}, but CoderRupee runs Node ${input.runtime}. Install Node ${required} for this project if its scripts fail.`
}

/** Reads `engines.node` from a package.json body, ignoring anything malformed. */
export function packageNodeEngines(value: unknown): string | undefined {
  if (!value || typeof value !== "object") return
  const engines = (value as { engines?: unknown }).engines
  if (!engines || typeof engines !== "object") return
  const node = (engines as { node?: unknown }).node
  return typeof node === "string" && node.trim() ? node.trim() : undefined
}
