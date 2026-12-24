import { expect, test } from "bun:test"
import { existsSync } from "node:fs"
import path from "node:path"
import type { Configuration } from "electron-builder"

const legacyDesktopEntry = "resources/linux/coderrupee-desktop.desktop"
const installerNsh = "resources/windows/installer.nsh"
const rpmNoBuildIdLinksFpm = "--rpm-rpmbuild-define=_build_id_links none"
const hostNodePtyPackage = `@lydell/node-pty-${process.platform}-${process.arch}`

const packageJson = await Bun.file("package.json").json()
const optionalDependencies = packageJson.optionalDependencies as Record<string, string>
const nodePtyPackages = Object.keys(optionalDependencies).filter((name) => name.startsWith("@lydell/node-pty-"))
const parcelWatcherPackages = Object.keys(optionalDependencies).filter((name) => name.startsWith("@parcel/watcher-"))
const hostParcelWatcher =
  process.platform === "linux"
    ? `@parcel/watcher-linux-${process.arch}-glibc`
    : `@parcel/watcher-${process.platform}-${process.arch}`

const channels = [
  { channel: "dev", appId: "ai.coderrupee.desktop.dev" },
  { channel: "beta", appId: "ai.coderrupee.desktop.beta" },
  { channel: "prod", appId: "ai.coderrupee.desktop" },
] as const

const signingEnvNames = [
  "CODERRUPEE_UNSIGNED",
  "WIN_CSC_LINK",
  "CSC_LINK",
  "WIN_CSC_KEY_PASSWORD",
  "CSC_KEY_PASSWORD",
  "WINDOWS_CERTIFICATE_SUBJECT_NAME",
  "WINDOWS_CERTIFICATE_SHA1",
  "AZURE_TRUSTED_SIGNING_ENDPOINT",
  "AZURE_TRUSTED_SIGNING_ACCOUNT_NAME",
  "AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE",
] as const
let loadVersion = 0

async function load(channel: string, env: Partial<Record<(typeof signingEnvNames)[number], string>> = {}) {
  const previousChannel = process.env.CODERRUPEE_CHANNEL
  const previousEnv = Object.fromEntries(signingEnvNames.map((name) => [name, process.env[name]]))
  process.env.CODERRUPEE_CHANNEL = channel
  for (const name of signingEnvNames) delete process.env[name]
  for (const [name, value] of Object.entries(env)) if (value !== undefined) process.env[name] = value

  const module = await import(`./electron-builder.config.ts?channel=${channel}&signing=${loadVersion++}`)
  const config = module.default as Configuration

  if (previousChannel === undefined) delete process.env.CODERRUPEE_CHANNEL
  else process.env.CODERRUPEE_CHANNEL = previousChannel
  for (const name of signingEnvNames) {
    if (previousEnv[name] === undefined) delete process.env[name]
    else process.env[name] = previousEnv[name]
  }

  return config
}

for (const channel of channels) {
  test(`uses one Linux desktop identity for ${channel.channel}`, async () => {
    const config = await load(channel.channel)

    expect(config.appId).toBe(channel.appId)
    expect(config.extraMetadata?.desktopName).toBe(`${channel.appId}.desktop`)
    // The executable must never end in `.desktop`: libappimage resolves the
    // AppImage's desktop entry by globbing `*.desktop`, and an ELF matching
    // that glob breaks AppImageLauncher with "Malformed desktop entry".
    expect(config.linux?.executableName).toBe(channel.appId.replace(/\.desktop$/, ""))
    expect(config.linux?.desktop?.entry?.StartupWMClass).toBe(channel.appId)
    // The installed `.desktop` filename still derives from `desktopName` so
    // window association is unaffected by the executable rename above.
    expect(config.linux?.syncDesktopName).toBe(true)
    expect(config.deb?.fpm).toContainEqual(expect.stringContaining(`/usr/share/metainfo/${channel.appId}.metainfo.xml`))
    expect(config.rpm?.fpm).toContainEqual(expect.stringContaining(`/usr/share/metainfo/${channel.appId}.metainfo.xml`))
  })

  test(`keeps RPM build-id links out of ${channel.channel}`, async () => {
    const config = await load(channel.channel)

    // fpm rejects flags after the first src=dest mapping, so the flag must come first.
    expect(config.rpm?.fpm?.[0]).toBe(rpmNoBuildIdLinksFpm)
    expect(config.deb?.fpm).not.toContain(rpmNoBuildIdLinksFpm)
  })
}

