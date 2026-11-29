import { expect, test } from "bun:test"
import { SyntaxStyle, TextRenderable, type MarkdownOptions, type RenderNodeContext } from "@opentui/core"
import { createTestRenderer } from "@opentui/core/testing"
import { createPluginRuntime } from "../src/plugin/runtime"

const code = (language: string) => ({ type: "code" as const, lang: language, text: "content", raw: "" })
const context: RenderNodeContext = {
  syntaxStyle: SyntaxStyle.fromStyles({ default: { fg: "#ffffff" } }),
  conceal: false,
  concealCode: false,
  defaultRender: () => null,
}

test("dispatches Markdown code blocks by normalized language", async () => {
  const { renderer } = await createTestRenderer({ width: 20, height: 4 })
  const expected = new TextRenderable(renderer, { content: "expected" })
  const runtime = createPluginRuntime()
  runtime.markdown.registerCodeBlockRenderer("mermaid", () => expected)
  const combined = runtime.markdownRenderer() as NonNullable<MarkdownOptions["renderNode"]>

  expect(combined(code("mermaid title=example"), context)).toBe(expected)
  expect(combined(code("typescript"), context)).toBeUndefined()
  renderer.destroy()
})

test("later Markdown renderer registrations take precedence", async () => {
  const { renderer } = await createTestRenderer({ width: 20, height: 4 })
  const first = new TextRenderable(renderer, { content: "first" })
  const second = new TextRenderable(renderer, { content: "second" })
  const runtime = createPluginRuntime()
  const combined = () => runtime.markdownRenderer() as NonNullable<MarkdownOptions["renderNode"]>

  const dispose = runtime.markdown.registerCodeBlockRenderer("mermaid", () => first)
  expect(combined()(code("mermaid"), context)).toBe(first)
  dispose()
  expect(runtime.markdownRenderer()).toBeUndefined()
  runtime.markdown.registerCodeBlockRenderer("mermaid", () => second)
  expect(combined()(code("mermaid"), context)).toBe(second)
  renderer.destroy()
})

test("duplicate Markdown renderer registrations are rejected", () => {
  const runtime = createPluginRuntime()
  runtime.markdown.registerCodeBlockRenderer("mermaid", () => undefined)
  expect(() => runtime.markdown.registerCodeBlockRenderer("mermaid", () => undefined)).toThrow(
    "already registered",
  )
  expect(() => runtime.markdown.registerCodeBlockRenderer("", () => undefined)).toThrow(
    "language is required",
  )
})
