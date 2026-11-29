/**
 * Published artifacts: `/a/<id>` serves the stored HTML. Public and read-only by design — the id is the secret, so it
 * is a UUID rather than a guessable slug.
 */

type Env = { DB: D1Database }

export const onRequest: PagesFunction<Env> = async (context) => {
  const id = new URL(context.request.url).pathname.split("/").filter(Boolean)[1] ?? ""

  if (!/^[A-Za-z0-9-]+$/.test(id)) return new Response("Not found", { status: 404 })

  const row = await context.env.DB.prepare("SELECT html FROM artifact WHERE id = ?")
    .bind(id)
    .first<{ html: string }>()

  if (!row) return new Response("Not found", { status: 404 })

  return new Response(row.html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
  })
}
