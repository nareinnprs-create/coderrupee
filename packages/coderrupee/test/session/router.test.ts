import { describe, expect, test } from "bun:test"
import type { Provider } from "../../src/provider/provider"
import { pickCheapest, routerNeed, routerPrice, routerSupports, routerUsesTools } from "../../src/session/router"

function model(id: string, overrides: Partial<Provider.Model> = {}): Provider.Model {
  return {
    id,
    providerID: "test",
    api: { id, url: "https://example.test", npm: "@ai-sdk/openai-compatible" },
    name: id,
    capabilities: {
      temperature: true,
      reasoning: false,
      attachment: true,
      toolcall: true,
      input: { text: true, audio: false, image: true, video: false, pdf: true },
      output: { text: true, audio: false, image: false, video: false, pdf: false },
      interleaved: false,
    },
    cost: { input: 1, output: 1, cache: { read: 0, write: 0 } },
    limit: { context: 200_000, output: 8_000 },
    status: "active",
    options: {},
    headers: {},
    release_date: "2026-01-01",
    ...overrides,
  } as Provider.Model
}

describe("session.router need", () => {
  test("reads the modalities and the text size of the parts", () => {
    const need = routerNeed({
      tools: true,
      parts: [
        { type: "text", text: "x".repeat(400) },
        { type: "file", mime: "image/png" },
        { type: "file", mime: "application/pdf" },
      ],
    })

    expect(need).toEqual({ tools: true, image: true, pdf: true, context: 100 })
  })

  test("an agent without tools asks for none", () => {
    expect(routerUsesTools(undefined)).toBe(true)
    expect(routerUsesTools({})).toBe(true)
    expect(routerUsesTools({ bash: true, edit: false })).toBe(true)
    expect(routerUsesTools({ bash: false, edit: false })).toBe(false)
  })
})

describe("session.router pick", () => {
  const need = { tools: true, image: false, pdf: false, context: 1_000 }

  test("takes the cheapest model that supports the turn", () => {
    const picked = pickCheapest(
      [model("pricey", { cost: { input: 9, output: 9, cache: { read: 0, write: 0 } } }), model("cheap")],
      need,
    )

    expect(picked?.id as string | undefined).toBe("cheap")
  })

  test("skips a cheaper model that cannot call tools or read the attachment", () => {
    const noTools = model("no-tools", {
      cost: { input: 0, output: 0, cache: { read: 0, write: 0 } },
      capabilities: { ...model("x").capabilities, toolcall: false },
    })
    const noImages = model("no-images", {
      cost: { input: 0, output: 0, cache: { read: 0, write: 0 } },
      capabilities: { ...model("x").capabilities, input: { ...model("x").capabilities.input, image: false } },
    })

    // Image support is not needed here, so the free model without it wins; asking for an image skips it.
    expect(pickCheapest([noTools, noImages, model("ok")], need)?.id as string | undefined).toBe("no-images")
    expect(pickCheapest([noTools, model("ok")], { ...need, tools: false })?.id as string | undefined).toBe("no-tools")
    expect(pickCheapest([noImages, model("ok")], { ...need, image: true })?.id as string | undefined).toBe("ok")
  })

  test("skips a model whose context is too small for the request", () => {
    const small = model("small", {
      cost: { input: 0, output: 0, cache: { read: 0, write: 0 } },
      limit: { context: 500, output: 100 },
    })

    expect(String(pickCheapest([small, model("large")], need)?.id)).toBe("large")
    expect(pickCheapest([small], need)).toBeUndefined()
  })

  test("ties go to the larger context, then to the id", () => {
    const wide = model("b-wide", { limit: { context: 400_000, output: 8_000 } })
    const narrow = model("a-narrow")
    const twin = model("a-twin")

    expect(String(pickCheapest([narrow, wide], need)?.id)).toBe("b-wide")
    expect(String(pickCheapest([twin, narrow], need)?.id)).toBe("a-narrow")
  })

  test("a free model wins", () => {
    const free = model("free", { cost: { input: 0, output: 0, cache: { read: 0, write: 0 } } })

    expect(routerPrice(free)).toBe(0)
    expect(String(pickCheapest([model("paid"), free], need)?.id)).toBe("free")
  })

  test("capability checks are per need, not global", () => {
    const textOnly = model("text-only", {
      capabilities: { ...model("x").capabilities, toolcall: false, input: { ...model("x").capabilities.input, image: false } },
    })

    expect(routerSupports(textOnly, need)).toBe(false)
    expect(routerSupports(textOnly, { ...need, tools: false })).toBe(true)
  })
})
