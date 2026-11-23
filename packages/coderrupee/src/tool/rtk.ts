/**
 * RTK is a CLI proxy: `rtk <command>` runs the command and prints a compressed version of its
 * output. We only wrap a single plain command - anything with shell syntax has to pass through,
 * because wrapping `a && b` or `x | y` would change what runs.
 */

// Shell syntax that means "this is not one command": pipes, chains, redirects, substitutions, newlines.
const SHELL_SYNTAX = /[|&;<>$`()\n\r]/
// An environment assignment prefix is shell syntax too: `FOO=1 npm test` is not a command named `FOO=1`.
const ASSIGNMENT_PREFIX = /^[A-Za-z_][A-Za-z0-9_]*=/

export type RtkOptions = {
  enabled: boolean
  /** Explicit binary path/name; defaults to `CODERRUPEE_RTK_BINARY`, then `rtk` on PATH. */
  binary?: string
  /** Injected for tests. */
  which?: (name: string) => string | null | undefined
}

/**
 * Resolves the RTK invocation, or `undefined` when RTK should not be used. A path containing
 * whitespace is refused rather than quoted: the command runs through an unknown shell, and a
 * mis-quoted path is worse than no compression.
 */
export function rtkBinary(options: RtkOptions): string | undefined {
  if (!options.enabled) return
  const configured = options.binary ?? process.env.CODERRUPEE_RTK_BINARY
  if (configured) return /\s/.test(configured) ? undefined : configured
  const which = options.which ?? ((name: string) => Bun.which(name))
  return which("rtk") ? "rtk" : undefined
}

/** Returns the command to run, wrapped by RTK only when it is enabled and the command is a single call. */
export function wrapCommand(command: string, binary: string | undefined): string {
  if (!binary) return command
  const trimmed = command.trim()
  if (!trimmed || SHELL_SYNTAX.test(trimmed) || ASSIGNMENT_PREFIX.test(trimmed)) return command
  return `${binary} ${trimmed}`
}
