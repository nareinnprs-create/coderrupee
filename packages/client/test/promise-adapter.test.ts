import { expect, test } from "bun:test"
import { OpenCode } from "../src/promise/index.js"

type Request = { readonly method: string; readonly url: URL; readonly body: unknown }

function client(responses: Array<() => Response>) {
  const requests: Request[] = []
  const api = OpenCode.make({
    baseUrl: "http://localhost:4096",
    fetch: (async (input, init) => {
      const url = new URL(input instanceof Request ? input.url : String(input))
      requests.push({
        method: init?.method ?? "GET",
        url,
        body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      })
      const next = responses.shift()
      if (!next) throw new Error(`Unexpected request: ${init?.method} ${url}`)
      return next()
    }) as typeof fetch,
  })
  return { api, requests }
}

const location = { directory: "/repo" }
const located = (data: unknown) =>
  Response.json({
    location: { directory: "/repo", project: { id: "project", directory: "/repo" } },
    data,
  })

test("key connect sends the current key body without a legacy answer", async () => {
  const { api, requests } = client([() => new Response(null, { status: 204 })])

  await api.integration.connect.key({ integrationID: "coderrupee", location, key: "sk-test" })

  expect(requests).toHaveLength(1)
  expect(requests[0]?.method).toBe("POST")
  expect(requests[0]?.url.pathname).toBe("/api/integration/coderrupee/connect/key")
  expect(requests[0]?.url.searchParams.get("location[directory]")).toBe("/repo")
  expect(requests[0]?.body).toEqual({ key: "sk-test" })
})

test("OAuth start sends prompt inputs and polling uses the attempt endpoint", async () => {
  const { api, requests } = client([
    () =>
      located({
        attemptID: "con_1",
        url: "https://auth.example.test/con_1",
        instructions: "",
        mode: "code",
        time: { created: 1, expires: 2 },
      }),
    () => located({ status: "pending", time: { created: 1, expires: 2 } }),
    () => new Response(null, { status: 204 }),
    () => new Response(null, { status: 204 }),
  ])

  const started = await api.integrations.connectOauth({
    integrationID: "github-copilot",
    methodID: "device",
    inputs: { deploymentType: "enterprise", enterpriseUrl: "company.ghe.com" },
    location,
  })
  expect(started.data.attemptID).toBe("con_1")
  expect(requests[0]?.method).toBe("POST")
  expect(requests[0]?.url.pathname).toBe("/api/integration/github-copilot/connect/oauth")
  expect(requests[0]?.body).toEqual({
    methodID: "device",
    inputs: { deploymentType: "enterprise", enterpriseUrl: "company.ghe.com" },
  })

  const status = await api.integrations.attemptStatus({ attemptID: "con_1", location })
  expect(status.data.status).toBe("pending")
  expect(requests[1]?.method).toBe("GET")
  expect(requests[1]?.url.pathname).toBe("/api/integration/attempt/con_1")

  await api.integrations.attemptComplete({ attemptID: "con_1", location, code: "123456" })
  expect(requests[2]?.method).toBe("POST")
  expect(requests[2]?.url.pathname).toBe("/api/integration/attempt/con_1/complete")
  expect(requests[2]?.body).toEqual({ code: "123456" })

  await api.integrations.attemptCancel({ attemptID: "con_1", location })
  expect(requests[3]?.method).toBe("DELETE")
  expect(requests[3]?.url.pathname).toBe("/api/integration/attempt/con_1")
})

test("legacy integration aliases translate to current endpoints and external is a no-op", async () => {
  const { api, requests } = client([
    () => located({ status: "complete", time: { created: 1, expires: 2 } }),
    () => new Response(null, { status: 204 }),
  ])

  await api.integration.oauth.status({ integrationID: "coderrupee", attemptID: "con_1", location })
  expect(requests[0]?.method).toBe("GET")
  expect(requests[0]?.url.pathname).toBe("/api/integration/attempt/con_1")

  await api.integration.oauth.complete({ integrationID: "coderrupee", attemptID: "con_1", location, code: "123" })
  expect(requests[1]?.method).toBe("POST")
  expect(requests[1]?.url.pathname).toBe("/api/integration/attempt/con_1/complete")

  const before = requests.length
  await api.integration.connect.external({ integrationID: "example", methodID: "external", location })
  expect(requests).toHaveLength(before)
})
