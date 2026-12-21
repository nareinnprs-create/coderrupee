import { afterAll, describe, expect, setDefaultTimeout, test } from "bun:test"
import { mkdtemp, rm } from "fs/promises"
import fs from "fs"
import os from "os"
import path from "path"

setDefaultTimeout(60_000)

const script = path.resolve(import.meta.dir, "../install")
const root = await mkdtemp(path.join(os.tmpdir(), "coderrupee-install-test-"))
afterAll(() => rm(root, { recursive: true, force: true }))

// Prefer a native POSIX shell on Windows: C:\Windows\System32\bash.exe is the WSL launcher.
function findBash() {
  if (process.platform !== "win32") return Bun.which("bash") ?? "bash"
  const candidates = [
    process.env.CODERRUPEE_TEST_BASH,
    "C:\\Program Files\\Git\\usr\\bin\\bash.exe",
    "C:\\msys64\\usr\\bin\\bash.exe",
    process.env.USERPROFILE ? path.join(process.env.USERPROFILE, "msys64", "usr", "bin", "bash.exe") : null,
  ].filter((candidate): candidate is string => Boolean(candidate))
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? "bash"
}

const bash = findBash()
const posix = (value: string) =>
  process.platform === "win32"
    ? value.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_, drive: string) => `/${drive.toLowerCase()}`)
    : value

const bin = path.join(root, "bin")
const bashDir = process.platform === "win32" ? path.dirname(bash) : null

function env(extra: Record<string, string> = {}) {
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined || key.toLowerCase() === "path") continue
    result[key] = value
  }
  if (process.platform === "win32" && bashDir) {
    result.Path = [bin, bashDir, path.join(bashDir, "..", "..", "bin")].join(";")
  } else {
    result.PATH = `${bin}:/usr/bin:/bin`
  }
  return { ...result, ...extra }
}

function bashSync(command: string, extra: Record<string, string> = {}) {
  const proc = Bun.spawnSync([bash, "-c", command], { env: env(extra), stdout: "pipe", stderr: "pipe" })
  if (proc.exitCode !== 0) throw new Error(proc.stderr.toString() || proc.stdout.toString())
}

// Stands in for curl: answers the npm registry, the GitHub release list, and release downloads.
// HEAD requests for a release asset report ASSET_STATUS (200 by default).
const curl = `#!/usr/bin/env bash
echo "$*" >> "$CURL_LOG"
out=""
url=""
head=false
while [ $# -gt 0 ]; do
  case "$1" in
    -o) out="$2"; shift 2 ;;
    -w|--max-time) shift 2 ;;
    -I|-sI|-sIL) head=true; shift ;;
    -*) shift ;;
    *) url="$1"; shift ;;
  esac
done
case "$url" in
  https://registry.npmjs.org/coderrupee-ai/latest) [ -n "$NPM_BODY" ] || exit 22; printf '%s' "$NPM_BODY" ;;
  https://api.github.com/repos/nareinnprs-create/coderrupee/releases*) printf '%s' "$GITHUB_BODY" ;;
  https://api.github.com/repos/coderrupee/coderrupee/releases*) printf '%s' "$GITHUB_BODY" ;;
  https://github.com/nareinnprs-create/coderrupee/releases/download/*|https://github.com/coderrupee/coderrupee/releases/download/*)
    if [ "$head" = true ]; then printf '%s' "\${ASSET_STATUS:-200}"; else cp "$ARCHIVE" "$out"; fi ;;
  *) exit 22 ;;
esac
`

// The installer selects its release asset by uname. Keep the test on the POSIX archive path.
const uname = `#!/usr/bin/env bash
case "$1" in
  -m) echo x86_64 ;;
  *) echo Linux ;;
esac
`

await Bun.write(path.join(bin, "curl"), curl)
await Bun.write(path.join(bin, "uname"), uname)
bashSync(`chmod +x "${posix(path.join(bin, "curl"))}" "${posix(path.join(bin, "uname"))}"`)

const archive = path.join(root, "coderrupee.tar.gz")
const payload = path.join(root, "payload")
await Bun.write(path.join(payload, "coderrupee"), "#!/bin/sh\necho installed\n")
bashSync(`tar -czf "${posix(archive)}" -C "${posix(payload)}" coderrupee`)

let run = 0
async function install(input: { env?: Record<string, string>; args?: string[] }) {
  const home = path.join(root, `home-${run++}`)
  const log = path.join(home, "curl.log")
  await Bun.write(log, "")
  const proc = Bun.spawn([bash, posix(script), "--no-modify-path", ...(input.args ?? [])], {
    env: env({
      HOME: posix(home),
      SHELL: "/bin/bash",
      TMPDIR: posix(home),
      CURL_LOG: posix(log),
      ARCHIVE: posix(archive),
      ...input.env,
    }),
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return {
    code,
    output: stdout + stderr,
    curl: (await Bun.file(log).text()).trim().split("\n").filter(Boolean),
    installed: await Bun.file(path.join(home, ".coderrupee", "bin", "coderrupee")).exists(),
  }
}

describe("install script", () => {
  test("installs an explicit CoderRupee 1.x version", async () => {
    const result = await install({ env: { VERSION: "1.18.35" } })
    expect(result.code).toBe(0)
    expect(result.installed).toBe(true)
    expect(result.curl.at(-1)).toContain("releases/download/v1.18.35/")
  })

  test("reads the version from npm", async () => {
    const result = await install({
      env: { NPM_BODY: '{"name":"coderrupee-ai","_npmVersion":"11.0.0","version":"1.19.2"}' },
    })
    expect(result.code).toBe(0)
    expect(result.output).toContain("version: \x1b[0m1.19.2")
    expect(result.curl.some((line) => line.includes("api.github.com"))).toBe(false)
    expect(result.curl.at(-1)).toContain("releases/download/v1.19.2/")
  })

  test("falls back to the newest 1.x GitHub release when npm fails", async () => {
    const result = await install({
      env: { GITHUB_BODY: '[{"tag_name": "v2.0.28"},{"tag_name": "v1.19.0"},{"tag_name": "v1.18.35"}]' },
    })
    expect(result.code).toBe(0)
    expect(result.curl.some((line) => line.includes("releases/latest"))).toBe(false)
    expect(result.curl.at(-1)).toContain("releases/download/v1.19.0/")
  })

  test(
    "falls back to GitHub while the npm version's release is still publishing",
    async () => {
      const result = await install({
        env: { NPM_BODY: '{"version":"1.19.2"}', ASSET_STATUS: "404", GITHUB_BODY: '[{"tag_name": "v1.19.1"}]' },
      })
      expect(result.code).toBe(0)
      expect(result.curl.at(-1)).toContain("releases/download/v1.19.1/")
    },
  )

  test("ignores a non-1.x version from npm", async () => {
    const result = await install({
      env: { NPM_BODY: '{"version":"2.0.27"}', GITHUB_BODY: '[{"tag_name": "v1.19.0"}]' },
    })
    expect(result.code).toBe(0)
    expect(result.curl.at(-1)).toContain("releases/download/v1.19.0/")
  })

  test("reports a missing explicit release", async () => {
    const result = await install({ env: { VERSION: "1.19.9", ASSET_STATUS: "404" } })
    expect(result.code).toBe(1)
    expect(result.output).toContain("Release v1.19.9 not found")
    expect(result.installed).toBe(false)
  })
})
