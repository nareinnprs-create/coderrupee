#!/usr/bin/env bun
// Per-platform smoke: launch the packaged desktop app, assert the renderer boots and paints, then exit.
// Uses the Electron remote-debugging port directly so it needs no extra dependency.
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const dist = path.resolve(import.meta.dir, "../dist")
// Dev/beta builds ship a channel-suffixed executable ("CoderRupee Dev.exe"), so fall back to a scan.
function scan() {
  for (const entry of readdirSync(dist).filter((name) => name.endsWith("unpacked"))) {
    const dir = path.join(dist, entry)
    const exe = readdirSync(dir).find((name) => name.endsWith(".exe"))
    if (exe) return path.join(dir, exe)
  }
  return undefined
}

const candidates: Record<string, string[]> = {
  win32: ["win-unpacked/CoderRupee.exe", "win-arm64-unpacked/CoderRupee.exe"],
  darwin: [
    "mac/CoderRupee.app/Contents/MacOS/CoderRupee",
    "mac-arm64/CoderRupee.app/Contents/MacOS/CoderRupee",
    "mac-x64/CoderRupee.app/Contents/MacOS/CoderRupee",
  ],
  linux: ["linux-unpacked/ai.coderrupee", "linux-arm64-unpacked/ai.coderrupee"],
}
const exe =
  process.argv[2] ??
  (candidates[process.platform] ?? []).map((name) => path.join(dist, name)).find(existsSync) ??
  scan()

if (!exe) throw new Error(`No packaged app found for ${process.platform}-${process.arch} under ${dist}`)

// shortcut: a cross-compiled artifact cannot run on this host (the Windows arm64 build is produced on an x64
// runner), so it is only smoke-tested where a native host exists. Add an arm64 Windows runner to cover it.
const targetArch = /arm64/.test(exe) ? "arm64" : "x64"
if (targetArch !== process.arch) {
  console.log(`smoke skipped: ${targetArch} build on ${process.arch} host (${exe})`)
  process.exit(0)
}

const userData = mkdtempSync(path.join(tmpdir(), "coderrupee-smoke-"))
const port = 9000 + Math.floor(Math.random() * 1000)
const child = Bun.spawn(
  [
    exe,
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userData}`,
    "--disable-gpu",
    ...(process.platform === "linux" ? ["--no-sandbox"] : []),
  ],
  { stdout: "inherit", stderr: "inherit" },
)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function target() {
  const response = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1000) }).catch(
    () => undefined,
  )
  if (!response?.ok) return undefined
  const targets = (await response.json()) as { type: string; webSocketDebuggerUrl?: string }[]
  return targets.find((item) => item.type === "page" && item.webSocketDebuggerUrl)?.webSocketDebuggerUrl
}

function evaluate(wsUrl: string, expression: string) {
  return new Promise<string>((resolve, reject) => {
    const socket = new WebSocket(wsUrl)
    const timer = setTimeout(() => {
      socket.close()
      reject(new Error("CDP evaluate timed out"))
    }, 5000)
    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          id: 1,
          method: "Runtime.evaluate",
          params: { expression, returnByValue: true, awaitPromise: true },
        }),
      )
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data))
      if (message.id !== 1) return
      clearTimeout(timer)
      socket.close()
      if (message.error) return reject(new Error(message.error.message))
      resolve(String(message.result?.result?.value ?? ""))
    }
    socket.onerror = () => {
      clearTimeout(timer)
      reject(new Error("CDP socket error"))
    }
  })
}

function close(wsUrl: string) {
  return new Promise<void>((resolve) => {
    const socket = new WebSocket(wsUrl)
    socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: "Browser.close" }))
    socket.onclose = () => resolve()
    socket.onerror = () => resolve()
    setTimeout(() => resolve(), 5000)
  })
}

const state = `JSON.stringify({
  theme: document.documentElement.dataset.theme ?? null,
  scheme: document.documentElement.dataset.colorScheme ?? null,
  nodes: document.getElementById("root")?.childElementCount ?? -1,
  text: (document.body?.innerText ?? "").length,
  splash: Boolean(document.querySelector('[data-testid="first-launch-splash"]')),
  fatal: /something went wrong/i.test(document.body?.innerText ?? ""),
  detail: (document.body?.innerText ?? "").slice(0, 600),
})`

try {
  const deadline = Date.now() + 90_000
  let wsUrl: string | undefined
  let last = ""
  while (Date.now() < deadline) {
    wsUrl ??= await target()
    if (wsUrl) {
      last = await evaluate(wsUrl, state).catch((error: Error) => error.message)
      if (last.startsWith("{")) {
        const value = JSON.parse(last) as { theme?: string; scheme?: string; nodes: number; text: number; splash: boolean; fatal: boolean; detail: string }
        if (value.fatal) throw new Error(`Renderer reported a fatal error state: ${value.detail}`)
        if (value.theme && value.scheme && value.nodes > 0 && value.text > 20 && !value.splash) {
          const pending = await evaluate(wsUrl, "window.api.isFirstLaunchOnboardingPending()").catch(() => "true")
          if (pending === "false") {
            console.log(`smoke passed: ${process.platform}-${process.arch} ${exe} (${value.nodes} root nodes)`)
            process.exitCode = 0
            break
          }
        }
      }
    }
    await sleep(500)
  }
  if (process.exitCode !== 0) throw new Error(`Renderer never painted. Last probe: ${last || "(none)"}`)
} finally {
  const version = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1000) })
    .then((response) => response.json() as Promise<{ webSocketDebuggerUrl?: string }>)
    .catch(() => undefined)
  if (version?.webSocketDebuggerUrl) await close(version.webSocketDebuggerUrl)
  const exited = await Promise.race([child.exited.then(() => true), sleep(5000).then(() => false)])
  if (!exited) child.kill(9)
  rmSync(userData, { recursive: true, force: true })
}
