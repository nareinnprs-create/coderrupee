import type { ConfigV1 } from "@coderrupee/core/v1/config/config"

/**
 * Optional active-stack rules. Every entry is off unless the user turns it on in
 * `coderrupee.json` (`stack.<name>: true`); nothing here costs tokens when disabled.
 */
export function stackRules(stack: ConfigV1.Info["stack"] | undefined): string[] {
  if (!stack) return []
  return [
    stack.ponytail
      ? [
          '<active_stack name="ponytail">',
          "Write the smallest change that fully solves the task. No abstraction, wrapper, option, or config nobody asked for. Reuse what the codebase already has. Never cut validation at trust boundaries, error handling that prevents data loss, security, or accessibility.",
          "</active_stack>",
        ].join("\n")
      : undefined,
    stack.caveman
      ? [
          '<active_stack name="caveman">',
          "Compress output. No greetings, pleasantries, or filler; telegraphic phrasing; bullets over paragraphs; never restate the task. Keep code, commands, paths, and diffs verbatim. Never compress away correctness, caveats, or safety warnings.",
          "</active_stack>",
        ].join("\n")
      : undefined,
  ].filter((rule): rule is string => rule !== undefined)
}
