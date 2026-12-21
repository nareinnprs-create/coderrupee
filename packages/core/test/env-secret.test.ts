import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { Database } from "@coderrupee/core/database/database"
import { EnvSecret } from "@coderrupee/core/env-secret"
import { EventV2 } from "@coderrupee/core/event"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { EnvSecretTable } from "@coderrupee/core/secret/sql"
import { testEffect } from "./lib/effect"

const it = testEffect(LayerNode.compile(LayerNode.group([Database.node, EventV2.node, EnvSecret.node])))

describe("EnvSecret vault", () => {
  it.live("encrypts at rest, returns metadata only, injects env, and scrubs output", () =>
    Effect.gen(function* () {
      const secrets = yield* EnvSecret.Service
      const database = yield* Database.Service
      const value = "super-secret-value-123456"
      const meta = yield* secrets.set({ name: "CR_TEST_TOKEN", value, scope: "global" })
      expect(meta.name).toBe("CR_TEST_TOKEN")
      expect(meta.masked).not.toContain("super")
      expect(meta.bytes).toBe(value.length)

      const listed = yield* secrets.list()
      expect(listed).toHaveLength(1)
      expect(JSON.stringify(listed)).not.toContain(value)

      const fetched = yield* secrets.get(meta.id)
      expect(JSON.stringify(fetched)).not.toContain(value)
      expect(yield* secrets.getValue(meta.id)).toBe(value)

      const rows = yield* database.db.select().from(EnvSecretTable).all()
      expect(rows).toHaveLength(1)
      expect(rows[0]!.ciphertext).not.toContain(value)
      expect(JSON.stringify(rows[0])).not.toContain(value)

      const env = yield* secrets.resolve()
      expect(env.CR_TEST_TOKEN).toBe(value)

      const scrubbed = yield* secrets.scrub(`token=${value} done`)
      expect(scrubbed).toBe("token=[REDACTED:CR_TEST_TOKEN] done")

      const updated = yield* secrets.set({ name: "CR_TEST_TOKEN", value: "replacement-secret", scope: "global" })
      expect(updated.id).toBe(meta.id)
      expect(yield* secrets.list()).toHaveLength(1)

      expect(yield* secrets.remove(meta.id)).toBe(true)
      expect(yield* secrets.list()).toHaveLength(0)
    }),
  )

  it.live("scopes project secrets separately from global secrets", () =>
    Effect.gen(function* () {
      const secrets = yield* EnvSecret.Service
      yield* secrets.set({ name: "CR_SCOPED", value: "global-value", scope: "global" })
      const invalid = yield* secrets
        .set({ name: "CR_SCOPED", value: "bad", scope: "project" })
        .pipe(Effect.flip)
      expect(invalid._tag).toBe("EnvSecret.InvalidScopeError")
      yield* secrets.set({ name: "CR_SCOPED", value: "project-a-value", scope: "project", projectID: "proj_a" })
      yield* secrets.set({ name: "CR_ONLY_B", value: "project-b-value", scope: "project", projectID: "proj_b" })

      const globalEnv = yield* secrets.resolve()
      expect(globalEnv.CR_SCOPED).toBe("global-value")
      expect(globalEnv.CR_ONLY_B).toBeUndefined()
      const projectEnv = yield* secrets.resolve({ projectID: "proj_a" })
      expect(projectEnv.CR_SCOPED).toBe("project-a-value")
      expect(projectEnv.CR_ONLY_B).toBeUndefined()
      const otherEnv = yield* secrets.resolve({ projectID: "proj_b" })
      expect(otherEnv.CR_SCOPED).toBe("global-value")
      expect(otherEnv.CR_ONLY_B).toBe("project-b-value")

      const globalList = yield* secrets.list({ scope: "global" })
      expect(globalList.map((item) => item.name)).toEqual(["CR_SCOPED"])
      expect(globalList[0]?.projectID).toBeUndefined()
      const projectList = yield* secrets.list({ scope: "project", projectID: "proj_a" })
      expect(projectList.map((item) => item.name)).toEqual(["CR_SCOPED"])
      expect(projectList[0]?.projectID).toBe("proj_a")
      const mergedList = yield* secrets.list({ projectID: "proj_a" })
      expect(mergedList.map((item) => item.name)).toEqual(["CR_SCOPED", "CR_SCOPED"])
    }),
  )
})
