import { describe, expect, test } from "bun:test"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import yargs from "yargs"
import { Effect } from "effect"
import { internalLogLevel, normalizeLogLevel, LOG_LEVELS } from "../../src/cli/log-level"
import { formatVersion } from "../../src/cli/version"
import { matchCredential, parseAuthAnswers } from "../../src/cli/auth-accounts"
import { UpgradeCommand } from "../../src/cli/cmd/upgrade"
import { Market } from "../../src/cli/cmd/market"
import {
  addMachine,
  machineJoinString,
  machinesEnabledFrom,
  readMachineRegistry,
  removeMachine,
  validateMachineName,
} from "../../src/cli/cmd/machine"
import { cliIt } from "../lib/cli-process"

describe("cli log levels", () => {
  test("accepts every upstream value case-insensitively and maps to internal levels", () => {
    for (const level of LOG_LEVELS) {
      expect(normalizeLogLevel(level)).toBe(level)
      expect(normalizeLogLevel(level.toUpperCase())).toBe(level)
    }
    expect(internalLogLevel("all")).toBe("DEBUG")
    expect(internalLogLevel("trace")).toBe("DEBUG")
    expect(internalLogLevel("debug")).toBe("DEBUG")
    expect(internalLogLevel("info")).toBe("INFO")
    expect(internalLogLevel("warn")).toBe("WARN")
    expect(internalLogLevel("warning")).toBe("WARN")
    expect(internalLogLevel("error")).toBe("ERROR")
    expect(internalLogLevel("fatal")).toBe("ERROR")
    expect(internalLogLevel("none")).toBe("NONE")
    expect(normalizeLogLevel("bogus")).toBeUndefined()
  })
})

describe("cli version identity", () => {
  test("formats version in upstream style", () => {
    expect(formatVersion("2.6.7")).toBe("coderrupee v2.6.7")
    expect(formatVersion("v2.6.7")).toBe("coderrupee v2.6.7")
  })
})

describe("cli command surface", () => {
  test("registers update as an alias for upgrade", () => {
    const parse = (argv: string) =>
      yargs([])
        .command({ ...UpgradeCommand, handler: () => {} })
        .parseSync(argv) as Record<string, unknown>
    const parsed = parse("update 2.6.7 --rollback")
    expect(parsed.target).toBe("2.6.7")
    expect(parsed.rollback).toBe(true)
  })

  test("parses repeatable auth login answers and matches credentials", () => {
    expect(parseAuthAnswers(["accountId=abc", "region=eu=west"])).toEqual({
      accountId: "abc",
      region: "eu=west",
    })
    expect(parseAuthAnswers(["single=value"])).toEqual({ single: "value" })
    expect(() => parseAuthAnswers(["missing"])).toThrow("Expected key=value")
    const credentials = [
      { id: "cred_1", label: "work" },
      { id: "cred_2", label: "Personal" },
    ]
    expect(matchCredential(credentials, "cred_2")?.label).toBe("Personal")
    expect(matchCredential(credentials, "work")?.id).toBe("cred_1")
    expect(matchCredential(credentials, "personal")?.id).toBe("cred_2")
    expect(matchCredential(credentials, "missing")).toBeUndefined()
  })
})

describe("machine registry", () => {
  test("is gated by the machines flag, env, or local builds", () => {
    expect(machinesEnabledFrom({ env: {}, configs: [], isLocal: false })).toBe(false)
    expect(machinesEnabledFrom({ env: { CODERRUPEE_FLAGS: "machines" }, isLocal: false })).toBe(true)
    expect(machinesEnabledFrom({ env: { CODERRUPEE_EXPERIMENTAL_MACHINES: "1" }, isLocal: false })).toBe(true)
    expect(machinesEnabledFrom({ env: {}, configs: ['{"experimental":{"machines":true}}'], isLocal: false })).toBe(true)
    expect(machinesEnabledFrom({ env: {}, configs: ['{"experimental":{"flags":{"machines":true}}}'], isLocal: false })).toBe(true)
    expect(machinesEnabledFrom({ env: {}, configs: [], isLocal: true })).toBe(true)
  })

  test("adds, lists, rotates and removes local machines", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "coderrupee-machines-"))
    const file = path.join(root, "state", "machines.json")
    try {
      expect(await readMachineRegistry(file)).toEqual({ machines: [] })
      const entry = await addMachine({ name: "lab", reach: "http://127.0.0.1:4096" }, file)
      expect(entry.name).toBe("lab")
      expect(entry.reach).toBe("http://127.0.0.1:4096")
      expect(machineJoinString(entry)).toContain("coderrupee://machine/join")
      expect(machineJoinString(entry)).toContain("name=lab")
      await expect(addMachine({ name: "lab", reach: "http://127.0.0.1:4096" }, file)).rejects.toThrow(
        "already exists",
      )
      const rotated = await addMachine({ name: "lab", reach: "https://lab.example.com", replace: true }, file)
      expect(rotated.id).toBe(entry.id)
      expect(rotated.token).not.toBe(entry.token)
      expect((await readMachineRegistry(file)).machines).toHaveLength(1)
      expect(await removeMachine("lab", file)).toBe(true)
      expect(await removeMachine("lab", file)).toBe(false)
      expect(validateMachineName("worker-1")).toBe("worker-1")
      expect(() => validateMachineName("bad name")).toThrow("Invalid machine name")
    } finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })
})

