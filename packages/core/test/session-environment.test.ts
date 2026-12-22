import fs from "node:fs/promises"
import path from "node:path"
import { describe, expect } from "bun:test"
import { Effect, Layer } from "effect"
import { ChildProcess } from "effect/process"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Config } from "@coderrupee/core/config"
import { EnvSecret } from "@coderrupee/core/env-secret"
import { Global } from "@coderrupee/core/global"
import { Location } from "@coderrupee/core/location"
import { LocationMutation } from "@coderrupee/core/location-mutation"
import { PermissionV2 } from "@coderrupee/core/permission"
import { AppProcess } from "@coderrupee/core/process"
import { AbsolutePath } from "@coderrupee/core/schema"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionEnvironment } from "@coderrupee/core/session/environment"
import { SessionStore } from "@coderrupee/core/session/store"
import { BashTool } from "@coderrupee/core/tool/bash"
import { ToolRegistry } from "@coderrupee/core/tool/registry"
import { ToolOutputStore } from "@coderrupee/core/tool-output-store"
import { location } from "./fixture/location"
import { tmpdir } from "./fixture/tmpdir"
import { testEffect } from "./lib/effect"
import { settleTool, toolIdentity } from "./lib/tool"

const sessionID = SessionV2.ID.make("ses_environment_test")
const it = testEffect(Layer.empty)

describe("SessionEnvironment", () => {
  it.live("encrypts, decrypts and validates variables", () =>
    Effect.acquireUseRelease(
      Effect.promise(() => tmpdir()),
      (tmp) =>
        Effect.gen(function* () {
          const previous = Global.Path.data
          ;(Global.Path as { data: string }).data = tmp.path
          try {
            const sealed = SessionEnvironment.encode({ SECRET_VAR: "hello-secret" })
            expect(JSON.stringify(sealed)).not.toContain("hello-secret")
            expect(SessionEnvironment.decode({ environment: sealed })).toEqual({ SECRET_VAR: "hello-secret" })
            expect(SessionEnvironment.decode({ environment: { ciphertext: "bad", iv: "bad", tag: "bad" } })).toEqual({})
            expect(() => SessionEnvironment.encode({ "BAD NAME": "x" })).toThrow()
          } finally {
            ;(Global.Path as { data: string }).data = previous
          }
        }),
      (tmp) => Effect.promise(() => tmp[Symbol.asyncDispose]()),
    ),
  )

  it.live("injects the session environment into bash commands", () =>
    Effect.acquireUseRelease(
      Effect.promise(() => tmpdir()),
      (tmp) => {
        const sealed = SessionEnvironment.encode({ INJECTED_VAR: "from-session" })
        let capturedEnv: Record<string, string | undefined> | undefined
        const appProcess = Layer.succeed(
          AppProcess.Service,
          AppProcess.Service.of({
            run: (command: ChildProcess.Command) =>
              Effect.sync(() => {
                if (command._tag === "StandardCommand") {
                  capturedEnv = command.options.env as Record<string, string | undefined>
                }
                return {
                  command: "mock",
                  exitCode: 0,
                  output: Buffer.from("ok\n"),
                  stdout: Buffer.from("ok\n"),
                  stderr: Buffer.alloc(0),
                  outputTruncated: false,
                  stdoutTruncated: false,
                  stderrTruncated: false,
                }
              }),
            spawn: () => Effect.die("unused"),
          } as unknown as AppProcess.Interface),
        )
        const permission = Layer.succeed(
          PermissionV2.Service,
          PermissionV2.Service.of({
            assert: () => Effect.void,
            ask: () => Effect.die("unused"),
            assertNotDenied: () => Effect.void,
            allows: () => Effect.succeed(false),
            reply: () => Effect.die("unused"),
            get: () => Effect.die("unused"),
            forSession: () => Effect.die("unused"),
            list: () => Effect.die("unused"),
          }),
        )
        const config = Layer.succeed(Config.Service, Config.Service.of({ entries: () => Effect.succeed([]) }))
        const sessions = Layer.succeed(
          SessionStore.Service,
          SessionStore.Service.of({
            get: (id) =>
              Effect.succeed(id === sessionID ? ({ id, metadata: { environment: sealed } } as never) : undefined),
            context: () => Effect.die("unused"),
            runnerContext: () => Effect.die("unused"),
            message: () => Effect.die("unused"),
          }),
        )
        const secrets = Layer.succeed(
          EnvSecret.Service,
          EnvSecret.Service.of({
            list: () => Effect.succeed([]),
            get: () => Effect.die("unused"),
            set: () => Effect.die("unused"),
            remove: () => Effect.die("unused"),
            getValue: () => Effect.die("unused"),
            resolve: () => Effect.succeed({}),
            scrub: (text) => Effect.succeed(text),
          }),
        )
        const activeLocation = Layer.succeed(
          Location.Service,
          Location.Service.of(location({ directory: AbsolutePath.make(tmp.path) })),
        )
        return Effect.gen(function* () {
          const registry = yield* ToolRegistry.Service
          yield* settleTool(registry, {
            sessionID,
            ...toolIdentity,
            call: { type: "tool-call" as const, id: "call-env", name: "bash", input: { command: "echo ok" } },
          })
          expect(capturedEnv?.INJECTED_VAR).toBe("from-session")
        }).pipe(
          Effect.provide(
            AppNodeBuilder.build(
              LayerNode.group([ToolRegistry.node, ToolRegistry.toolsNode, LocationMutation.node, BashTool.node]),
              [
                [Location.node, activeLocation],
                [PermissionV2.node, permission],
                [AppProcess.node, appProcess],
                [Config.node, config],
                [SessionStore.node, sessions],
                [EnvSecret.node, secrets],
                [ToolOutputStore.node, ToolOutputStore.nodeWithoutConfig],
              ],
            ),
          ),
        )
      },
      (tmp) => Effect.promise(() => tmp[Symbol.asyncDispose]()),
    ),
  )
})
