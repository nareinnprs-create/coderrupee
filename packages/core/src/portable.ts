export * as Portable from "./portable"

import path from "path"

export interface Roots {
  readonly data: string
  readonly cache: string
  readonly config: string
  readonly state: string
  readonly tmp: string
}

/**
 * Portable mode puts every root under one folder so a whole install can move
 * with a USB stick. Unset `CODERRUPEE_HOME` keeps the platform default roots.
 */
export function resolve(input: { root?: string; fallback: Roots }): Roots {
  if (!input.root) return input.fallback
  return {
    data: path.join(input.root, "data"),
    cache: path.join(input.root, "cache"),
    config: path.join(input.root, "config"),
    state: path.join(input.root, "state"),
    tmp: path.join(input.root, "tmp"),
  }
}
