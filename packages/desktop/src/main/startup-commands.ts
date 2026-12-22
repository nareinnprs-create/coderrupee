export const NEW_SESSION_FLAG = "--new-session"
export const OPEN_PROJECT_FLAG = "--open-project"
export const NEW_WINDOW_FLAG = "--new-window"
export const SETTINGS_FLAG = "--settings"
export const QUIT_FLAG = "--quit"

/** Menu command ids requested by flags on the process command line at launch or second instance. */
export function parseStartupMenuCommands(argv: readonly string[]) {
  return parseStartupActions(argv).commands
}

export function parseStartupActions(argv: readonly string[]) {
  return {
    commands: [
      ...(argv.includes(NEW_SESSION_FLAG) ? ["session.new"] : []),
      ...(argv.includes(OPEN_PROJECT_FLAG) ? ["project.select"] : []),
      ...(argv.includes(SETTINGS_FLAG) ? ["settings.open"] : []),
    ],
    newWindow: argv.includes(NEW_WINDOW_FLAG),
    quit: argv.includes(QUIT_FLAG),
  }
}
