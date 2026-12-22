import { describe, expect, test } from "bun:test"
import { shouldCreateDefaultProject } from "./onboarding-logic"

const fresh = {
  pending: true,
  existingInstall: false,
  initialUrl: "/",
  tabCount: 0,
  onlyBuiltinServers: true,
}

describe("first launch onboarding decision", () => {
  test("creates the default project only on a clean first launch", () => {
    expect(shouldCreateDefaultProject(fresh)).toBe(true)
  })

  test("does not create it after onboarding completed", () => {
    expect(shouldCreateDefaultProject({ ...fresh, pending: false })).toBe(false)
  })

  test("does not create it for existing installs, restored routes, open tabs, or custom servers", () => {
    expect(shouldCreateDefaultProject({ ...fresh, existingInstall: true })).toBe(false)
    expect(shouldCreateDefaultProject({ ...fresh, initialUrl: "/server/local/session/ses_1" })).toBe(false)
    expect(shouldCreateDefaultProject({ ...fresh, tabCount: 1 })).toBe(false)
    expect(shouldCreateDefaultProject({ ...fresh, onlyBuiltinServers: false })).toBe(false)
  })
})
