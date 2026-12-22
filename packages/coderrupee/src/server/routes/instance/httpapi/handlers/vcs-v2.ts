import { InstanceStore } from "@/project/instance-store"
import { Vcs } from "@/project/vcs"
import { Location } from "@coderrupee/core/location"
import { InvalidRequestError, ServiceUnavailableError } from "@coderrupee/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder, HttpApiSchema } from "effect/http-api"
import { spawn } from "node:child_process"
import { ServerApi as Api } from "../api"
import { response } from "@coderrupee/server/location"

// VCS info/status for the v2 API. The v2 route resolves a location, while the app's
// Vcs service is instance-scoped (it reads InstanceRef), so every call runs inside
// the instance for that directory.
export const vcsV2Handlers = HttpApiBuilder.group(Api, "server.vcs", (handlers) =>
  Effect.gen(function* () {
    const vcs = yield* Vcs.Service
    const instances = yield* InstanceStore.Service

    const at = <A, E>(effect: Effect.Effect<A, E>) =>
      Effect.gen(function* () {
        const location = yield* Location.Service
        return yield* instances.provide({ directory: location.directory }, effect)
      })

    return handlers
      .handle("vcs.get", () =>
        Effect.gen(function* () {
          const branches = yield* at(
            Effect.all([vcs.branch(), vcs.defaultBranch()], { concurrency: "unbounded" }),
          )
          return yield* response(Effect.succeed({ branch: { current: branches[0], default: branches[1] } }))
        }),
      )
      .handle("vcs.base", () => response(at(vcs.base()).pipe(Effect.map((base) => base ?? null))))
      .handle("vcs.status", () => response(at(vcs.status())))
      .handle("vcs.branch.list", (ctx) =>
        response(at(vcs.branches({ search: ctx.query.search, limit: ctx.query.limit }))),
      )
      .handle("vcs.diff", (ctx) =>
        response(
          at(
            vcs.diff(ctx.query.mode === "branch" ? "branch" : "git", {
              context: ctx.query.context,
            }),
          ),
        ),
      )
      .handle("vcs.init", (ctx) =>
        Effect.gen(function* () {
          const provider = ctx.query.provider ?? "git"
          if (provider !== "git") {
            return yield* new InvalidRequestError({
              message: `VCS provider initialization is not supported: ${provider}`,
              field: "provider",
            })
          }
          const location = yield* Location.Service
          const result = yield* Effect.tryPromise({
            try: () =>
              new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
                const child = spawn("git", ["init"], {
                  cwd: location.directory,
                  stdio: ["ignore", "ignore", "pipe"],
                  windowsHide: true,
                })
                let stderr = ""
                child.stderr?.on("data", (chunk) => {
                  stderr += chunk.toString()
                })
                child.on("error", reject)
                child.on("close", (code) => resolve({ code, stderr }))
              }),
            catch: (error) =>
              new ServiceUnavailableError({
                message: `Failed to initialize git repository: ${error instanceof Error ? error.message : String(error)}`,
                service: "vcs",
              }),
          })
          if (result.code !== 0) {
            return yield* new ServiceUnavailableError({
              message: result.stderr.trim() || `git init exited with code ${result.code ?? "unknown"}`,
              service: "vcs",
            })
          }
          return HttpApiSchema.NoContent.make()
        }),
      )
  }),
)
