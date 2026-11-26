import { describe, expect, test } from "bun:test"
import { Bot } from "@/bot/bot"

describe("bot telegram parsing", () => {
  test("reads chat id, message id and text from a message update", () => {
    const message = Bot.telegramMessage({
      update_id: 7,
      message: { chat: { id: 42 }, message_id: 9, text: "  fix the tests  " },
    })
    expect(message).toEqual({ chatID: 42, messageID: 9, text: "fix the tests" })
  })

  test("ignores updates without text, chat or message id", () => {
    expect(Bot.telegramMessage({ update_id: 1 })).toBeUndefined()
    expect(Bot.telegramMessage({ message: { chat: { id: 42 }, message_id: 9 } })).toBeUndefined()
    expect(Bot.telegramMessage({ message: { chat: { id: 42 }, message_id: 9, text: "   " } })).toBeUndefined()
    expect(Bot.telegramMessage(undefined)).toBeUndefined()
  })
})
