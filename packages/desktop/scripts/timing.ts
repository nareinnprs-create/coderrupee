#!/usr/bin/env bun
// D3 launch-to-interactive probe: spawn a packaged desktop app with the CDP port, measure
// spawn -> first interactive paint (root mounted, text rendered, no fatal page), then close.
// Usage: bun ./scripts/timing.ts <exe> [runs]
// Extra exe args (e.g. an upstream build that needs its own flags): TIMING_EXE_ARGS="--foo bar"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const exe = process.argv[2]
const runs = Number(process.argv[3] ?? 3)
if (!exe) throw new Error("usage: bun ./scripts/timing.ts <exe> [runs]")
const extraArgs = (process.env.TIMING_EXE_ARGS ?? "").split(/\s+/).filter(Boolean)
const debug = !!process.env.TIMING_DEBUG

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function target(port: number) {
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
      socket.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true } }))
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data))
      if (message.id !== 1) return
      clearTimeout(timer)
      socket.close()
      if (message.error) return reject(new Error(message.error.message))
      resolve(message.result?.result?.value ?? "")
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

const interactive = `(() => {
  const root = document.getElementById("root")
  const text = document.body?.innerText ?? ""
  return JSON.stringify({
    nodes: root?.childElementCount ?? -1,
    text: text.length,
    fatal: /something went wrong/i.test(text),
  })
})()`

const samples: number[] = []
for (let run = 1; run <= runs; run++) {
  const userData = mkdtempSync(path.join(tmpdir(), "coderrupee-timing-"))
  const port = 9100 + Math.floor(Math.random() * 800)
  const started = performance.now()
  const child = Bun.spawn(
    [exe, `--remote-debugging-port=${port}`, `--user-data-dir=${userData}`, "--disable-gpu", ...extraArgs],
    {
      stdout: "ignore",
      stderr: "ignore",
    },
  )
  let ready = false
  let wsUrl: string | undefined
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    wsUrl ??= await target(port)
    if (wsUrl) {
      const state = await evaluate(wsUrl, interactive).catch(() => "")
      if (state.startsWith("{")) {
        const value = JSON.parse(state) as { nodes: number; text: number; fatal: boolean }
        if (debug) console.log(`  t=${Math.round(performance.now() - started)}ms state=${state}`)
        if (value.fatal) throw new Error(`fatal renderer state on run ${run}`)
        if (value.nodes > 0 && value.text > 0) {
          ready = true
          break
        }
      } else if (debug && state) console.log(`  t=${Math.round(performance.now() - started)}ms eval=${state.slice(0, 200)}`)
    }
    await sleep(100)
  }
  const elapsed = Math.round(performance.now() - started)
  if (!ready) {
    child.kill()
    throw new Error(`run ${run}: app never became interactive (${elapsed}ms)`)
  }
  samples.push(elapsed)
  console.log(`run ${run}: ${elapsed}ms`)
  if (wsUrl) await close(wsUrl)
  await sleep(500)
  child.kill()
  try {
    rmSync(userData, { recursive: true, force: true })
  } catch {}
}

samples.sort((a, b) => a - b)
const median = samples[Math.floor(samples.length / 2)]
console.log(`${path.basename(exe)}: samples=[${samples.join(", ")}] median=${median}ms`)
