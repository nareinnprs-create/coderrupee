// Pure URL policy check shared by the web tools (crawl, webbrowser).
// Rules are glob-style patterns (via Wildcard, same as permissions) matched
// against the full URL with its fragment stripped — the fragment is never
// sent to the server, so a rule for `https://x.com/*` must not be bypassed
// by appending `#whatever`.

import { Wildcard } from "@coderrupee/core/util/wildcard"

export interface WebPolicy {
  allow?: string[] | undefined
  deny?: string[] | undefined
}

/** True unless the URL matches a deny rule, or a non-empty allow list matches no rule. */
export function isAllowed(url: string, policy?: WebPolicy): boolean {
  const target = url.split("#")[0]
  if (policy?.deny?.some((rule) => Wildcard.match(target, rule))) return false
  const allow = policy?.allow ?? []
  return allow.length === 0 || allow.some((rule) => Wildcard.match(target, rule))
}

export * as WebPolicy from "./web-policy"
