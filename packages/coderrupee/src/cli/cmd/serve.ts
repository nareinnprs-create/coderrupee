import { randomUUID } from "node:crypto"
import { EOL } from "node:os"
import { Effect } from "effect"
import { effectCmd, CliError, fail } from "../effect-cmd"
import { withNetworkOptions, resolveNetworkOptions, hasArg } from "../network"
import { Flag } from "@coderrupee/core/flag/flag"
import { InstallationVersion } from "@coderrupee/core/installation/version"
import {
  processEnv,
  readConfig,
  resolvePassword,
  servicePaths,
  writeRegistration,
} from "../service-registry"

export const ServeCommand = effectCmd({
  command: "serve",
  builder: (yargs) =>
    withNetworkOptions(yargs)
      .option("cpu-profile", {
        type: "string",
        describe: "write a CPU profile to this path when the process stops",
      })
      .option("service", {
        type: "boolean",
        default: false,
        describe: "run as the managed background service using service configuration",
      })
      .option("register", {
        type: "boolean",
        default: false,
        hidden: true,
        describe: "register this server in the service registry (legacy alias for --service)",
      })
      .option("stdio", {
        type: "boolean",
        default: false,
        describe: "print the listening address as JSON and exit when stdin closes",
      }),
  describe: "starts a headless coderrupee server",
  // Server loads instances per-request via x-coderrupee-directory header - no
  // need for an ambient project InstanceContext at startup.
  instance: false,
  handler: Effect.fn("Cli.serve")(function* (args) {
    if (args.service && args.stdio) return yield* fail("--service and --stdio cannot be combined")
    const { Server } = yield* Effect.promise(() => import("../../server/server"))
    const serviceMode = Boolean(args.service || args.register)
    const paths = servicePaths()
    const serviceConfig = serviceMode
      ? yield* Effect.tryPromise({
          try: () => readConfig(paths),
          catch: (error) => new CliError({ message: error instanceof Error ? error.message : String(error) }),
        })
      : {}
    const password = serviceMode
      ? yield* Effect.tryPromise({
          try: () => resolvePassword(paths),
          catch: (error) => new CliError({ message: error instanceof Error ? error.message : String(error) }),
        })
      : undefined
    if (serviceMode && password) {
      Object.assign(process.env, processEnv(serviceConfig.env))
      process.env.CODERRUPEE_SERVER_PASSWORD = password
    }
    const stdioPassword =
      args.stdio && !process.env.CODERRUPEE_SERVER_PASSWORD && !password
        ? Buffer.from(randomUUID()).toString("base64url")
        : undefined
    if (stdioPassword) process.env.CODERRUPEE_SERVER_PASSWORD = stdioPassword
    if (!Flag.CODERRUPEE_SERVER_PASSWORD && !args.stdio) {
      console.log("Warning: CODERRUPEE_SERVER_PASSWORD is not set; server is unsecured.")
    }
    const opts = yield* resolveNetworkOptions(args)
    const hostname = serviceMode && !hasArg("--hostname") ? (serviceConfig.hostname ?? opts.hostname) : opts.hostname
    const port = serviceMode && !hasArg("--port") ? (serviceConfig.port ?? opts.port) : opts.port
    const listenOpts = { ...opts, hostname, port }
    const body = Effect.gen(function* () {
      const server = yield* Effect.promise(() => Server.listen(listenOpts))
      const url = `http://${server.hostname}:${server.port}`
      if (serviceMode && password) {
        yield* Effect.tryPromise({
          try: () =>
            writeRegistration(
              {
                id: randomUUID(),
                version: InstallationVersion,
                url,
                pid: process.pid,
                password,
              },
              paths,
            ),
          catch: (error) => new CliError({ message: error instanceof Error ? error.message : String(error) }),
        })
      }
      if (args.stdio) {
        console.log(JSON.stringify({ url, ...(stdioPassword ? { password: stdioPassword } : {}) }))
        yield* Effect.promise(
          () =>
            new Promise<void>((resolve) => {
              const close = () => resolve()
              process.stdin.once("end", close)
              process.stdin.once("close", close)
              process.stdin.resume()
              if (process.stdin.readableEnded || process.stdin.destroyed) close()
            }),
        )
        yield* Effect.promise(() => server.stop())
        return
      }
      console.log(`coderrupee server listening on ${url}`)
      yield* Effect.never
    })
    const target = args["cpu-profile"]
    if (!target) return yield* body
    const { CpuProfile } = yield* Effect.promise(() => import("../cpu-profile"))
    return yield* CpuProfile.run(target, body).pipe(
      Effect.mapError((error) => new CliError({ message: error.message })),
    )
  }),
})
