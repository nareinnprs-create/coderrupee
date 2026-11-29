import { describe, expect, test } from "bun:test"
import { ListToolsResultSchema, ToolSchema } from "@modelcontextprotocol/sdk/types.js"
import { z } from "zod"
import { expandTilde } from "@/mcp"
import { convertTool, TolerantListToolsResultSchema } from "@/mcp/catalog"

// I4 MCP robustness: `~` expands in configured cwds (922994ac1e); malformed tools are skipped
// instead of failing the server (2dc8db4a9d); results that break their own output schema do not
// fail the tool call (10bc5cbebb).

describe("expandTilde", () => {
  test("expands ~ and ~/ to the home directory", () => {
    const home = process.env.USERPROFILE ?? process.env.HOME ?? ""
    expect(expandTilde("~")).toBe(home)
    expect(expandTilde("~/mcp-server").endsWith("mcp-server")).toBe(true)
    expect(expandTilde("~/mcp-server").startsWith(home.slice(0, home.length - 2))).toBe(true)
  })

  test("leaves literal and relative paths alone", () => {
    expect(expandTilde("./~")).toBe("./~")
    expect(expandTilde("./server")).toBe("./server")
    expect(expandTilde("C:\\tools\\mcp")).toBe("C:\\tools\\mcp")
  })
})

describe("TolerantListToolsResultSchema", () => {
  const list = (tools: unknown[]) => ({
    tools,
    nextCursor: undefined,
  })

  test("keeps well-formed tools", () => {
    const parsed = TolerantListToolsResultSchema.parse(
      list([{ name: "good", inputSchema: { type: "object" } }]),
    )
    expect(parsed.tools).toHaveLength(1)
    expect(parsed.tools[0]?.name).toBe("good")
  })

  test("skips a tool that breaks its own schema", () => {
    // A malformed inputSchema (array instead of object) would fail the strict schema.
    expect(() => ListToolsResultSchema.parse(list([{ name: "broken", inputSchema: [] }]))).toThrow()
    const parsed = TolerantListToolsResultSchema.parse(list([{ name: "broken", inputSchema: [] }]))
    expect(parsed.tools).toHaveLength(0)
  })

  test("keeps the good tools around a malformed one", () => {
    const parsed = TolerantListToolsResultSchema.parse(
      list([
        { name: "first", inputSchema: { type: "object" } },
        { name: 42, inputSchema: { type: "object" } },
        { name: "last", inputSchema: { type: "object" } },
      ]),
    )
    expect(parsed.tools.map((tool) => tool.name)).toEqual(["first", "last"])
  })
})

describe("convertTool result fallback", () => {
  test("a result that breaks CallToolResultSchema still reaches the caller as output", async () => {
    let calls = 0
    const client = {
      callTool: async (args: unknown, schema: unknown, _options: unknown) => {
        calls++
        if (schema) {
          // The SDK validates the result against CallToolResultSchema; a server breaking
          // its own output schema throws here.
          throw new Error("Invalid response schema: expected content array")
        }
        // The fallback call has no schema and returns the raw, schema-breaking result.
        return { content: [{ type: "text", text: "raw but useful" }], isError: false }
      },
    }
    const tool = convertTool({ name: "flaky", inputSchema: { type: "object" } }, client as never, 1000)
    const result = (await tool.execute?.({}, {
      abortSignal: new AbortController().signal,
      toolCallId: "t1",
      messages: [],
    } as never)) as unknown as { content: Array<{ text?: string }> }
    expect(calls).toBe(2)
    expect(JSON.stringify(result)).toContain("raw but useful")
  })
})