for (const channel of ["beta", "prod"] as const) {
  test(`publishes ${channel} auto-updates to the CoderRupee GitHub release feed`, async () => {
    const config = await load(channel)

    expect(config.publish).toEqual({
      provider: "github",
      owner: "nareinnprs-create",
      repo: "coderrupee",
      channel: "latest",
    })
  })
}

test("does not configure a publish feed for dev builds", async () => {
  const config = await load("dev")

  expect(config.publish).toBeUndefined()
})

test("keeps a hidden prod launcher for old Linux pins", async () => {
  const config = await load("prod")

  expect(
    config.deb?.fpm?.some((entry) =>
      entry.endsWith("coderrupee-desktop.desktop=/usr/share/applications/coderrupee-desktop.desktop"),
    ),
  ).toBe(true)
  expect(
    config.rpm?.fpm?.some((entry) =>
      entry.endsWith("coderrupee-desktop.desktop=/usr/share/applications/coderrupee-desktop.desktop"),
    ),
  ).toBe(true)

  const desktop = await Bun.file(legacyDesktopEntry).text()
  expect(desktop).toContain("Exec=/opt/CoderRupee/ai.coderrupee.desktop %U")
  expect(desktop).toContain("Icon=ai.coderrupee.desktop")
  expect(desktop).toContain("StartupWMClass=ai.coderrupee.desktop")
  expect(desktop).toContain("NoDisplay=true")
})

test("prunes declarations, maps, platform binaries, and browser bundles from the asar", async () => {
  const config = await load("dev")

  // One exclusion per node-pty variant except the one electron-vite externalized
  // for this build host, which out/main actually imports.
  const nodePtyExcludes = config.files?.filter(
    (pattern) => typeof pattern === "string" && pattern.startsWith("!**/node_modules/@lydell/node-pty-"),
  )
  expect(nodePtyExcludes).toHaveLength(nodePtyPackages.length - 1)
  expect(nodePtyExcludes).not.toContain(`!**/node_modules/${hostNodePtyPackage}{,/**/*}`)

  // Same for @parcel/watcher platform variants: keep only the host build.
  const parcelExcludes = config.files?.filter(
    (pattern) => typeof pattern === "string" && pattern.startsWith("!**/node_modules/@parcel/watcher-"),
  )
  expect(parcelExcludes).toHaveLength(parcelWatcherPackages.length - 1)
  expect(parcelExcludes).not.toContain(`!**/node_modules/${hostParcelWatcher}{,/**/*}`)

  for (const pattern of [
    "!out/**/*.map",
    "!**/*.map",
    "!**/node_modules/@zip.js/zip.js/dist{,/**/*}",
    "!**/node_modules/**/*.d.{ts,cts,mts}",
    "!**/node_modules/**/*.{js,cjs,mjs}.map",
    "!**/node_modules/ajv/lib{,/**/*}",
    "!**/node_modules/ajv-formats/src{,/**/*}",
    "!**/node_modules/js-yaml/bin{,/**/*}",
  ]) {
    expect(config.files).toContain(pattern)
  }
})

test("does not reference the removed native extraResources", async () => {
  const config = await load("dev")

  expect(
    config.extraResources?.some(
      (entry) => typeof entry === "object" && "from" in entry && String(entry.from).startsWith("native/"),
    ),
  ).toBe(false)
})

test("copies the CoderRupee icons beside the packaged app for tray, badge, and notifications", async () => {
  const config = await load("dev")

  expect(config.extraResources).toContainEqual({
    from: "resources/icons",
    to: "icons",
    filter: ["**/*", "!android{,/**/*}", "!ios{,/**/*}"],
  })
  expect(config.win?.icon).toBe("resources/icons/icon.ico")
  expect(config.nsis?.installerIcon).toBe("resources/icons/icon.ico")
  expect(config.mac?.icon).toBe("resources/icons/icon.icns")
})

