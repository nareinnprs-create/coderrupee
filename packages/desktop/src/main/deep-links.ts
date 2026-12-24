const deepLinkPrefix = "coderrupee://"
const legacyDeepLinkPrefix = "opencode://"

// CoderRupee's scheme is primary; accept OpenCode's legacy scheme as an alias and
// normalize it to CoderRupee's so renderer handlers route path and query unchanged. No network calls.
export function normalizeDeepLink(input: string) {
  if (input.startsWith(deepLinkPrefix)) return input
  if (input.startsWith(legacyDeepLinkPrefix)) return deepLinkPrefix + input.slice(legacyDeepLinkPrefix.length)
  return undefined
}

// Pure so cold-start argv parsing can be unit-tested without Electron.
export function parseDeepLinksFromArgv(argv: string[]) {
  return argv.flatMap((arg) => {
    const normalized = normalizeDeepLink(arg)
    return normalized ? [normalized] : []
  })
}
