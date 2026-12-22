/** The CoderRupee control API client shared by the CLI commands that talk to it. */

const baseUrl = () => process.env.CODERRUPEE_API_URL ?? "https://coderrupee.opraiz.com"

export function serviceToken() {
  const token = process.env.CODERRUPEE_SERVICE_TOKEN
  if (!token) throw new Error("CODERRUPEE_SERVICE_TOKEN is not set; set it to the control plane service token")
  return token
}

/** Who the recorded numbers belong to. Self-declared: the token is the gate, this is attribution. */
export function owner(explicit?: string) {
  const value = explicit ?? process.env.CODERRUPEE_OWNER ?? process.env.EMAIL
  if (!value) throw new Error("Pass --owner <email> or set CODERRUPEE_OWNER")
  return value
}

export async function call(path: string, init: { method?: string; body?: unknown } = {}) {
  const base = baseUrl()
  const token = serviceToken()
  let response: Response
  try {
    response = await fetch(`${base}${path}`, {
      method: init.method ?? "GET",
      headers: {
        authorization: `Bearer ${token}`,
        ...(init.body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch (error) {
    throw new Error(`Could not reach ${base}${path}: ${error instanceof Error ? error.message : String(error)}`)
  }
  const text = await response.text()
  let body: unknown
  try {
    body = text ? JSON.parse(text) : {}
  } catch {
    const preview = text.replace(/\s+/g, " ").slice(0, 120)
    throw new Error(
      `${path}: expected JSON from ${base}, got HTTP ${response.status} ${response.headers.get("content-type") ?? "unknown content-type"}${preview ? `: ${preview}` : ""}`,
    )
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error(`${path}: expected a JSON object from ${base}`)
  }

  if (!response.ok) throw new Error(`${path}: ${response.status} ${JSON.stringify(body)}`)

  return body as Record<string, any>
}