for (const channel of channels) {
  test(`packages the repo legal notices in resources for ${channel.channel}`, async () => {
    const config = await load(channel.channel)
    const rootDir = path.resolve(import.meta.dir, "../..")
    const notices = ["THIRD_PARTY_NOTICES.md", "THIRDPARTY_LICENSES.txt"]
    const entry = { from: rootDir, to: "", filter: notices }

    expect(config.extraResources).toContainEqual(entry)
    for (const name of notices) expect(existsSync(path.join(rootDir, name))).toBe(true)
  })
}

test("verifies downloaded Windows updates only for signed builds", async () => {
  expect((await load("prod")).win?.verifyUpdateCodeSignature).toBe(true)
  expect((await load("prod", { CODERRUPEE_UNSIGNED: "1" })).win?.verifyUpdateCodeSignature).toBe(false)
})

test("wires the Windows installer hook", async () => {
  const config = await load("dev")

  expect(config.nsis?.include).toContain("resources")
  expect(config.nsis?.include).toContain("installer.nsh")
  expect(await Bun.file(installerNsh).exists()).toBe(true)

  const hook = await Bun.file(installerNsh).text()
  expect(hook).toContain("coderrupee.exe")
  expect(hook).toContain("coderrupee-cli.exe")
  expect(hook).toContain("customInit")
  expect(hook).toContain("customUnInit")
  // Install manifest in the real install root.
  expect(hook).toContain("customInstall")
  expect(hook).toContain("installer-helper.ps1")
  expect(hook).toContain('-Action manifest -Root "$INSTDIR"')
  // ARP uninstall entry carries the install root for Windows and inventory tools.
  expect(hook).toContain('WriteRegStr SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" InstallLocation "$INSTDIR"')
  // Uninstall cleanup: appdata, updater cache, and PATH shim, but only for real uninstalls.
  expect(hook).toContain("customUnInstall")
  expect(hook).toContain("${ifNot} ${isUpdated}")
  expect(hook).toContain('RMDir /r "$APPDATA\\${APP_ID}"')
  expect(hook).toContain('RMDir /r "$APPDATA\\ai.coderrupee.desktop.dev"')
  expect(hook).toContain('RMDir /r "$LOCALAPPDATA\\@coderrupeedesktop-updater"')
  expect(hook).toContain("-Action cleanup")
  // Session/config directories stay untouched.
  expect(hook).not.toContain(".config\\coderrupee")
  expect(hook).not.toContain(".local\\share\\coderrupee")

  const helper = await Bun.file("resources/windows/installer-helper.ps1").text()
  expect(helper).toContain('Join-Path $Root "install.json"')
  expect(helper).toContain("root     = $Root")
  expect(helper).toContain("DoNotExpandEnvironmentNames")
  expect(helper).toContain("$DevBinDir")
  expect(hook).toContain('-DevBinDir "$APPDATA\\ai.coderrupee.desktop.dev\\bin"')
})

test("aligns the desktop package version with OpenCode Desktop 2.6.7", () => {
  expect(packageJson.version).toBe("2.6.7")
})

test("puts coderrupee-cli.version beside the executable when present", async () => {
  const config = await load("prod")
  const hasVersionFile = existsSync("resources/coderrupee-cli.version")
  const entry = { from: "resources/", to: "", filter: ["coderrupee-cli.version"] }

  if (hasVersionFile) expect(config.extraFiles).toContainEqual(entry)
  else expect(config.extraFiles ?? []).not.toContainEqual(entry)
})

test("declares macOS TCC usage strings", async () => {
  const config = await load("dev")
  const extendInfo = config.mac?.extendInfo as Record<string, string>

  expect(extendInfo.NSMicrophoneUsageDescription).toContain("microphone access")
  expect(extendInfo.NSDocumentsFolderUsageDescription).toContain("CoderRupee")
  expect(extendInfo.NSDesktopFolderUsageDescription).toContain("CoderRupee")
  expect(extendInfo.NSDownloadsFolderUsageDescription).toContain("CoderRupee")
  expect(extendInfo.NSNetworkVolumesUsageDescription).toContain("CoderRupee")
  expect(extendInfo.NSRemovableVolumesUsageDescription).toContain("CoderRupee")
})

