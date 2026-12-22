import semver from "semver"

export function normalizeVersion(value: string | undefined | null) {
  return value?.trim().replace(/^v/, "")
}

/** True only when `candidate` is a valid semver strictly newer than `current`. */
export function isNewerVersion(candidate: string | undefined | null, current: string) {
  const next = normalizeVersion(candidate)
  const base = normalizeVersion(current)
  if (!next || !base || !semver.valid(next) || !semver.valid(base)) return false
  return semver.gt(next, base)
}
