/**
 * Local/self-hosted control plane: the same HTTP API as `site/functions/api/[[path]].ts`, backed by SQLite.
 *
 * Run with `coderrupee control-plane` and point clients at it with `CODERRUPEE_API_URL`. It also serves the legacy
 * share snapshot endpoints (`/api/share` with `{ sessionID }`, `/api/share/:id/sync`, `/api/share/:id/data`) so a
 * local `enterprise.url` / `CODERRUPEE_SHARE_URL` share server works without cloud storage.
 */
import { Database as SQLite } from "bun:sqlite"
import { createHash, randomBytes, randomUUID } from "node:crypto"
import { mkdirSync } from "node:fs"
import path from "node:path"

const ATTACH_TTL_MS = 12 * 60 * 60 * 1000
const ATTACH_MAX_TTL_MS = 24 * 60 * 60 * 1000

// Mirrors site/functions/schema.sql; `share_snapshot` is local-only session-share data.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS api_key (
  hash TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  label TEXT,
  created_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE TABLE IF NOT EXISTS spend_daily (
  day TEXT NOT NULL,
  project TEXT NOT NULL,
  model TEXT NOT NULL,
  owner TEXT NOT NULL,
  cost REAL NOT NULL DEFAULT 0,
  cache_savings REAL NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_read INTEGER NOT NULL DEFAULT 0,
  cache_write INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, project, model, owner)
);
CREATE TABLE IF NOT EXISTS share_link (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  project TEXT NOT NULL,
  url TEXT NOT NULL,
  owner TEXT NOT NULL,
  shared_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE TABLE IF NOT EXISTS share_snapshot (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  secret TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS artifact (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  html TEXT NOT NULL,
  owner TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS flag (
  name TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS crash (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  message TEXT NOT NULL,
  stack TEXT,
  app_version TEXT,
  platform TEXT,
  owner TEXT,
  report TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS crash_created_at ON crash (created_at DESC);
CREATE TABLE IF NOT EXISTS attach_token (
  hash TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  label TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS attach_token_owner_idx ON attach_token (owner);
CREATE TABLE IF NOT EXISTS audit (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  owner TEXT NOT NULL,
  kind TEXT NOT NULL,
  detail TEXT,
  project TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_created_at_idx ON audit (created_at);
CREATE INDEX IF NOT EXISTS audit_session_idx ON audit (session_id);
CREATE INDEX IF NOT EXISTS audit_owner_idx ON audit (owner);
`

const SPEND_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>CoderRupee - team spend</title>
<style>
body{font:14px/1.6 system-ui,sans-serif;margin:0;padding:40px 24px;background:#0e0f13;color:#e8e9ee}
main{max-width:860px;margin:0 auto}
h1{font-size:20px;margin:0 0 4px}
p{color:#8b8f9a;margin:0 0 16px}
form{display:flex;gap:8px;margin:0 0 24px}
input{flex:1;padding:8px 10px;border-radius:6px;border:1px solid #23252c;background:#16181f;color:inherit}
button{padding:8px 14px;border-radius:6px;border:1px solid #2f3440;background:#1d2029;color:inherit;cursor:pointer}
table{width:100%;border-collapse:collapse}
th,td{text-align:right;padding:6px 8px;border-bottom:1px solid #23252c;font-variant-numeric:tabular-nums}
th:first-child,td:first-child{text-align:left}
th{color:#8b8f9a;font-weight:500}
.status{color:#8b8f9a}
</style>
</head>
<body>
<main>
<h1>Team spend</h1>
<p>Paste the service token once; it stays in this browser. Push numbers with <code>coderrupee stats --push</code>.</p>
<form id="token">
<input id="secret" type="password" placeholder="CODERRUPEE_SERVICE_TOKEN" autocomplete="off" />
<button type="submit">Load</button>
</form>
<div id="out" class="status">No data loaded.</div>
</main>
<script type="module">
const KEY = "coderrupee.spend.token"
const out = document.getElementById("out")
const form = document.getElementById("token")
const secret = document.getElementById("secret")
secret.value = localStorage.getItem(KEY) || ""
const cell = (tag, text) => {
  const el = document.createElement(tag)
  el.textContent = text == null ? "" : text
  return el
}
const money = (value) => "$" + Number(value || 0).toFixed(2)
const render = (rows) => {
  out.className = ""
  out.replaceChildren()
  if (rows.length === 0) { out.textContent = "Nothing pushed yet."; return }
  const table = document.createElement("table")
  const head = document.createElement("tr")
  for (const label of ["Project", "Model", "Owner", "Cost", "Cache saved", "Input", "Output"]) head.append(cell("th", label))
  table.append(head)
  for (const row of rows) {
    const tr = document.createElement("tr")
    tr.append(cell("td", row.project), cell("td", row.model), cell("td", row.owner), cell("td", money(row.cost)),
      cell("td", money(row.cache_savings)), cell("td", Number(row.input || 0).toLocaleString()),
      cell("td", Number(row.output || 0).toLocaleString()))
    table.append(tr)
  }
  out.append(table)
}
const load = async () => {
  const token = localStorage.getItem(KEY)
  if (!token) return
  out.textContent = "Loading."
  try {
    const response = await fetch("/api/spend", { headers: { authorization: "Bearer " + token }, cache: "no-store" })
    if (!response.ok) throw new Error(String(response.status))
    const body = await response.json()
    render(Array.isArray(body.rows) ? body.rows : [])
  } catch (error) {
    out.className = "status"
    out.textContent = "Could not load: " + error.message
  }
}
form.addEventListener("submit", (event) => {
  event.preventDefault()
  localStorage.setItem(KEY, secret.value.trim())
  void load()
})
void load()
</script>
</body>
</html>`

type ShareItem = { type: string; data: any }

export type ControlPlaneOptions = {
  dbPath?: string
  serviceToken?: string
}

export type ControlPlane = {
  fetch: (request: Request) => Promise<Response>
  close: () => void
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } })

function hash(key: string) {
  return createHash("sha256").update(key).digest("hex")
}

function mint(prefix = "crk_") {
  return `${prefix}${randomBytes(24).toString("hex")}`
}

function bearer(request: Request) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")
  return match?.[1] ?? ""
}

function authorized(request: Request, serviceToken: string) {
  const header = request.headers.get("authorization") ?? ""
  const expected = `Bearer ${serviceToken}`
  if (header.length !== expected.length) return false
  let mismatch = 0
  for (let index = 0; index < expected.length; index += 1) mismatch |= header.charCodeAt(index) ^ expected.charCodeAt(index)
  return mismatch === 0
}

function shareKey(item: ShareItem) {
  switch (item.type) {
    case "session":
      return "session"
    case "message":
      return `message/${item.data.id}`
    case "part":
      return `part/${item.data.messageID}/${item.data.id}`
    case "session_diff":
      return "session_diff"
    case "model":
      return "model"
    default:
      return `${item.type}/${JSON.stringify(item.data)}`
  }
}

function mergeShareData(...lists: ShareItem[][]) {
  const map = new Map<string, ShareItem>()
  for (const list of lists) {
    for (const item of list) {
      if (!item || typeof item.type !== "string" || item.data === undefined) continue
      map.set(shareKey(item), item)
    }
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, item]) => item)
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!)
}

function parseShareData(value: string): ShareItem[] {
  const parsed = JSON.parse(value)
  return Array.isArray(parsed) ? parsed : []
}

function readShareData(value: string): ShareItem[] {
  try {
    return parseShareData(value)
  } catch {
    return []
  }
}

function renderSharePage(data: ShareItem[]) {
  const session = data.find((item) => item.type === "session")?.data
  const title = escapeHtml(String(session?.title ?? "Shared session"))
  const text = data
    .filter((item) => item.type === "part" && item.data?.type === "text" && typeof item.data.text === "string")
    .map((item) => `<p>${escapeHtml(item.data.text)}</p>`)
    .join("")
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>body{font:14px/1.6 system-ui,sans-serif;margin:0;padding:40px 24px;background:#0e0f13;color:#e8e9ee}main{max-width:760px;margin:0 auto}h1{font-size:20px}p{white-space:pre-wrap}</style>
</head><body><main><h1>${title}</h1>${text || "<p>No messages.</p>"}</main></body></html>`
}

export function openControlPlane(options: ControlPlaneOptions = {}): ControlPlane {
  const serviceToken = options.serviceToken ?? process.env.CODERRUPEE_SERVICE_TOKEN
  if (!serviceToken) {
    throw new Error(
      "CODERRUPEE_SERVICE_TOKEN is not set; set it to the control-plane service token or pass --token",
    )
  }

  const dbPath = options.dbPath ?? ":memory:"
  if (dbPath !== ":memory:") mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true })
  const db = new SQLite(dbPath)
  db.exec(SCHEMA)

  const fetch = async (request: Request): Promise<Response> => {
    const url = new URL(request.url)
    const method = request.method

    // Public: published artifacts, share pages, the spend page and remote flags.
    const artifactMatch = url.pathname.match(/^\/a\/([A-Za-z0-9-]+)$/)
    if (artifactMatch && method === "GET") {
      const row = db.query("SELECT html FROM artifact WHERE id = ?").get(artifactMatch[1]) as { html: string } | null
      if (!row) return new Response("Not found", { status: 404 })
      return new Response(row.html, {
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
      })
    }

    const sharePage = url.pathname.match(/^\/share\/([A-Za-z0-9-]+)$/)
    if (sharePage && method === "GET") {
      const row = db.query("SELECT data FROM share_snapshot WHERE id = ?").get(sharePage[1]) as { data: string } | null
      if (!row) return new Response("Not found", { status: 404 })
      return new Response(renderSharePage(readShareData(row.data)), {
        headers: { "content-type": "text/html; charset=utf-8" },
      })
    }

    if (url.pathname === "/spend" && method === "GET") {
      return new Response(SPEND_HTML, { headers: { "content-type": "text/html; charset=utf-8" } })
    }

    if (url.pathname === "/api/flags" && method === "GET") {
      const rows = db.query("SELECT name, enabled, updated_at FROM flag ORDER BY name").all() as {
        name: string
        enabled: number
        updated_at: number
      }[]
      return json(
        {
          flags: Object.fromEntries(rows.map((row) => [row.name, row.enabled === 1])),
          updated_at: rows.reduce((latest, row) => Math.max(latest, row.updated_at), 0),
        },
        200,
        { "cache-control": "public, max-age=60" },
      )
    }

    if (url.pathname === "/api/attach/verify" && method === "GET") {
      const token = bearer(request)
      if (!token) return json({ error: "unauthorized" }, 401)
      const row = db
        .query("SELECT owner, expires_at, revoked_at FROM attach_token WHERE hash = ?")
        .get(hash(token)) as { owner: string; expires_at: number; revoked_at: number | null } | null
      if (!row || row.revoked_at || row.expires_at <= Date.now()) return json({ error: "unauthorized" }, 401)
      return json({ owner: row.owner })
    }

    const raw =
      method === "POST" || method === "PUT" || method === "DELETE"
        ? await request.json().catch(() => ({}))
        : {}
    const body = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, any>) : {}

    // Legacy share server routes are public like the enterprise server: the secret gates writes.
    if (url.pathname === "/api/share" && method === "POST" && body.sessionID && !body.url) {
      const id = randomUUID()
      const secret = randomUUID()
      db.query("INSERT INTO share_snapshot (id, session_id, secret, data, created_at) VALUES (?, ?, ?, ?, ?)").run(
        id,
        String(body.sessionID),
        secret,
        "[]",
        Date.now(),
      )
      return json({ id, secret, url: `${url.origin}/share/${id}` })
    }

    const shareSync = url.pathname.match(/^\/api\/share\/([^/]+)\/sync$/)
    if (shareSync && method === "POST") {
      const row = db.query("SELECT secret, data FROM share_snapshot WHERE id = ?").get(shareSync[1]) as {
        secret: string
        data: string
      } | null
      if (!row) return json({ error: "share not found" }, 404)
      if (row.secret !== body.secret) return json({ error: "invalid secret" }, 403)
      const incoming = Array.isArray(body.data) ? (body.data as ShareItem[]) : []
      const merged = mergeShareData(readShareData(row.data), incoming)
      db.query("UPDATE share_snapshot SET data = ? WHERE id = ?").run(JSON.stringify(merged), shareSync[1])
      return json({})
    }

    const shareData = url.pathname.match(/^\/api\/share\/([^/]+)\/data$/)
    if (shareData && method === "GET") {
      const row = db.query("SELECT data FROM share_snapshot WHERE id = ?").get(shareData[1]) as { data: string } | null
      return json(row ? readShareData(row.data) : [])
    }

    const shareRemove = url.pathname.match(/^\/api\/share\/([^/]+)$/)
    if (shareRemove && method === "DELETE") {
      const row = db.query("SELECT secret FROM share_snapshot WHERE id = ?").get(shareRemove[1]) as {
        secret: string
      } | null
      if (!row) return json({ error: "share not found" }, 404)
      if (row.secret !== body.secret) return json({ error: "invalid secret" }, 403)
      db.query("DELETE FROM share_snapshot WHERE id = ?").run(shareRemove[1])
      return json({})
    }

    if (!authorized(request, serviceToken)) return json({ error: "unauthorized" }, 401)

    const flag = url.pathname.match(/^\/api\/flags\/([A-Za-z0-9._-]+)$/)
    if (flag && method === "PUT") {
      if (typeof body.enabled !== "boolean") return json({ error: "enabled must be a boolean" }, 400)
      db.query(
        "INSERT INTO flag (name, enabled, updated_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at",
      ).run(flag[1], body.enabled ? 1 : 0, Date.now())
      return json({ name: flag[1], enabled: body.enabled })
    }

    if (url.pathname === "/api/crash" && method === "POST") {
      const kind = String(body.kind ?? "").trim()
      const message = String(body.message ?? "").trim()
      if (!kind || !message) return json({ error: "kind and message are required" }, 400)
      const id = randomUUID()
      db.query(
        "INSERT INTO crash (id, kind, message, stack, app_version, platform, owner, report, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).run(
        id,
        kind,
        message.slice(0, 2000),
        body.stack ? String(body.stack).slice(0, 20000) : null,
        body.app_version ? String(body.app_version) : null,
        body.platform ? String(body.platform) : null,
        body.owner ? String(body.owner) : null,
        JSON.stringify(body),
        Date.now(),
      )
      return json({ id })
    }

    if (url.pathname === "/api/crashes" && method === "GET") {
      const rows = db
        .query(
          "SELECT id, kind, message, platform, app_version, owner, created_at FROM crash ORDER BY created_at DESC LIMIT 100",
        )
        .all()
      return json({ crashes: rows })
    }

    if (url.pathname === "/api/attach/token" && method === "POST") {
      const owner = String(body.owner ?? "").trim()
      if (!owner) return json({ error: "owner is required" }, 400)
      const requested = Number(body.ttlMs ?? ATTACH_TTL_MS)
      const ttl = Number.isFinite(requested) && requested > 0 ? Math.min(requested, ATTACH_MAX_TTL_MS) : ATTACH_TTL_MS
      const token = mint("cra_")
      const expiresAt = Date.now() + ttl
      db.query(
        "INSERT INTO attach_token (hash, owner, label, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
      ).run(hash(token), owner, body.label ? String(body.label) : null, Date.now(), expiresAt)
      return json({ token, owner, expiresAt })
    }

    if (url.pathname === "/api/attach/revoke" && method === "POST") {
      const result = body.hash
        ? db
            .query("UPDATE attach_token SET revoked_at = ? WHERE hash = ? AND revoked_at IS NULL")
            .run(Date.now(), String(body.hash))
        : db
            .query("UPDATE attach_token SET revoked_at = ? WHERE owner = ? AND revoked_at IS NULL")
            .run(Date.now(), String(body.owner ?? ""))
      return json({ revoked: result.changes })
    }

    if (url.pathname === "/api/audit" && method === "POST") {
      const rows = Array.isArray(body.rows) ? body.rows : [body]
      const statement = db.query(
        "INSERT INTO audit (id, session_id, owner, kind, detail, project, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      for (const row of rows as Record<string, any>[]) {
        if (!row?.sessionID || !row.owner || !row.kind) continue
        statement.run(
          randomUUID(),
          String(row.sessionID),
          String(row.owner),
          String(row.kind),
          row.detail === undefined || row.detail === null ? null : String(row.detail).slice(0, 500),
          row.project === undefined || row.project === null ? null : String(row.project),
          Number(row.time ?? Date.now()),
        )
      }
      return json({ rows: rows.length })
    }

    if (url.pathname === "/api/keys" && method === "POST") {
      const owner = String(body.owner ?? "").trim()
      if (!owner) return json({ error: "owner is required" }, 400)
      const key = mint()
      db.query("INSERT INTO api_key (hash, owner, label, created_at) VALUES (?, ?, ?, ?)").run(
        hash(key),
        owner,
        body.label ? String(body.label) : null,
        Date.now(),
      )
      return json({ key, owner, label: body.label ?? null })
    }

    if (url.pathname === "/api/keys" && method === "GET") {
      const rows = db.query("SELECT owner, label, created_at, revoked_at FROM api_key ORDER BY created_at DESC").all()
      return json({ keys: rows })
    }

    if (url.pathname === "/api/keys/revoke" && method === "POST") {
      const result = body.hash
        ? db.query("UPDATE api_key SET revoked_at = ? WHERE hash = ? AND revoked_at IS NULL").run(Date.now(), String(body.hash))
        : db
            .query("UPDATE api_key SET revoked_at = ? WHERE owner = ? AND revoked_at IS NULL")
            .run(Date.now(), String(body.owner ?? ""))
      return json({ revoked: result.changes })
    }

    if (url.pathname === "/api/spend" && method === "POST") {
      const rows = Array.isArray(body.rows) ? (body.rows as Record<string, any>[]) : []
      const statement = db.query(
        `INSERT INTO spend_daily (day, project, model, owner, cost, cache_savings, input_tokens, output_tokens, cache_read, cache_write)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (day, project, model, owner) DO UPDATE SET
           cost = excluded.cost, cache_savings = excluded.cache_savings, input_tokens = excluded.input_tokens,
           output_tokens = excluded.output_tokens, cache_read = excluded.cache_read, cache_write = excluded.cache_write`,
      )
      for (const row of rows) {
        statement.run(
          String(row.day),
          String(row.project),
          String(row.model),
          String(row.owner ?? "unknown"),
          Number(row.cost ?? 0),
          Number(row.cacheSavings ?? 0),
          Number(row.input ?? 0),
          Number(row.output ?? 0),
          Number(row.cacheRead ?? 0),
          Number(row.cacheWrite ?? 0),
        )
      }
      return json({ rows: rows.length })
    }

    if (url.pathname === "/api/spend" && method === "GET") {
      const since = url.searchParams.get("since") ?? "0000-00-00"
      const rows = db
        .query(
          `SELECT project, model, owner, SUM(cost) AS cost, SUM(cache_savings) AS cache_savings,
                  SUM(input_tokens) AS input, SUM(output_tokens) AS output,
                  SUM(cache_read) AS cache_read, SUM(cache_write) AS cache_write
           FROM spend_daily WHERE day >= ? GROUP BY project, model, owner ORDER BY cost DESC`,
        )
        .all(since)
      return json({ rows })
    }

    if (url.pathname === "/api/share" && method === "POST") {
      if (body.url) {
        const id = randomUUID()
        db.query("INSERT INTO share_link (id, title, project, url, owner, shared_at) VALUES (?, ?, ?, ?, ?, ?)").run(
          id,
          String(body.title ?? body.url),
          String(body.project ?? ""),
          String(body.url),
          String(body.owner ?? "unknown"),
          Date.now(),
        )
        return json({ id })
      }
      return json({ error: "url is required" }, 400)
    }

    if (url.pathname === "/api/share" && method === "GET") {
      const rows = db
        .query("SELECT id, title, project, url, owner, shared_at FROM share_link WHERE revoked_at IS NULL ORDER BY shared_at DESC")
        .all()
      return json({ sessions: rows })
    }

    if (url.pathname === "/api/share/revoke" && method === "POST") {
      const result = db
        .query("UPDATE share_link SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL")
        .run(Date.now(), String(body.id ?? ""))
      return json({ revoked: result.changes })
    }

    if (url.pathname === "/api/artifacts" && method === "POST") {
      const html = String(body.html ?? "")
      if (!html.trim()) return json({ error: "html is required" }, 400)
      const id = randomUUID()
      db.query("INSERT INTO artifact (id, title, html, owner, created_at) VALUES (?, ?, ?, ?, ?)").run(
        id,
        String(body.title ?? "Artifact"),
        html,
        String(body.owner ?? "unknown"),
        Date.now(),
      )
      return json({ id, url: `${url.origin}/a/${id}` })
    }

    if (url.pathname === "/api/artifacts" && method === "GET") {
      const rows = db
        .query("SELECT id, title, owner, created_at, length(html) AS bytes FROM artifact ORDER BY created_at DESC LIMIT 100")
        .all()
      return json({ artifacts: rows })
    }

    return json({ error: "not found" }, 404)
  }

  return { fetch, close: () => db.close() }
}

export function startControlPlane(
  options: ControlPlaneOptions & { port?: number; hostname?: string } = {},
) {
  const plane = openControlPlane(options)
  const hostname = options.hostname ?? "127.0.0.1"
  const server = Bun.serve({
    hostname,
    port: options.port ?? 7777,
    fetch: plane.fetch,
  })
  return {
    ...plane,
    server,
    url: `http://${hostname}:${server.port}`,
    stop: () => {
      server.stop(true)
      plane.close()
    },
  }
}
