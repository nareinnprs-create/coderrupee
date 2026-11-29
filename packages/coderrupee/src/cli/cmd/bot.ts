import { Effect } from "effect"
import { UI } from "../ui"
import { effectCmd, fail } from "../effect-cmd"
import { Bot } from "@/bot/bot"

export const BotCommand = effectCmd({
  command: "bot",
  describe: "run the Telegram control bot: forwards chat messages to sessions and replies with the results",
  instance: true,
  handler: Effect.fn("Cli.bot")(function* () {
    const bot = yield* Bot.Service
    UI.println("Bot is polling. Press Ctrl+C to stop.")
    yield* bot.telegram
    return yield* fail("Bot stopped")
  }),
})
