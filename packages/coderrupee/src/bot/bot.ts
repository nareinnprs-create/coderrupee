import { Context, Effect, Layer } from "effect"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { Session } from "@/session/session"
import { SessionPrompt } from "@/session/prompt"
import { SessionID } from "@/session/schema"
import { Config } from "@/config/config"
import type { ConfigV1 } from "@coderrupee/core/v1/config/config"
import type { SessionV1 } from "@coderrupee/core/v1/session"

const POLL_TIMEOUT_SECONDS = 25
const REPLY_LIMIT = 3_500

type TelegramConfig = NonNullable<ConfigV1.Info["telegram"]>

/** The chat message from a Telegram update, or undefined for non-message updates. */
export function telegramMessage(update: unknown): { chatID: number; messageID: number; text: string } | undefined {
  const record = update as { message?: { chat?: { id?: number }; message_id?: number; text?: string } }
  const message = record?.message
  const chatID = message?.chat?.id
  const messageID = message?.message_id
  const text = message?.text?.trim()
  if (chatID === undefined || messageID === undefined || !text) return undefined
  return { chatID, messageID, text }
}

export async function telegramSend(token: string, chatID: number, text: string) {
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatID, text: text.slice(0, REPLY_LIMIT) }),
  }).catch(() => undefined)
}

export async function slackSend(webhookUrl: string, text: string) {
  await fetch(webhookUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: text.slice(0, REPLY_LIMIT) }),
  }).catch(() => undefined)
}

async function telegramUpdates(token: string, offset: number) {
  const response = await fetch(
    `https://api.telegram.org/bot${token}/getUpdates?timeout=${POLL_TIMEOUT_SECONDS}&offset=${offset}&allowed_updates=%5B%22message%22%5D`,
  ).catch(() => undefined)
  if (!response?.ok) return []
  const body = (await response.json().catch(() => undefined)) as { result?: unknown[] } | undefined
  return body?.result ?? []
}

function replyText(history: SessionV1.WithParts[]) {
  const assistant = [...history].reverse().find((message) => message.info.role === "assistant")
  if (!assistant) return ""
  return assistant.parts
    .filter((part): part is SessionV1.TextPart => part.type === "text")
    .map((part) => part.text)
    .join("\n")
    .trim()
}

export interface Interface {
  /** Long-poll Telegram and forward messages to sessions; runs until interrupted. */
  readonly telegram: Effect.Effect<void>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/Bot") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const config = yield* Config.Service
    const sessions = yield* Session.Service
    const loop = yield* SessionPrompt.Service

    // chat → session, so one Telegram chat keeps one conversation while the bot runs.
    const chatSessions = new Map<number, SessionID>()
    const busy = new Set<number>()

    const handle = Effect.fn("Bot.handle")(function* (telegram: TelegramConfig, chatID: number, text: string) {
      if (telegram.chatId && String(chatID) !== telegram.chatId) return
      if (busy.has(chatID)) {
        yield* Effect.promise(() => telegramSend(telegram.token, chatID, "Still working on the previous message."))
        return
      }
      busy.add(chatID)
      try {
        let sessionID = chatSessions.get(chatID)
        if (!sessionID) {
          const created = yield* sessions.create({ title: `Telegram chat ${chatID}` }).pipe(Effect.orDie)
          sessionID = created.id
          chatSessions.set(chatID, sessionID)
        }
        yield* loop.prompt({ sessionID, parts: [{ type: "text", text }] }).pipe(Effect.orDie)
        const history = yield* sessions.messages({ sessionID }).pipe(Effect.orDie)
        const reply = replyText(history) || "The session produced no reply."
        yield* Effect.promise(() => telegramSend(telegram.token, chatID, reply))
        // Mirror the reply to Slack when a webhook is configured, so a team can watch the session.
        const webhookUrl = (yield* config.get()).slack?.webhookUrl
        if (webhookUrl) yield* Effect.promise(() => slackSend(webhookUrl, `[telegram ${chatID}] ${reply}`))
      } finally {
        busy.delete(chatID)
      }
    })

    const telegram = Effect.gen(function* () {
      const telegramCfg = (yield* config.get()).telegram
      if (!telegramCfg?.token) return yield* Effect.die("coderrupee bot requires config.telegram.token in coderrupee.json")
      let offset = 0
      while (true) {
        const updates = yield* Effect.promise(() => telegramUpdates(telegramCfg.token, offset))
        for (const update of updates) {
          const record = update as { update_id?: number }
          if (typeof record.update_id === "number" && record.update_id >= offset) offset = record.update_id + 1
          const message = telegramMessage(update)
          if (!message) continue
          yield* handle(telegramCfg, message.chatID, message.text).pipe(
            Effect.catchCause((cause) => Effect.logError("bot message failed", { cause: String(cause) })),
          )
        }
      }
    }).pipe(Effect.asVoid)

    return Service.of({ telegram })
  }),
)

export const node = LayerNode.make({
  service: Service,
  layer: layer,
  deps: [Config.node, Session.node, SessionPrompt.node],
})

export * as Bot from "./bot"
