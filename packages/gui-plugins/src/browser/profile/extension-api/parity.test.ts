import { describe, expect, test } from "bun:test"
import path from "node:path"
import { allowed, namespaceOf } from "./api"
import { apiManifest } from "./manifest"
import { createStubs } from "./stubs"

const here = import.meta.dir

async function source(name: string) {
  return Bun.file(path.join(here, name)).text()
}

describe("extension preload parity", () => {
  test("the profile preload keeps the sandboxed extension-only bridge and Chrome-compatible roots", async () => {
    const preload = await source("preload.js")

    for (const marker of [
      'href.startsWith("chrome-extension://")',
      "contextBridge.executeInMainWorld",
      "browser-extension:call",
      "browser-extension:subscribe",
      "browser-extension:event",
      "browser-extension:received:",
      "process.isMainFrame === false",
      "chrome.scripting",
      "runtime.lastError",
      "globalThis.browser",
      "__NAMESPACES__",
    ]) expect(preload).toContain(marker)
  })

  test("pane stylesheets stay in the sandboxed isolated world and never remove live user sheets", async () => {
    const styles = await source("frame-styles.js")

    for (const marker of [
      'process.type === "renderer"',
      "process.contextIsolated",
      "process.sandboxed",
      "/^(https?:|about:)/",
      "browser-extension:forget-css",
      "browser-extension:css",
      "DOMContentLoaded",
      "requestIdleCallback",
      'item.origin === "user"',
      '"user-removal"',
      "webFrame.insertCSS(item.css, { cssOrigin: item.origin })",
    ]) expect(styles).toContain(marker)
  })

  test("pages and workers of the partition cannot draw over the app badge", async () => {
    const badge = await source("app-badge.js")

    expect(badge).toContain("setAppBadge")
    expect(badge).toContain("clearAppBadge")
    expect(badge).toContain("process.contextIsolated === false")
    expect(badge).toContain("contextBridge.executeInMainWorld")
  })

  test("stubs expose the reference namespace catalog, permission-gated", () => {
    // SAFETY: the stub only reads `extension.manifest`, which these test doubles provide.
    const manifest = (extension: { manifest: unknown }) => apiManifest(extension as Parameters<typeof apiManifest>[0])
    const stubs = createStubs({ manifest })
    const paths = stubs.namespaces.map((namespace) => namespace.path)

    expect(paths).toEqual([
      "privacy.network.networkPredictionEnabled",
      "privacy.network.webRTCIPHandlingPolicy",
      "privacy.services.alternateErrorPagesEnabled",
      "privacy.services.autofillAddressEnabled",
      "privacy.services.autofillCreditCardEnabled",
      "privacy.services.autofillEnabled",
      "privacy.services.passwordSavingEnabled",
      "privacy.services.safeBrowsingEnabled",
      "privacy.services.searchSuggestEnabled",
      "privacy.services.spellingServiceEnabled",
      "privacy.services.translationServiceEnabled",
      "privacy.websites.hyperlinkAuditingEnabled",
      "privacy.websites.referrersEnabled",
      "privacy.websites.thirdPartyCookiesAllowed",
      "privacy.websites.doNotTrackEnabled",
      "privacy.websites.protectedContentEnabled",
      "sidePanel",
      "fontSettings",
      "history",
      "bookmarks",
      "sessions",
      "search",
      "downloads",
      "identity",
      "commands",
      "extension",
    ])

    const byPath = new Map(stubs.namespaces.map((namespace) => [namespace.path, namespace]))
    expect(byPath.get("bookmarks")?.events).toEqual([
      "onCreated",
      "onRemoved",
      "onChanged",
      "onMoved",
      "onChildrenReordered",
      "onImportBegan",
      "onImportEnded",
    ])
    expect(byPath.get("downloads")?.events).toEqual(["onCreated", "onErased", "onChanged", "onDeterminingFilename"])
    expect(byPath.get("sessions")?.constants).toEqual({ MAX_SESSION_RESULTS: 25 })
    expect(byPath.get("sidePanel")?.permissions).toEqual(["sidePanel"])
    expect(byPath.get("extension")?.permissions).toBeUndefined()

    const withHistory = apiManifest({ manifest: { manifest_version: 3, permissions: ["history"] } })
    const withoutHistory = apiManifest({ manifest: { manifest_version: 3, permissions: ["storage"] } })
    expect(allowed(withHistory, namespaceOf(stubs.namespaces, "history.search"))).toBe(true)
    expect(allowed(withoutHistory, namespaceOf(stubs.namespaces, "history.search"))).toBe(false)
    expect(allowed(withoutHistory, namespaceOf(stubs.namespaces, "commands.getAll"))).toBe(true)
    expect(allowed(withoutHistory, namespaceOf(stubs.namespaces, "sidePanel.open"))).toBe(false)
  })

  test("stubs answer read APIs truthfully and refuse writes without a backend", async () => {
    // SAFETY: the stub only reads `extension.manifest`, which these test doubles provide.
    const manifest = (extension: { manifest: unknown }) => apiManifest(extension as Parameters<typeof apiManifest>[0])
    const stubs = createStubs({ manifest })
    const context = {
      extension: {
        id: "a".repeat(32),
        manifest: {
          manifest_version: 3,
          permissions: ["history", "commands", "identity"],
          commands: { open: { description: "Open" }, other: {} },
        },
      },
    }
    const run = async (name: string) => {
      const method = stubs.methods[name]
      if (!method) throw new Error(`missing ${name}`)
      // SAFETY: the test double supplies the extension fields the stub methods read.
      // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion -- see SAFETY above
      return await method(context as Parameters<typeof method>[0], [])
    }

    expect(await run("history.search")).toEqual([])
    expect(await run("bookmarks.getTree")).toEqual([{ id: "0", title: "", children: [] }])
    expect(await run("commands.getAll")).toEqual([
      { name: "open", description: "Open", shortcut: "" },
      { name: "other", description: "", shortcut: "" },
    ])
    expect(await run("identity.getRedirectURL")).toBe(`https://${"a".repeat(32)}.chromiumapp.org/`)
    expect(await run("privacy.network.networkPredictionEnabled.get")).toEqual({
      value: true,
      levelOfControl: "not_controllable",
    })
    // oxlint-disable-next-line typescript-eslint/await-thenable -- bun's expect().rejects is thenable at runtime.
    await expect(run("bookmarks.create")).rejects.toThrow("no bookmarks")
    // oxlint-disable-next-line typescript-eslint/await-thenable -- bun's expect().rejects is thenable at runtime.
    await expect(run("downloads.download")).rejects.toThrow("cannot download")
    // oxlint-disable-next-line typescript-eslint/await-thenable -- bun's expect().rejects is thenable at runtime.
    await expect(run("sidePanel.open")).rejects.toThrow("no side panel")
    // oxlint-disable-next-line typescript-eslint/await-thenable -- bun's expect().rejects is thenable at runtime.
    await expect(run("identity.getAuthToken")).rejects.toThrow("browser account")
  })
})
