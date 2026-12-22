import { readFileSync } from "node:fs"
import { join } from "node:path"

export type BuiltChannel = "dev" | "beta" | "prod"

/** Fails when out/main was built for a different channel or unsigned setting than the package claims. */
export function verifyBuiltChannel(input: { outDir: string; channel: BuiltChannel; unsigned: boolean }) {
  const main = readFileSync(join(input.outDir, "main", "index.js"), "utf8")
  if (!new RegExp(`const raw = ["']${input.channel}["'];`).test(main)) {
    throw new Error(
      `out/main/index.js was not built with CODERRUPEE_CHANNEL=${input.channel}. Rebuild with that env before packaging.`,
    )
  }
  const unsignedBaked = /const UNSIGNED_BUILD = true;/.test(main)
  if (input.unsigned && !unsignedBaked) {
    throw new Error("out/main/index.js was not built with CODERRUPEE_UNSIGNED=1. Rebuild with that env before packaging.")
  }
  if (!input.unsigned && unsignedBaked) {
    throw new Error("out/main/index.js was built as unsigned but the package expects a signed build.")
  }
  return true
}

if (import.meta.main) {
  const channel = (process.env.CODERRUPEE_CHANNEL ?? "dev") as BuiltChannel
  const unsigned = process.env.CODERRUPEE_UNSIGNED === "1"
  const outDir = join(import.meta.dir, "..", "out")
  verifyBuiltChannel({ outDir, channel, unsigned })
  console.log(`verified out/main channel=${channel} unsigned=${unsigned}`)
}