describe("market registry", () => {
  test("defaults to a working bundled catalog", async () => {
    const registry = await Market.readRegistry(Market.DEFAULT_REGISTRY)
    const entries = Market.entries(registry)
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.every((entry) => entry.name && entry.url)).toBe(true)
  })

  test("rejects non-JSON registries with a clear error", async () => {
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      fetch: () => new Response("<!doctype html><html>not json</html>", { headers: { "content-type": "text/html" } }),
    })
    try {
      await expect(Market.readRegistry(`${server.url.origin}/marketplace.json`)).rejects.toThrow(
        "did not return a valid JSON catalog",
      )
    } finally {
      await server.stop(true)
    }
  })
})

describe("cli process surface", () => {
  cliIt.live(
    "help writes to stdout, version uses upstream format, unknown commands exit 1",
    ({ coderrupee }) =>
      Effect.gen(function* () {
        const help = yield* coderrupee.spawn(["--help"], { timeoutMs: 180_000 })
        expect(help.exitCode).toBe(0)
        expect(help.stdout).toContain("coderrupee")
        expect(help.stdout).toContain("--mini")
        expect(help.stderr).not.toContain("Options:")

        const version = yield* coderrupee.spawn(["--version"], { timeoutMs: 180_000 })
        expect(version.exitCode).toBe(0)
        expect(version.stdout.trim()).toMatch(/^coderrupee v\S+$/)

        const unknown = yield* coderrupee.spawn(["definitely-not-a-command"], { timeoutMs: 180_000 })
        expect(unknown.exitCode).toBe(1)
        expect(unknown.stderr).toContain("Unknown command")

        const addHelp = yield* coderrupee.spawn(["plugin", "add", "--help"], { timeoutMs: 180_000 })
        expect(addHelp.exitCode).toBe(0)
        expect(addHelp.stdout).toContain("coderrupee plugin add <package>")
      }),
    600_000,
  )

  cliIt.live(
    "accepts upstream log levels and rejects invalid ones",
    ({ coderrupee }) =>
      Effect.gen(function* () {
        for (const level of ["info", "trace", "INFO", "warning"]) {
          const result = yield* coderrupee.spawn(["--log-level", level, "debug", "paths", "log"], { timeoutMs: 180_000 })
          coderrupee.expectExit(result, 0, `--log-level ${level}`)
          expect(result.stdout.trim().length).toBeGreaterThan(0)
        }
        const invalid = yield* coderrupee.spawn(["--log-level", "bogus", "debug", "paths", "log"], { timeoutMs: 180_000 })
        expect(invalid.exitCode).toBe(1)
        expect(invalid.stderr).toContain("log-level")
      }),
    600_000,
  )

  cliIt.live(
    "pair --remote fails clearly and machine list uses the local registry when enabled",
    ({ coderrupee }) =>
      Effect.gen(function* () {
        const remote = yield* coderrupee.spawn(["pair", "--remote"], { timeoutMs: 180_000 })
        expect(remote.exitCode).toBe(1)
        expect(remote.stderr).toContain("not supported")

        const root = yield* Effect.promise(() => fs.mkdtemp(path.join(os.tmpdir(), "coderrupee-machine-cli-")))
        const file = path.join(root, "machines.json")
        const list = yield* coderrupee.spawn(["machine", "list"], {
          env: { CODERRUPEE_MACHINES_FILE: file },
          timeoutMs: 180_000,
        })
        expect(list.exitCode).toBe(0)
        expect(list.stdout).toContain("No machines registered")
      }),
    600_000,
  )
})
