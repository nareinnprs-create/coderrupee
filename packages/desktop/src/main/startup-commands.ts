export const NEW_SESSION_FLAG = "--new-session"

/** Menu command ids requested by flags on the process command line at launch or second instance. */
export function parseStartupMenuCommands(argv: readonly string[]) {
  return argv.includes(NEW_SESSION_FLAG) ? ["session.new"] : []
}
