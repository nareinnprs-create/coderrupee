import { expect, test } from "bun:test"
import { createRoot } from "solid-js"
import { createData } from "../src/solid/data.js"

test("integration location resource aliases the requested and canonical locations", async () => {
  const api = () =>
    ({
      integration: {
        list: async () => ({
          location: { directory: "/canonical", project: { id: "p", directory: "/canonical" } },
          data: [],
        }),
      },
    }) as never

  const root = createRoot((dispose) => {
    const data = createData({
      api,
      directory: "/alias",
      event: { on: () => () => {}, listen: () => () => {} },
    })
    return { data, dispose }
  })

  await root.data.location.integration.sync({ directory: "/alias" })
  expect(root.data.location.integration.list({ directory: "/alias" })).toEqual([])
  expect(root.data.location.integration.list({ directory: "/canonical" })).toEqual([])
  root.dispose()
})

test("catalog.updated invalidates and reloads provider, model and integration catalogs", async () => {
  const calls = { integration: 0, model: 0, provider: 0 }
  let listener: ((event: { name: string; details: unknown }) => void) | undefined
  const located = (data: unknown) => ({
    location: { directory: "/repo", project: { id: "p", directory: "/repo" } },
    data,
  })
  const api = () =>
    ({
      integration: {
        list: async () => {
          calls.integration++
          return located([])
        },
      },
      model: {
        list: async () => {
          calls.model++
          return located([])
        },
      },
      provider: {
        list: async () => {
          calls.provider++
          return located([])
        },
      },
    }) as never

  const root = createRoot((dispose) => {
    const data = createData({
      api,
      directory: "/repo",
      event: {
        on: () => () => {},
        listen: (handler) => {
          listener = handler
          return () => {}
        },
      },
    })
    return { data, dispose }
  })

  await Promise.all([
    root.data.location.provider.sync({ directory: "/repo" }),
    root.data.location.model.sync({ directory: "/repo" }),
    root.data.location.integration.sync({ directory: "/repo" }),
  ])
  expect(calls).toEqual({ integration: 1, model: 1, provider: 1 })

  listener?.({
    name: "catalog.updated",
    details: {
      id: "evt_catalog",
      created: 1,
      type: "catalog.updated",
      location: { directory: "/repo" },
      data: {},
    },
  })
  await new Promise((resolve) => setTimeout(resolve, 0))

  expect(calls).toEqual({ integration: 2, model: 2, provider: 2 })
  root.dispose()
})
