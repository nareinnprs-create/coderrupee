import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { spawn } from "node:child_process"

export const STARTUP_TASK_NAME = "CoderRupeeServer"

export type StartupPlan = {
  platform: NodeJS.Platform
  description: string
  files: Array<{ path: string; content: string }>
  commands: string[][]
  removeFiles: string[]
  removeCommands: string[][]
}

function shellQuote(value: string) {
  return `'${value.replaceAll("'", `'\\''`)}'`
}

export function serviceStartCommand(execPath = process.execPath, entrypoint = process.argv[1]) {
  const compiled = !["bun", "node", "bun.exe", "node.exe"].includes(path.basename(execPath).toLowerCase())
  if (compiled) return [execPath, "service", "start"]
  if (!entrypoint) throw new Error("Failed to resolve CLI entrypoint")
  return [execPath, path.resolve(entrypoint), "service", "start"]
}

function xmlEscape(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!)
}

export function startupPlan(
  options: {
    platform?: NodeJS.Platform
    execPath?: string
    entrypoint?: string
    home?: string
    xdgConfigHome?: string
    uid?: number
  } = {},
): StartupPlan {
  const platform = options.platform ?? process.platform
  const command = serviceStartCommand(options.execPath, options.entrypoint)
  const home = options.home ?? os.homedir()
  if (platform === "win32") {
    const line = command.map((part) => (part.includes(" ") ? `"${part}"` : part)).join(" ")
    return {
      platform,
      description: `Windows Task Scheduler logon task "${STARTUP_TASK_NAME}"`,
      files: [],
      commands: [
        [
          "schtasks.exe",
          "/Create",
          "/SC",
          "ONLOGON",
          "/TN",
          STARTUP_TASK_NAME,
          "/TR",
          line,
          "/RL",
          "LIMITED",
          "/F",
        ],
      ],
      removeFiles: [],
      removeCommands: [["schtasks.exe", "/Delete", "/TN", STARTUP_TASK_NAME, "/F"]],
    }
  }
  if (platform === "darwin") {
    const join = path.posix.join
    const plist = join(home, "Library", "LaunchAgents", "ai.coderrupee.server.plist")
    const args = command.map((part) => `    <string>${xmlEscape(part)}</string>`).join("\n")
    const content = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>ai.coderrupee.server</string>
  <key>ProgramArguments</key>
  <array>
${args}
  </array>
  <key>RunAtLoad</key>
  <true/>
</dict>
</plist>
`
    return {
      platform,
      description: `macOS LaunchAgent at ${plist}`,
      files: [{ path: plist, content }],
      commands: [["launchctl", "load", "-w", plist]],
      removeFiles: [plist],
      removeCommands: [["launchctl", "unload", "-w", plist]],
    }
  }
  const join = path.posix.join
  const configHome = options.xdgConfigHome ?? process.env.XDG_CONFIG_HOME ?? join(home, ".config")
  const unit = join(configHome, "systemd", "user", "coderrupee.service")
  const exec = command.map(shellQuote).join(" ")
  const content = `[Unit]
Description=CoderRupee background server

[Service]
Type=oneshot
ExecStart=${exec}
RemainAfterExit=yes

[Install]
WantedBy=default.target
`
  return {
    platform,
    description: `systemd user unit at ${unit}`,
    files: [{ path: unit, content }],
    commands: [
      ["systemctl", "--user", "daemon-reload"],
      ["systemctl", "--user", "enable", "--now", "coderrupee.service"],
    ],
    removeFiles: [unit],
    removeCommands: [
      ["systemctl", "--user", "disable", "--now", "coderrupee.service"],
      ["systemctl", "--user", "daemon-reload"],
    ],
  }
}

export type StartupRuntime = {
  run: (command: string[]) => Promise<void>
  writeFile: (file: string, content: string) => Promise<void>
  removeFile: (file: string) => Promise<void>
}

export function defaultStartupRuntime(): StartupRuntime {
  return {
    run: (command) =>
      new Promise((resolve, reject) => {
        const child = spawn(command[0], command.slice(1), { stdio: "ignore", windowsHide: true })
        child.once("error", reject)
        child.once("exit", (code) =>
          code === 0 ? resolve() : reject(new Error(`${command.join(" ")} exited with code ${code}`)),
        )
      }),
    writeFile: async (file, content) => {
      await fs.mkdir(path.dirname(file), { recursive: true })
      await fs.writeFile(file, content, "utf8")
    },
    removeFile: (file) => fs.rm(file, { force: true }),
  }
}

export async function installStartup(
  options: { dryRun?: boolean; plan?: StartupPlan; runtime?: StartupRuntime } = {},
) {
  const plan = options.plan ?? startupPlan()
  if (options.dryRun) return plan
  const runtime = options.runtime ?? defaultStartupRuntime()
  for (const file of plan.files) await runtime.writeFile(file.path, file.content)
  for (const command of plan.commands) await runtime.run(command)
  return plan
}

export async function uninstallStartup(
  options: { dryRun?: boolean; plan?: StartupPlan; runtime?: StartupRuntime } = {},
) {
  const plan = options.plan ?? startupPlan()
  if (options.dryRun) return plan
  const runtime = options.runtime ?? defaultStartupRuntime()
  for (const command of plan.removeCommands) await runtime.run(command).catch(() => undefined)
  for (const file of plan.removeFiles) await runtime.removeFile(file)
  return plan
}
