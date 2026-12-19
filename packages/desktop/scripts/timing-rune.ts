#!/usr/bin/env bun
// Launch-to-interactive probe for the Rune-engine OpenCode build (no CDP): spawn the exe with
// an isolated profile (APPDATA/LOCALAPPDATA in a temp dir, so the user's running instance and
// its single-instance lock are untouched) plus a Rune inspect pipe, then poll the element tree
// until the root is mounted, text (labels) is rendered, the first-launch splash is gone, and
// the page is not fatal. Also records first paint (root + labels, splash may still be up).
// Usage: bun ./scripts/timing-rune.ts <exe> [runs]
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import net from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"

const exe = process.argv[2]
const runs = Number(process.argv[3] ?? 3)
if (!exe) throw new Error("usage: bun ./scripts/timing-rune.ts <exe> [runs]")
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type TreeResult = {
  frame: number
  revision: number
  idle: boolean
  tree?: { elements?: { path?: string; key?: string; label?: string }[] }
}

function rpc(pipe: string, method: string, params: Record<string, unknown> = {}) {
  return new Promise<TreeResult>((resolve, reject) => {
    const socket = net.createConnection(pipe)
    const timer = setTimeout(() => {
      socket.destroy()
      reject(new Error(`${method} timed out`))
    }, 3000)
    let buf = ""
    socket.on("connect", () => socket.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) + "\n"))
    socket.on("data", (chunk) => {
      buf += chunk.toString()
      for (const line of buf.split("\n")) {
        if (!line.trim()) continue
        try {
          const msg = JSON.parse(line)
          if (msg.id !== 1) continue
          clearTimeout(timer)
          socket.end()
          if (msg.error) reject(new Error(msg.error.message ?? "rpc error"))
          else resolve(msg.result)
          return
        } catch {}
      }
    })
    socket.on("error", (err) => {
      clearTimeout(timer)
      reject(err)
    })
  })
}

const samples: { interactive: number; firstPaint: number }[] = []
for (let run = 1; run <= runs; run++) {
  const dir = mkdtempSync(path.join(tmpdir(), "coderrupee-timing-rune-"))
  mkdirSync(path.join(dir, "Roaming"))
  mkdirSync(path.join(dir, "Local"))
  const pipe = `\\\\.\\pipe\\coderrupee-timing-${process.pid}-${Date.now()}-${run}`
  const started = performance.now()
  const child = Bun.spawn([exe, "--inspect-socket", pipe, "--inspect-background"], {
    env: { ...process.env, APPDATA: path.join(dir, "Roaming"), LOCALAPPDATA: path.join(dir, "Local") },
    stdout: "ignore",
    stderr: "ignore",
  })
  let firstPaint: number | undefined
  let interactive: number | undefined
  let last = ""
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    const state = await rpc(pipe, "tree").catch(() => undefined)
    const elements = state?.tree?.elements ?? []
    if (state && elements.length > 0) {
      const root = elements.some((item) => item.path === "rune-frame" || item.key === "rune-frame")
      const labels = elements.filter((item) => typeof item.label === "string" && item.label.trim().length > 0)
      const splash = elements.some((item) => item.key === "first-launch-splash")
      const fatal = labels.some((item) => /something went wrong/i.test(item.label ?? ""))
      const elapsed = Math.round(performance.now() - started)
      const signature = `root=${root} labels=${labels.length} splash=${splash} fatal=${fatal}`
      if (process.env.TIMING_DEBUG && signature !== last) console.log(`  t=${elapsed}ms ${signature}`)
      last = signature
      if (fatal) throw new Error(`fatal renderer state on run ${run}`)
      if (root && labels.length > 0 && firstPaint === undefined) firstPaint = elapsed
      if (root && labels.length > 0 && !splash) {
        interactive = elapsed
        break
      }
    }
    await sleep(50)
  }
  if (interactive === undefined) {
    child.kill()
    throw new Error(`run ${run}: app never became interactive`)
  }
  samples.push({ interactive, firstPaint: firstPaint ?? interactive })
  console.log(`run ${run}: ${interactive}ms (first paint ${firstPaint}ms)`)
  await rpc(pipe, "quit").catch(() => undefined)
  await sleep(500)
  child.kill()
  await sleep(300)
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {}
}

const sorted = samples.map((sample) => sample.interactive).sort((a, b) => a - b)
const median = sorted[Math.floor(sorted.length / 2)]
const firstPaintMedian = samples.map((sample) => sample.firstPaint).sort((a, b) => a - b)[Math.floor(samples.length / 2)]
console.log(
  `${path.basename(exe)}: interactive samples=[${sorted.join(", ")}] median=${median}ms; first-paint median=${firstPaintMedian}ms`,
)
