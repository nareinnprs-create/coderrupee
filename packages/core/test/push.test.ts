import { describe, expect } from "bun:test"
import { Effect } from "effect"
import { Database } from "@coderrupee/core/database/database"
import { EventV2 } from "@coderrupee/core/event"
import { PushService } from "@coderrupee/core/push"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { SessionID } from "@coderrupee/schema/session-id"
import { testEffect } from "./lib/effect"

const it = testEffect(LayerNode.compile(LayerNode.group([Database.node, EventV2.node, PushService.node])))
const sessionID = SessionID.make("ses_push_test")

describe("Push local registry", () => {
  it.live("registers devices, manages session bell levels and settings, and dispatches locally", () =>
    Effect.gen(function* () {
      const push = yield* PushService.Service
      const device = yield* push.register({ platform: "android", token: "tok", name: "phone" })
      expect(device.platform).toBe("android")
      const second = yield* push.register({ platform: "web", endpoint: "http://localhost/push" })
      const desktop = yield* push.register({ platform: "desktop", name: "workstation" })
      expect(desktop.platform).toBe("desktop")

      let state = yield* push.state()
      expect(state.devices).toHaveLength(3)
      expect(Object.keys(state).sort()).toEqual(["devices", "sessions", "settings"])
      expect(state.settings).toEqual({ paused: false })
      expect(state.devices.map((item) => item.platform)).toEqual(["android", "web", "desktop"])

      yield* push.setSession(sessionID, { level: "attention" })
      expect(yield* push.dispatch({ title: "ping", sessionID })).toHaveLength(0)
      expect(yield* push.dispatch({ title: "ping", sessionID, attention: true })).toHaveLength(3)

      yield* push.setDeviceSession(device.id, sessionID, { level: "none" })
      const deliveries = yield* push.dispatch({ title: "ping", sessionID, attention: true })
      expect(deliveries.map((item) => item.deviceID)).toEqual([second.id, desktop.id])
      expect(yield* push.removeDeviceSession(device.id, sessionID)).toBe(true)

      yield* push.setSettings({ paused: true })
      expect(yield* push.dispatch({ title: "ping", sessionID, attention: true })).toHaveLength(0)
      yield* push.setSettings({ paused: false })
      expect(yield* push.dispatch({ title: "ping", sessionID, attention: true })).toHaveLength(3)

      yield* push.updateDevice(second.id, { name: "browser" })
      expect((yield* push.state()).devices.find((item) => item.id === second.id)?.name).toBe("browser")

      yield* push.removeSession(sessionID)
      expect(yield* push.removeDevice(device.id)).toBe(true)
      state = yield* push.state()
      expect(state.devices).toHaveLength(2)
    }),
  )
})
