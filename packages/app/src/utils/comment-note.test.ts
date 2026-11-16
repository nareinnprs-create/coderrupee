import { describe, expect, test } from "bun:test"
import { createQuoteMetadata, formatQuoteComment, readQuoteMetadata } from "./comment-note"

describe("quote comment note", () => {
  test("round-trips quote metadata, dropping blank comments", () => {
    const terminal = { label: "Terminal", icon: "terminal", subject: "the terminal" }

    expect(readQuoteMetadata(createQuoteMetadata({ type: "quote", text: "hello", comment: " note ", source: terminal }))).toEqual({
      type: "quote",
      text: "hello",
      comment: " note ",
      source: terminal,
    })
    expect(readQuoteMetadata(createQuoteMetadata({ type: "quote", text: "hello", comment: "   " }))).toEqual({
      type: "quote",
      text: "hello",
      comment: undefined,
      source: undefined,
    })
    expect(readQuoteMetadata({ coderrupeeComment: { path: "a.ts", comment: "x" } })).toBeUndefined()
    expect(readQuoteMetadata(undefined)).toBeUndefined()
  })

  test("formats quotes with prefixed lines, source subject, and optional comment", () => {
    expect(formatQuoteComment({ type: "quote", text: "a\nb" })).toBe(
      "The user quoted the following from earlier in the conversation:\n> a\n> b",
    )
    expect(
      formatQuoteComment({ type: "quote", text: "$ make", source: { label: "Terminal", icon: "terminal", subject: "the terminal" } }),
    ).toBe("The user quoted the following from the terminal:\n> $ make")
    expect(formatQuoteComment({ type: "quote", text: "a", comment: "why?" })).toBe(
      "The user quoted the following from earlier in the conversation:\n> a\n\nThe user made the following comment regarding this quote: why?",
    )
  })
})
