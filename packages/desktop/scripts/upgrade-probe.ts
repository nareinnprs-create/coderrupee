// Launch the installed app against the REAL userData and report interactive/fatal state.
const exe = process.argv[2]
if (!exe) throw new Error("usage: bun upgrade-probe.ts <exe>")
const port = 9544
const t0 = Date.now()
const child = Bun.spawn([exe, `--remote-debugging-port=${port}`, "--disable-gpu"], { stdout: "ignore", stderr: "ignore" })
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
      reject(new Error("timeout"))
    }, 5000)
    socket.onopen = () =>
      socket.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true } }))
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data))
      if (message.id !== 1) return
      clearTimeout(timer)
      socket.close()
      resolve(message.result?.result?.value ?? "")
    }
    socket.onerror = () => {
      clearTimeout(timer)
      reject(new Error("ws"))
    }
  })
}

const probe = `JSON.stringify({
  nodes: document.getElementById("root")?.childElementCount ?? -1,
  text: (document.body?.innerText ?? "").length,
  fatal: /something went wrong/i.test(document.body?.innerText ?? ""),
})`

let wsUrl: string | undefined
let result = "never interactive"
const deadline = Date.now() + 120_000
while (Date.now() < deadline) {
  wsUrl ??= await target()
  if (wsUrl) {
    const state = await evaluate(wsUrl, probe).catch(() => "")
    if (state.startsWith("{")) {
      const value = JSON.parse(state) as { nodes: number; text: number; fatal: boolean }
      if (value.fatal) {
        result = `FATAL PAGE (${Date.now() - t0}ms)`
        break
      }
      if (value.nodes > 0 && value.text > 0) {
        result = `INTERACTIVE in ${Date.now() - t0}ms state=${state}`
        break
      }
    }
  }
  await sleep(100)
}
console.log(result)
if (wsUrl) {
  const socket = new WebSocket(wsUrl)
  socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: "Browser.close" }))
  await sleep(800)
}
child.kill()
