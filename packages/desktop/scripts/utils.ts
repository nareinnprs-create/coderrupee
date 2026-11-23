import { $ } from "bun"
import { chmod, copyFile, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

// Pinned dev-channel CLI from npm @coderrupee/cli-*; dev machines can override
// with CODERRUPEE_CLI_VERSION when the pin has not been published yet.
const CLI_VERSION = Bun.env.CODERRUPEE_CLI_VERSION ?? "0.0.0-next-16350"

export type Channel = "dev" | "beta" | "prod"

export function resolveChannel(): Channel {
  const raw = Bun.env.CODERRUPEE_CHANNEL
  if (raw === "dev" || raw === "beta" || raw === "prod") return raw
  return "dev"
}

export const CLI_BINARIES: Array<{ rustTarget: string; package: string; os: string; cpu: string }> = [
  {
    rustTarget: "aarch64-apple-darwin",
    package: "@coderrupee/cli-darwin-arm64",
    os: "darwin",
    cpu: "arm64",
  },
  {
    rustTarget: "x86_64-apple-darwin",
    package: "@coderrupee/cli-darwin-x64-baseline",
    os: "darwin",
    cpu: "x64",
  },
  {
    rustTarget: "aarch64-pc-windows-msvc",
    package: "@coderrupee/cli-windows-arm64",
    os: "win32",
    cpu: "arm64",
  },
  {
    rustTarget: "x86_64-pc-windows-msvc",
    package: "@coderrupee/cli-windows-x64-baseline",
    os: "win32",
    cpu: "x64",
  },
  {
    rustTarget: "x86_64-unknown-linux-gnu",
    package: "@coderrupee/cli-linux-x64-baseline",
    os: "linux",
    cpu: "x64",
  },
  {
    rustTarget: "aarch64-unknown-linux-gnu",
    package: "@coderrupee/cli-linux-arm64",
    os: "linux",
    cpu: "arm64",
  },
]

export const RUST_TARGET = Bun.env.RUST_TARGET

function nativeTarget() {
  const { platform, arch } = process
  if (platform === "darwin") return arch === "arm64" ? "aarch64-apple-darwin" : "x86_64-apple-darwin"
  if (platform === "win32") return arch === "arm64" ? "aarch64-pc-windows-msvc" : "x86_64-pc-windows-msvc"
  if (platform === "linux") return arch === "arm64" ? "aarch64-unknown-linux-gnu" : "x86_64-unknown-linux-gnu"
  throw new Error(`Unsupported platform: ${platform}/${arch}`)
}

export function getCurrentCli(target = RUST_TARGET ?? nativeTarget()) {
  const binaryConfig = CLI_BINARIES.find((item) => item.rustTarget === target)
  if (!binaryConfig) throw new Error(`CLI configuration not available for target '${target}'`)

  return binaryConfig
}

export async function downloadCliToResources() {
  const cli = getCurrentCli()
  const version = CLI_VERSION
  const directory = await mkdtemp(join(tmpdir(), "coderrupee-cli-"))
  const dest = windowsify("resources/coderrupee-cli")
  try {
    await $`bun install --no-save --cwd ${directory} ${`${cli.package}@${version}`} ${`--os=${cli.os}`} ${`--cpu=${cli.cpu}`}`
    await copyFile(
      join(directory, "node_modules", cli.package, "bin", cli.os === "win32" ? "coderrupee2.exe" : "coderrupee2"),
      dest,
    )
  } catch (error) {
    // Dev convenience only (beta/prod bundles never ship the CLI): a missing or
    // unpublished pin must not block local dev or packaging.
    console.warn(
      `Skipping dev CLI download (${cli.package}@${version}); install it manually or set CODERRUPEE_CLI_VERSION to override. Reason: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
    return
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
  if (process.platform !== "win32") await chmod(dest, 0o755)
  if (process.platform === "win32" && process.env.GITHUB_ACTIONS === "true") {
    await $`pwsh -NoLogo -NoProfile -ExecutionPolicy Bypass -File ../../script/sign-windows.ps1 ${dest}`
  }
  if (process.platform === "darwin") await $`codesign --force --sign - ${dest}`

  console.log(`Copied ${cli.package}@${version} to ${dest}`)
}

export function windowsify(path: string) {
  if (path.endsWith(".exe")) return path
  return `${path}${process.platform === "win32" ? ".exe" : ""}`
}

// rtk-oss is the Apache-2.0 edition: the default `rtk` build links the BUSL-1.1 engine, which we must not ship.
const RTK_VERSION = Bun.env.CODERRUPEE_RTK_VERSION ?? "1.2.1"
const RTK_TARGETS: Record<string, string> = {
  "darwin-arm64": "aarch64-apple-darwin",
  "darwin-x64": "x86_64-apple-darwin",
  "win32-arm64": "aarch64-pc-windows-msvc",
  "win32-x64": "x86_64-pc-windows-msvc",
  "linux-arm64": "aarch64-unknown-linux-gnu",
  "linux-x64": "x86_64-unknown-linux-musl",
}

export function rtkAsset(platform = process.platform, arch = process.arch) {
  const target = RTK_TARGETS[`${platform}-${arch}`]
  if (!target) throw new Error(`No rtk-oss target for ${platform}-${arch}`)
  return `rtk-oss-${target}.${platform === "win32" ? "zip" : "tar.gz"}`
}

/**
 * Fetches the pinned rtk-oss build into `resources/`, verifying the published checksum. A failed
 * download is not fatal: the shell tool simply runs commands unwrapped when the binary is absent.
 */
export async function downloadRtkToResources() {
  const asset = rtkAsset()
  const base = `https://github.com/rtk-ai/rtk/releases/download/v${RTK_VERSION}`
  const directory = await mkdtemp(join(tmpdir(), "coderrupee-rtk-"))
  const dest = windowsify("resources/rtk")
  try {
    const archive = join(directory, asset)
    const response = await fetch(`${base}/${asset}`)
    if (!response.ok) throw new Error(`GET ${asset} -> ${response.status}`)
    await Bun.write(archive, response)

    const checksums = await fetch(`${base}/checksums.txt`).then((r) => (r.ok ? r.text() : ""))
    const expected = checksums
      .split("\n")
      .map((line) => line.trim().split(/\s+/))
      .find((parts) => parts[1] === asset || parts[1] === `*${asset}`)?.[0]
    if (!expected) throw new Error(`no checksum published for ${asset}`)
    const actual = new Bun.CryptoHasher("sha256").update(await Bun.file(archive).arrayBuffer()).digest("hex")
    if (actual !== expected) throw new Error(`checksum mismatch for ${asset}`)

    await $`tar -xf ${archive} -C ${directory}`.quiet()
    const extracted = join(directory, windowsify("rtk"))
    await copyFile(extracted, dest)
  } catch (error) {
    console.warn(
      `Skipping rtk-oss ${RTK_VERSION} (${asset}); shell commands will run unwrapped. Reason: ${
        error instanceof Error ? error.message : String(error)
      }`,
    )
    return
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
  if (process.platform !== "win32") await chmod(dest, 0o755)
  if (process.platform === "darwin") await $`codesign --force --sign - ${dest}`

  console.log(`Copied rtk-oss ${RTK_VERSION} to ${dest}`)
}
