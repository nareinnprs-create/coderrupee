import type { ConfigV1 } from "@coderrupee/core/v1/config/config"

/**
 * Pure configuration for the verification gate: the commands a project wants run before a change counts as done.
 * Disabled when no command is configured, so an unconfigured repo behaves exactly as before.
 */

export type VerifyAction = "block" | "warn"

export interface VerifyResolved {
  commands: readonly string[]
  timeoutMs: number
  action: VerifyAction
}

const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000

export function resolve(config: ConfigV1.Info["verification"] | undefined): VerifyResolved | undefined {
  const commands = (config?.commands ?? []).map((command) => command.trim()).filter((command) => command.length > 0)
  if (commands.length === 0) return undefined

  const timeout = config?.timeoutMs

  return {
    commands,
    timeoutMs: timeout !== undefined && Number.isFinite(timeout) && timeout > 0 ? timeout : DEFAULT_TIMEOUT_MS,
    action: config?.action === "warn" ? "warn" : "block",
  }
}

export * as SessionVerify from "./verify"
