import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { Credential } from "@coderrupee/core/credential"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Integration } from "@coderrupee/core/integration"
import { testEffect } from "./lib/effect"

const it = testEffect(LayerNode.compile(Credential.node))

describe("Credential", () => {
  it.effect("preserves existing accounts and switches the active credential deterministically", () =>
    Effect.gen(function* () {
      const credentials = yield* Credential.Service
      const integrationID = Integration.ID.make("openai")
      const first = yield* credentials.create({
        integrationID,
        label: "Work",
        value: Credential.Key.make({ type: "key", key: "one" }),
      })
      expect(first.active).toBe(true)

      const second = yield* credentials.create({
        integrationID,
        label: "Personal",
        value: Credential.Key.make({ type: "key", key: "two" }),
      })
      expect(second.active).toBe(true)
      expect((yield* credentials.list(integrationID)).map((item) => [item.label, item.active])).toEqual([
        ["Personal", true],
        ["Work", false],
      ])

      const third = yield* credentials.create({
        integrationID,
        label: "Backup",
        value: Credential.Key.make({ type: "key", key: "three" }),
        activate: false,
      })
      expect(third.active).toBe(false)
      expect((yield* credentials.list(integrationID)).map((item) => item.label)).toEqual([
        "Personal",
        "Work",
        "Backup",
      ])

      yield* credentials.activate(first.id)
      expect((yield* credentials.list(integrationID)).map((item) => [item.label, item.active])).toEqual([
        ["Work", true],
        ["Personal", false],
        ["Backup", false],
      ])

      yield* credentials.update(first.id, { label: "Renamed" })
      expect((yield* credentials.get(first.id))?.label).toBe("Renamed")

      yield* credentials.remove(first.id)
      expect((yield* credentials.list(integrationID)).map((item) => [item.label, item.active])).toEqual([
        ["Personal", true],
        ["Backup", false],
      ])

      yield* credentials.remove(second.id)
      yield* credentials.remove(third.id)
      expect(yield* credentials.list(integrationID)).toEqual([])
    }),
  )

  it.effect("creates a first credential as active even when activate is false", () =>
    Effect.gen(function* () {
      const credentials = yield* Credential.Service
      const integrationID = Integration.ID.make("anthropic")
      const created = yield* credentials.create({
        integrationID,
        label: "Only",
        value: Credential.Key.make({ type: "key", key: "only" }),
        activate: false,
      })
      expect(created.active).toBe(true)
      expect(yield* credentials.list(integrationID)).toEqual([created])
    }),
  )
})
