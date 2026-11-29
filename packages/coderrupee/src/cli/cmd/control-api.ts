/** The CoderRupee control API client shared by the CLI commands that talk to it. */

const BASE = process.env.CODERRUPEE_API_URL ?? "https://coderrupee.opraiz.com"

export function serviceToken() {
  const token = process.env.CODERRUPEE_SERVICE_TOKEN
  if (!token) throw new Error("CODERRUPEE_SERVICE_TOKEN is not set; ask the founder for the team token")
  return token
}

/** Who the recorded numbers belong to. Self-declared: the token is the gate, this is attribution. */
export function owner(explicit?: string) {
  const value = explicit ?? process.env.CODERRUPEE_OWNER ?? process.env.EMAIL
  if (!value) throw new Error("Pass --owner <email> or set CODERRUPEE_OWNER")
  return value
}

export async function call(path: string, init: { method?: string; body?: unknown } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      authorization: `Bearer ${serviceToken()}`,
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  const body = await response.json().catch(() => ({}))

  if (!response.ok) throw new Error(`${path}: ${response.status} ${JSON.stringify(body)}`)

  return body as Record<string, any>
}
