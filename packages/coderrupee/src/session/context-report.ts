import { Token } from "@/util/token"

export type Section = { readonly name: string; readonly text: string }
export type ToolDef = { readonly name: string; readonly description: string; readonly schemaText: string }
export type MessagePart = {
  readonly type: string
  readonly text: string
}
export type Message = {
  readonly id: string
  readonly role: string
  readonly parts: ReadonlyArray<MessagePart>
}
export type Row = { readonly name: string; readonly tokens: number }

export type Report = {
  readonly sections: ReadonlyArray<Row>
  readonly tools: ReadonlyArray<Row>
  readonly messages: ReadonlyArray<Row>
  readonly total: number
}

export function build(sections: ReadonlyArray<Section>, tools: ReadonlyArray<ToolDef>, messages: ReadonlyArray<Message>): Report {
  const sectionRows = sections
    .map((section) => ({ name: section.name, tokens: Token.estimate(section.text) }))
    .sort((a, b) => b.tokens - a.tokens)
  const toolRows = tools
    .map((tool) => ({ name: tool.name, tokens: Token.estimate(tool.description) + Token.estimate(tool.schemaText) }))
    .sort((a, b) => b.tokens - a.tokens)
  const messageRows = messages.map((message) => ({
    name: `${message.role} ${message.id}`,
    tokens: message.parts.reduce((sum, part) => sum + Token.estimate(part.text), 0),
  }))
  const total =
    sectionRows.reduce((sum, row) => sum + row.tokens, 0) +
    toolRows.reduce((sum, row) => sum + row.tokens, 0) +
    messageRows.reduce((sum, row) => sum + row.tokens, 0)
  return { sections: sectionRows, tools: toolRows, messages: messageRows, total }
}

/** Plain-text table for the terminal; rows are sorted by tokens descending. */
export function render(report: Report) {
  const line = (row: Row) => `${String(row.tokens).padStart(7)}  ${row.name}`
  const group = (title: string, rows: ReadonlyArray<Row>) => [title, ...rows.map(line)]
  return [
    ...group("System prompt sections:", report.sections),
    "",
    ...group("Tool definitions:", report.tools),
    "",
    ...group("Messages:", report.messages),
    "",
    `${String(report.total).padStart(7)}  TOTAL (estimated)`,
  ].join("\n")
}

export * as ContextReport from "./context-report"
