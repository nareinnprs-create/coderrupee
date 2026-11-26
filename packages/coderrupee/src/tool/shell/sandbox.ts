import path from "path"

const CONTAINER_ROOT = "/work"
const DEFAULT_IMAGE = "node:22-bookworm"

export function defaultImage() {
  return DEFAULT_IMAGE
}

/** Docker Desktop accepts Windows drive paths in volume specs once backslashes are normalized. */
export function mountPath(hostPath: string) {
  return hostPath.replace(/\\/g, "/").replace(/\/$/, "")
}

/** The container working directory for a host cwd; anything outside the mount falls back to the root. */
export function containerWorkdir(worktree: string, cwd: string) {
  const rel = path.posix.relative(mountPath(worktree), mountPath(cwd))
  if (!rel || rel.startsWith("..") || path.posix.isAbsolute(rel)) return CONTAINER_ROOT
  return `${CONTAINER_ROOT}/${rel}`
}

export type DockerArgs = {
  readonly image: string
  readonly mount: string
  readonly containerWorkdir: string
  readonly command: string
}

export function dockerArgs(input: DockerArgs) {
  return [
    "run",
    "--rm",
    "-v",
    `${input.mount}:${CONTAINER_ROOT}`,
    "-w",
    input.containerWorkdir,
    input.image,
    "bash",
    "-c",
    input.command,
  ]
}

export * as Sandbox from "./sandbox"
