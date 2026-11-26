import { describe, expect, test } from "bun:test"
import path from "path"
import { convertHTMLToMarkdown } from "../../src/tool/webfetch"
import { isAllowed } from "../../src/tool/web-policy"

const html = await Bun.file(path.join(import.meta.dir, "fixtures", "crawl-page.html")).text()

describe("crawl HTML to markdown", () => {
  const markdown = convertHTMLToMarkdown(html)

  test("keeps headings as ATX", () => {
    expect(markdown).toContain("# Fixture Heading")
    expect(markdown).toContain("## Section")
  })

  test("keeps links and emphasis structure", () => {
    expect(markdown).toContain("[link](https://example.com/target)")
  })

  test("keeps lists, code blocks, and blockquotes", () => {
    expect(markdown).toContain("-   alpha")
    expect(markdown).toContain("-   beta")
    expect(markdown).toContain("```\nconst x = 1\n```")
    expect(markdown).toContain("> Quoted wisdom")
  })

  test("drops script, style, and metadata noise", () => {
    expect(markdown).not.toContain("should-not-appear")
    expect(markdown).not.toContain("color: red")
    expect(markdown).not.toContain("<script")
    expect(markdown).not.toContain("<style")
  })

  test("crawl tool policy gate uses the same webPolicy rules", () => {
    expect(isAllowed("https://example.com/x", { deny: ["*://example.com/*"] })).toBe(false)
  })
})
