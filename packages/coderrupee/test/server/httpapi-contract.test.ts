import { describe, expect, test } from "bun:test"
import { ClientApi } from "../../../client/src/contract"
import { OpenApi } from "effect/http-api"
import { PublicApi } from "@/server/routes/instance/httpapi/public"

type Spec = { paths: Record<string, Record<string, unknown>> }

function routes(api: unknown) {
  const spec = OpenApi.fromApi(api as never) as Spec
  return new Set(
    Object.entries(spec.paths).flatMap(([path, item]) =>
      Object.keys(item).map((method) => `${method.toUpperCase()} ${path.replace(/\{[^}]+\}/g, "{}")}`),
    ),
  )
}

// The generated client is the public contract: anything it exposes has to be served,
// otherwise a UI panel calls a route that answers 401 and degrades silently. This is the
// check that was missing when /api/project, /api/vcs, /api/info and the session inbox
// were all "built" but never served.
describe("v2 API contract", () => {
  // Composing the OpenAPI document is the expensive part, so this gets more than the 5s default.
  test("every /api route the generated client exposes is served", () => {
    const client = routes(ClientApi)
    const server = routes(PublicApi)
    const missing = [...client].filter((route) => route.includes(" /api/") && !server.has(route)).sort()

    expect(missing).toEqual([])
  }, 60_000)
})