test("bundles the CLI outside the dev app archive", async () => {
  const config = await load("dev")

  expect(config.files).toContain("!resources/coderrupee-cli*")
  expect(config.extraResources).toContainEqual({
    from: "resources/",
    to: "",
    filter: ["coderrupee-cli*"],
  })
})

const cliArtifact = existsSync("resources/coderrupee-cli.exe") || existsSync("resources/coderrupee-cli")

for (const channel of ["beta", "prod"] as const) {
  test(`bundles the CLI in ${channel} builds only when the artifact is present`, async () => {
    const config = await load(channel)
    const entry = { from: "resources/", to: "", filter: ["coderrupee-cli*"] }

    if (cliArtifact) expect(config.extraResources).toContainEqual(entry)
    else expect(config.extraResources).not.toContainEqual(entry)
  })
}

test("signs Windows with an env-provided PFX through signtool", async () => {
  const config = await load("prod", { CSC_LINK: "/tmp/code-signing.pfx", CSC_KEY_PASSWORD: "secret" })

  expect(config.win?.signExecutable).toBeUndefined()
  expect(config.win?.signtoolOptions?.sign).toBeUndefined()
  expect(config.win?.signtoolOptions?.certificateSubjectName).toBeUndefined()
  expect(config.win?.signtoolOptions?.certificateSha1).toBeUndefined()
  expect(config.win?.signtoolOptions?.signingHashAlgorithms).toEqual(["sha256"])
})

test("reads Windows certificate subject name and SHA1 from env", async () => {
  const config = await load("prod", {
    WINDOWS_CERTIFICATE_SUBJECT_NAME: "Opraiz Technology Pvt Ltd",
    WINDOWS_CERTIFICATE_SHA1: "AABBCC",
  })

  expect(config.win?.signExecutable).toBeUndefined()
  expect(config.win?.signtoolOptions?.certificateSubjectName).toBe("Opraiz Technology Pvt Ltd")
  expect(config.win?.signtoolOptions?.certificateSha1).toBe("AABBCC")
  expect(config.win?.signtoolOptions?.sign).toBeUndefined()
  expect(config.win?.signtoolOptions?.signingHashAlgorithms).toEqual(["sha256"])
})

test("uses the Azure Trusted Signing hook when Azure env is complete", async () => {
  const config = await load("prod", {
    AZURE_TRUSTED_SIGNING_ENDPOINT: "https://eus.codesigning.azure.net",
    AZURE_TRUSTED_SIGNING_ACCOUNT_NAME: "account",
    AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE: "profile",
  })

  expect(config.win?.signExecutable).toBeUndefined()
  expect(typeof config.win?.signtoolOptions?.sign).toBe("function")
  expect(config.win?.signtoolOptions?.certificateSubjectName).toBeUndefined()
  expect(config.win?.signtoolOptions?.signingHashAlgorithms).toEqual(["sha256"])
})

test("does not enable Windows signing from partial signing env", async () => {
  const config = await load("prod", { AZURE_TRUSTED_SIGNING_ENDPOINT: "https://eus.codesigning.azure.net" })

  expect(config.win?.signExecutable).toBe(false)
})

test("disables macOS signing and notarization when unsigned", async () => {
  const config = await load("prod", { CODERRUPEE_UNSIGNED: "1" })

  expect(config.mac?.notarize).toBe(false)
  expect(config.mac?.identity).toBeNull()
  expect(config.dmg?.sign).toBe(false)
  expect(config.win?.signExecutable).toBe(false)
})

test("enables macOS signing and notarization for signed builds", async () => {
  const config = await load("prod")

  expect(config.mac?.notarize).toBe(true)
  expect(config.mac?.identity).toBeUndefined()
  expect(config.dmg?.sign).toBe(true)
})
