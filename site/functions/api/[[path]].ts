/**
 * The CoderRupee control API: keys, spend and share links, guarded by one service token.
 *
 * Deployed as a Pages Function; the D1 database `coderrupee` is bound as `DB` and the shared secret as
 * `CODERRUPEE_SERVICE_TOKEN`. Owners are self-declared: the token is the gate, the label is attribution.
 */

type Env = { DB: D1Database; CODERRUPEE_SERVICE_TOKEN: string }

const ATTACH_TTL_MS = 12 * 60 * 60 * 1000
const ATTACH_MAX_TTL_MS = 24 * 60 * 60 * 1000

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } })

async function hash(key: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
}

function mint(prefix = "crk_") {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return `${prefix}${[...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("")}`
}

function bearer(request: Request) {
  const match = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")
  return match?.[1] ?? ""
}

function authorized(request: Request, env: Env) {
  const header = request.headers.get("authorization") ?? ""
  const expected = `Bearer ${env.CODERRUPEE_SERVICE_TOKEN ?? ""}`

  if (!env.CODERRUPEE_SERVICE_TOKEN || header.length !== expected.length) return false

  // Constant-time compare, so a wrong token cannot be recovered by timing.
  let mismatch = 0
  for (let index = 0; index < expected.length; index += 1) mismatch |= header.charCodeAt(index) ^ expected.charCodeAt(index)

  return mismatch === 0
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context
  const url = new URL(request.url)

  // Published artifacts are read-only by id and need no token; everything else does.
  const shared = url.pathname.match(/^\/a\/([A-Za-z0-9-]+)$/)
  if (shared && request.method === "GET") {
    const row = await env.DB.prepare("SELECT html FROM artifact WHERE id = ?").bind(shared[1]).first<{ html: string }>()

    if (!row) return new Response("Not found", { status: 404 })

    return new Response(row.html, {
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
    })
  }

  // Flags are readable without a token so every client can gate features; writes need the token.
  if (url.pathname === "/api/flags" && request.method === "GET") {
    const rows = await env.DB.prepare("SELECT name, enabled, updated_at FROM flag ORDER BY name").all<{
      name: string
      enabled: number
      updated_at: number
    }>()

    return json(
      {
        flags: Object.fromEntries(rows.results.map((row) => [row.name, row.enabled === 1])),
        updated_at: rows.results.reduce((latest, row) => Math.max(latest, row.updated_at), 0),
      },
      200,
      { "cache-control": "public, max-age=60" },
    )
  }

  // Attach clients present a short-lived per-user token; the server calls this to resolve the owner.
  if (url.pathname === "/api/attach/verify" && request.method === "GET") {
    const token = bearer(request)
    if (!token) return json({ error: "unauthorized" }, 401)

    const row = await env.DB.prepare(
      "SELECT owner, expires_at, revoked_at FROM attach_token WHERE hash = ?",
    )
      .bind(await hash(token))
      .first<{ owner: string; expires_at: number; revoked_at: number | null }>()

    if (!row || row.revoked_at || row.expires_at <= Date.now()) return json({ error: "unauthorized" }, 401)

    return json({ owner: row.owner })
  }

  if (!authorized(request, env)) return json({ error: "unauthorized" }, 401)

  const body =
    request.method === "POST" || request.method === "PUT"
      ? ((await request.json().catch(() => ({}))) as Record<string, any>)
      : {}

  const flag = url.pathname.match(/^\/api\/flags\/([A-Za-z0-9._-]+)$/)
  if (flag && request.method === "PUT") {
    if (typeof body.enabled !== "boolean") return json({ error: "enabled must be a boolean" }, 400)

    await env.DB.prepare(
      "INSERT INTO flag (name, enabled, updated_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at",
    )
      .bind(flag[1], body.enabled ? 1 : 0, Date.now())
      .run()

    return json({ name: flag[1], enabled: body.enabled })
  }

  if (url.pathname === "/api/crash" && request.method === "POST") {
    const kind = String(body.kind ?? "").trim()
    const message = String(body.message ?? "").trim()
    if (!kind || !message) return json({ error: "kind and message are required" }, 400)

    const id = crypto.randomUUID()
    await env.DB.prepare(
      "INSERT INTO crash (id, kind, message, stack, app_version, platform, owner, report, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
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
      .run()

    return json({ id })
  }

  if (url.pathname === "/api/crashes" && request.method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT id, kind, message, platform, app_version, owner, created_at FROM crash ORDER BY created_at DESC LIMIT 100",
    ).all()

    return json({ crashes: rows.results })
  }

  if (url.pathname === "/api/attach/token" && request.method === "POST") {
    const owner = String(body.owner ?? "").trim()
    if (!owner) return json({ error: "owner is required" }, 400)

    const requested = Number(body.ttlMs ?? ATTACH_TTL_MS)
    const ttl = Number.isFinite(requested) && requested > 0 ? Math.min(requested, ATTACH_MAX_TTL_MS) : ATTACH_TTL_MS
    const token = mint("cra_")
    const expiresAt = Date.now() + ttl

    await env.DB.prepare(
      "INSERT INTO attach_token (hash, owner, label, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
    )
      .bind(await hash(token), owner, body.label ? String(body.label) : null, Date.now(), expiresAt)
      .run()

    return json({ token, owner, expiresAt })
  }

  if (url.pathname === "/api/attach/revoke" && request.method === "POST") {
    const result = body.hash
      ? await env.DB.prepare("UPDATE attach_token SET revoked_at = ? WHERE hash = ? AND revoked_at IS NULL")
          .bind(Date.now(), String(body.hash))
          .run()
      : await env.DB.prepare("UPDATE attach_token SET revoked_at = ? WHERE owner = ? AND revoked_at IS NULL")
          .bind(Date.now(), String(body.owner ?? ""))
          .run()

    return json({ revoked: result.meta?.changes ?? 0 })
  }

  if (url.pathname === "/api/audit" && request.method === "POST") {
    const rows = Array.isArray(body.rows) ? body.rows : [body]
    const statement = env.DB.prepare(
      "INSERT INTO audit (id, session_id, owner, kind, detail, project, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )

    await env.DB.batch(
      rows
        .filter((row: Record<string, any>) => row.sessionID && row.owner && row.kind)
        .map((row: Record<string, any>) =>
          statement.bind(
            crypto.randomUUID(),
            String(row.sessionID),
            String(row.owner),
            String(row.kind),
            row.detail === undefined || row.detail === null ? null : String(row.detail).slice(0, 500),
            row.project === undefined || row.project === null ? null : String(row.project),
            Number(row.time ?? Date.now()),
          ),
        ),
    )

    return json({ rows: rows.length })
  }

  if (url.pathname === "/api/keys" && request.method === "POST") {
    const owner = String(body.owner ?? "").trim()
    if (!owner) return json({ error: "owner is required" }, 400)

    const key = mint()
    await env.DB.prepare("INSERT INTO api_key (hash, owner, label, created_at) VALUES (?, ?, ?, ?)")
      .bind(await hash(key), owner, body.label ? String(body.label) : null, Date.now())
      .run()

    return json({ key, owner, label: body.label ?? null })
  }

  if (url.pathname === "/api/keys" && request.method === "GET") {
    const rows = await env.DB.prepare("SELECT owner, label, created_at, revoked_at FROM api_key ORDER BY created_at DESC")
      .all()
    return json({ keys: rows.results })
  }

  if (url.pathname === "/api/keys/revoke" && request.method === "POST") {
    const result = body.hash
      ? await env.DB.prepare("UPDATE api_key SET revoked_at = ? WHERE hash = ? AND revoked_at IS NULL")
          .bind(Date.now(), String(body.hash))
          .run()
      : await env.DB.prepare("UPDATE api_key SET revoked_at = ? WHERE owner = ? AND revoked_at IS NULL")
          .bind(Date.now(), String(body.owner ?? ""))
          .run()

    return json({ revoked: result.meta?.changes ?? 0 })
  }

  if (url.pathname === "/api/spend" && request.method === "POST") {
    const rows = Array.isArray(body.rows) ? body.rows : []
    const statement = env.DB.prepare(
      `INSERT INTO spend_daily (day, project, model, owner, cost, cache_savings, input_tokens, output_tokens, cache_read, cache_write)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (day, project, model, owner) DO UPDATE SET
         cost = excluded.cost, cache_savings = excluded.cache_savings, input_tokens = excluded.input_tokens,
         output_tokens = excluded.output_tokens, cache_read = excluded.cache_read, cache_write = excluded.cache_write`,
    )

    await env.DB.batch(
      rows.map((row: Record<string, any>) =>
        statement.bind(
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
        ),
      ),
    )

    return json({ rows: rows.length })
  }

  if (url.pathname === "/api/spend" && request.method === "GET") {
    const since = url.searchParams.get("since") ?? "0000-00-00"
    const rows = await env.DB.prepare(
      `SELECT project, model, owner, SUM(cost) AS cost, SUM(cache_savings) AS cache_savings,
              SUM(input_tokens) AS input, SUM(output_tokens) AS output,
              SUM(cache_read) AS cache_read, SUM(cache_write) AS cache_write
       FROM spend_daily WHERE day >= ? GROUP BY project, model, owner ORDER BY cost DESC`,
    )
      .bind(since)
      .all()

    return json({ rows: rows.results })
  }

  if (url.pathname === "/api/share" && request.method === "POST") {
    const { title, project, url: link, owner } = body
    if (!link) return json({ error: "url is required" }, 400)

    const id = crypto.randomUUID()
    await env.DB.prepare("INSERT INTO share_link (id, title, project, url, owner, shared_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, String(title ?? link), String(project ?? ""), String(link), String(owner ?? "unknown"), Date.now())
      .run()

    return json({ id })
  }

  if (url.pathname === "/api/share" && request.method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT id, title, project, url, owner, shared_at FROM share_link WHERE revoked_at IS NULL ORDER BY shared_at DESC",
    ).all()
    return json({ sessions: rows.results })
  }

  if (url.pathname === "/api/share/revoke" && request.method === "POST") {
    const result = await env.DB.prepare("UPDATE share_link SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL")
      .bind(Date.now(), String(body.id ?? ""))
      .run()

    return json({ revoked: result.meta?.changes ?? 0 })
  }

  if (url.pathname === "/api/artifacts" && request.method === "POST") {
    const html = String(body.html ?? "")
    if (!html.trim()) return json({ error: "html is required" }, 400)

    const id = crypto.randomUUID()
    await env.DB.prepare("INSERT INTO artifact (id, title, html, owner, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, String(body.title ?? "Artifact"), html, String(body.owner ?? "unknown"), Date.now())
      .run()

    return json({ id, url: `${url.origin}/a/${id}` })
  }

  if (url.pathname === "/api/artifacts" && request.method === "GET") {
    const rows = await env.DB.prepare(
      "SELECT id, title, owner, created_at, length(html) AS bytes FROM artifact ORDER BY created_at DESC LIMIT 100",
    ).all()

    return json({ artifacts: rows.results })
  }

  return json({ error: "not found" }, 404)
}
