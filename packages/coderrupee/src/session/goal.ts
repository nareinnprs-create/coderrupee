export * as Goal from "./goal"

import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { SessionV1 } from "@coderrupee/core/v1/session"
import { Database } from "@coderrupee/core/database/database"
import { GoalTable } from "@coderrupee/core/session/sql"
import { isContextOverflowFailure, LLMEvent } from "@coderrupee/llm"
import { Goal } from "@coderrupee/schema/goal"
import { Agent } from "@/agent/agent"
import { Provider } from "@/provider/provider"
import { EventV2Bridge } from "@/event-v2-bridge"
import { LLM } from "./llm"
import { MessageV2 } from "./message-v2"
import { SessionID } from "./schema"
import { Context, Effect, Layer, Option, Schema, Stream } from "effect"
import { eq } from "drizzle-orm"
import KICKOFF from "./goal/kickoff.txt"
import JUDGE from "./goal/judge.txt"
import CONTINUATION from "./goal/continuation.txt"
import REMINDER from "./goal/reminder.txt"

export const MAX_OBJECTIVE = 4_000
export const MAX_ROUNDS = 50
export const MAX_STALLS = 3

export const USAGE = "Usage: /goal <objective> | pause | resume | clear"

export type Decision =
  | { readonly action: "continue"; readonly goalID: string; readonly text: string }
  | { readonly action: "compact" }

const Verdict = Schema.Struct({
  verdict: Schema.Literals(["done", "continue", "blocked", "paused"]),
  reason: Schema.String,
  next_step: Schema.optionalKey(Schema.String),
})
const decodeVerdict = Schema.decodeUnknownOption(Schema.fromJsonString(Verdict))

// Identifies this server process. A goal armed by an earlier process comes back paused instead of resuming on its own.
let processBoot: string | undefined
const boot = () => (processBoot ??= crypto.randomUUID())

export interface Interface {
  readonly get: (sessionID: SessionID) => Effect.Effect<Goal.State | undefined>
  readonly set: (sessionID: SessionID, objective: string) => Effect.Effect<Goal.State>
  /** A paused goal becomes active in this process; the resume continuation is the first round of the new budget. */
  readonly resume: (sessionID: SessionID) => Effect.Effect<Goal.State | undefined>
  /** The user's command wins over the loop, so this writes without the loop's compare-and-set guard. */
  readonly pause: (sessionID: SessionID, reason: string) => Effect.Effect<void>
  readonly clear: (sessionID: SessionID) => Effect.Effect<void>
  readonly pauseActive: (sessionID: SessionID, reason: string) => Effect.Effect<void>
  /**
   * Runs when the session would go idle with an active goal. Returns what the loop must do next: keep going with a
   * continuation message, compact first, or nothing (goal not active, settled, or paused).
   */
  readonly onIdle: (input: {
    readonly sessionID: SessionID
    readonly history: SessionV1.WithParts[]
    readonly model: Provider.Model
    readonly agent: Agent.Info
    readonly lastUser: SessionV1.User
  }) => Effect.Effect<Decision | undefined>
  /** The goal reminder text for the model, or undefined when there is no active goal or the objective is already in view. */
  readonly reminder: (input: {
    readonly sessionID: SessionID
    readonly history: ReadonlyArray<SessionV1.WithParts>
  }) => Effect.Effect<string | undefined>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/SessionGoal") {}

export const describe = (goal: Goal.State) => {
  const status = goal.status === "active" ? "Goal active" : goal.status === "paused" ? "Goal paused" : "Goal achieved"
  return [`${status}: ${goal.objective}`, goal.reason].filter(Boolean).join("\n")
}

export const kickoff = (objective: string) => render(KICKOFF, { objective: escape(objective) })

export const continuation = (goal: Goal.State, feedback: ReadonlyArray<string | undefined>) =>
  render(CONTINUATION, {
    objective: escape(goal.objective),
    feedback: feedback.filter(Boolean).join("\n"),
  })

export const reminderText = (objective: string) => render(REMINDER, { objective: escape(objective) })

// Every goal prompt wraps the objective the same way, so this marks the objective as visible to the model.
export const objectiveBlock = (objective: string) => `<untrusted_objective>\n${escape(objective)}\n</untrusted_objective>`

// Whether the model called any tool since the goal's last kickoff or continuation. Without that message in view,
// for example after a compaction, the round counts as progress.
export const usedToolsInHistory = (history: ReadonlyArray<SessionV1.WithParts>, goalID: string) => {
  const start = history.findLastIndex((m) => m.parts.some((p) => p.type === "text" && p.metadata?.goalID === goalID))
  if (start === -1) return true
  return history.slice(start + 1).some((m) => m.info.role === "assistant" && m.parts.some((p) => p.type === "tool"))
}

export const sameReason = (previous: string | undefined, next: string) => {
  const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ")
  return previous !== undefined && normalize(previous) === normalize(next)
}

// Reviewers sometimes wrap the JSON in a code fence or add a sentence around it.
export const parseVerdict = (text: string) => {
  const start = text.indexOf("{")
  const end = text.lastIndexOf("}")
  if (start === -1 || end < start) return undefined
  return Option.getOrUndefined(decodeVerdict(text.slice(start, end + 1)))
}

// `/goal "Ship the release"` and `/goal Ship the release` set the same objective.
export const unquote = (text: string) => {
  const quoted = /^(["'“‘])([\s\S]*)(["'”’])$/.exec(text)
  if (!quoted) return text
  const pairs: Record<string, string> = { '"': '"', "'": "'", "“": "”", "‘": "’" }
  return pairs[quoted[1] ?? ""] === quoted[3] ? (quoted[2] ?? "").trim() : text
}

export const truncate = (text: string, length: number) => {
  const line = text.replace(/\s+/g, " ")
  return line.length > length ? `${line.slice(0, length - 1)}…` : line
}

export function escape(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
}

// One pass, so an objective that contains a placeholder is not expanded again.
export function render(template: string, values: Record<string, string>) {
  return template.replace(/\$\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
}

const fromRow = (row: typeof GoalTable.$inferSelect): Goal.State => ({
  id: row.id,
  objective: row.objective,
  status: row.status as Goal.Status,
  reason: row.reason ?? undefined,
  rounds: row.rounds,
  maxRounds: row.max_rounds,
  stalls: row.stalls ?? undefined,
  boot: row.boot,
  updatedAt: row.updated_at,
})

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const events = yield* EventV2Bridge.Service
    const { db } = yield* Database.Service
    const llm = yield* LLM.Service

    // One compaction per round when the reviewer's request is too large; a second overflow pauses instead. An entry
    // lives only until the reviewer answers or the goal pauses.
    const compacted = new Map<string, string>()

    // Clients read the goal through `get` and follow `goal.updated`, so every write publishes the new value.
    const write = Effect.fn("Goal.write")(function* (sessionID: SessionID, goal: Goal.State | undefined) {
      yield* db
        .transaction((tx) =>
          Effect.gen(function* () {
            yield* tx.delete(GoalTable).where(eq(GoalTable.session_id, sessionID)).run()
            if (!goal) return
            yield* tx
              .insert(GoalTable)
              .values({
                session_id: sessionID,
                id: goal.id,
                objective: goal.objective,
                status: goal.status,
                reason: goal.reason ?? null,
                rounds: goal.rounds,
                max_rounds: goal.maxRounds,
                stalls: goal.stalls ?? null,
                boot: goal.boot,
                updated_at: goal.updatedAt,
              })
              .run()
          }),
        )
        .pipe(Effect.orDie)
      yield* events.publish(Goal.Event.Updated, { sessionID, goal: goal ?? null })
    })

    const get = Effect.fn("Goal.get")(function* (sessionID: SessionID) {
      const row = yield* db
        .select()
        .from(GoalTable)
        .where(eq(GoalTable.session_id, sessionID))
        .get()
        .pipe(Effect.orDie)
      if (!row) return undefined
      return fromRow(row)
    })

    // The loop's own writes only apply to the goal they were decided on. This re-reads first: a `/goal pause`, `clear`
    // or new goal that landed since wins instead of being overwritten.
    const replace = Effect.fn("Goal.replace")(function* (sessionID: SessionID, expected: Goal.State, next: Goal.State) {
      const current = yield* get(sessionID)
      if (current?.id !== expected.id || current.updatedAt !== expected.updatedAt || current.status !== expected.status)
        return false
      yield* write(sessionID, next)
      return true
    })

    const settle = Effect.fn("Goal.settle")(function* (
      sessionID: SessionID,
      goal: Goal.State,
      status: "paused" | "complete",
      reason: string,
    ) {
      yield* replace(sessionID, goal, { ...goal, status, reason, updatedAt: Date.now() })
    })

    const pauseActive = Effect.fn("Goal.pauseActive")(function* (sessionID: SessionID, reason: string) {
      const goal = yield* get(sessionID)
      if (goal?.status !== "active") return
      yield* settle(sessionID, goal, "paused", reason)
    })

    const set = Effect.fn("Goal.set")(function* (sessionID: SessionID, objective: string) {
      const created: Goal.State = {
        id: crypto.randomUUID(),
        objective,
        status: "active",
        rounds: 0,
        maxRounds: MAX_ROUNDS,
        boot: boot(),
        updatedAt: Date.now(),
      }
      yield* write(sessionID, created)
      return created
    })

    const resume = Effect.fn("Goal.resume")(function* (sessionID: SessionID) {
      const goal = yield* get(sessionID)
      if (goal?.status !== "paused") return undefined
      const resumed: Goal.State = {
        id: goal.id,
        objective: goal.objective,
        status: "active",
        rounds: 1,
        maxRounds: goal.maxRounds,
        boot: boot(),
        updatedAt: Date.now(),
      }
      yield* write(sessionID, resumed)
      return resumed
    })

    const pause = Effect.fn("Goal.pause")(function* (sessionID: SessionID, reason: string) {
      const goal = yield* get(sessionID)
      if (goal?.status !== "active") return
      yield* write(sessionID, { ...goal, status: "paused", reason, updatedAt: Date.now() })
    })

    const clear = Effect.fn("Goal.clear")(function* (sessionID: SessionID) {
      yield* write(sessionID, undefined)
    })

    const judge = Effect.fn("Goal.judge")(function* (input: {
      sessionID: SessionID
      goal: Goal.State
      history: SessionV1.WithParts[]
      model: Provider.Model
      agent: Agent.Info
      lastUser: SessionV1.User
    }) {
      const prompt = render(JUDGE, { objective: escape(input.goal.objective) })
      const msgs = yield* MessageV2.toModelMessagesEffect(input.history, input.model)
      const attempt = Effect.gen(function* () {
        let overflow = false
        const text = yield* llm
          .stream({
            agent: input.agent,
            user: input.lastUser,
            sessionID: input.sessionID,
            model: input.model,
            system: [],
            tools: {},
            messages: [...msgs, { role: "user" as const, content: prompt }],
          })
          .pipe(
            Stream.map((event) => {
              // Provider failures surface as events, not the stream's error channel; flag overflow ones here and
              // let the catch below handle LLMError failures thrown through the error channel.
              if (isContextOverflowFailure(event)) overflow = true
              return event
            }),
            Stream.filter(LLMEvent.is.textDelta),
            Stream.map((event) => event.text),
            Stream.mkString,
          )
        if (overflow) return "overflow" as const
        return parseVerdict(text)
      }).pipe(
        // The reviewer runs right after the last step, before the next step's automatic compaction, so a long final
        // step can leave more history than the model takes.
        Effect.catchIf(isContextOverflowFailure, () => Effect.succeed("overflow" as const)),
        // Unexpected reviewer failures become defects; the loop's idle hook catches them and pauses the goal.
        Effect.orDie,
      )
      const first = yield* attempt
      if (first !== undefined) return first
      return yield* attempt
    })

    const onIdle = Effect.fn("Goal.onIdle")(function* (input: {
      sessionID: SessionID
      history: SessionV1.WithParts[]
      model: Provider.Model
      agent: Agent.Info
      lastUser: SessionV1.User
    }) {
      const goal = yield* get(input.sessionID)
      if (goal?.status !== "active") return undefined
      if (goal.boot !== boot())
        return yield* settle(input.sessionID, goal, "paused", "The server restarted while the goal was active").pipe(
          Effect.as(undefined),
        )
      if (goal.rounds >= goal.maxRounds)
        return yield* settle(
          input.sessionID,
          goal,
          "paused",
          `Reached the limit of ${goal.maxRounds} rounds`,
        ).pipe(Effect.as(undefined))

      const verdict = yield* judge({ ...input, goal })
      if (verdict !== "overflow") compacted.delete(input.sessionID)
      // `/goal pause`, `clear` or a new goal may have landed while the reviewer ran.
      const latest = yield* get(input.sessionID)
      if (latest?.id !== goal.id || latest.status !== "active") return undefined
      if (verdict === "overflow") {
        const key = `${latest.id}:${latest.rounds}`
        if (compacted.get(input.sessionID) === key) {
          compacted.delete(input.sessionID)
          return yield* settle(
            input.sessionID,
            latest,
            "paused",
            "The goal reviewer's request is too large for the model",
          ).pipe(Effect.as(undefined))
        }
        compacted.set(input.sessionID, key)
        // The loop compacts before going idle, then runs this hook again on the smaller history.
        return { action: "compact" as const }
      }
      if (verdict === undefined)
        return yield* settle(input.sessionID, latest, "paused", "The goal reviewer gave no usable verdict").pipe(
          Effect.as(undefined),
        )
      if (verdict.verdict === "done") return yield* settle(input.sessionID, latest, "complete", verdict.reason).pipe(Effect.as(undefined))
      if (verdict.verdict !== "continue")
        return yield* settle(input.sessionID, latest, "paused", verdict.reason).pipe(Effect.as(undefined))

      const stalled = sameReason(latest.reason, verdict.reason) || !usedToolsInHistory(input.history, latest.id)
      const stalls = stalled ? (latest.stalls ?? 0) + 1 : 0
      if (stalls >= MAX_STALLS)
        return yield* settle(
          input.sessionID,
          latest,
          "paused",
          `Not making progress: ${verdict.reason}`,
        ).pipe(Effect.as(undefined))

      const next: Goal.State = {
        ...latest,
        rounds: latest.rounds + 1,
        stalls,
        reason: verdict.reason,
        updatedAt: Date.now(),
      }
      if (!(yield* replace(input.sessionID, latest, next))) return undefined
      // No description: timelines hide the continuation, and the pinned goal shows that the loop is still running.
      return {
        action: "continue" as const,
        goalID: next.id,
        text: continuation(next, [verdict.reason, verdict.next_step && `Next step: ${verdict.next_step}`]),
      }
    })

    const reminder = Effect.fn("Goal.reminder")(function* (input: {
      sessionID: SessionID
      history: ReadonlyArray<SessionV1.WithParts>
    }) {
      const goal = yield* get(input.sessionID)
      if (goal?.status !== "active") return undefined
      // Until the next continuation restates the objective, a compacted history may not show it, so the model gets a
      // reminder. Once a kickoff or continuation lands in view, the reminder stops.
      const objective = objectiveBlock(goal.objective)
      const visible = input.history.some(
        (m) => m.info.role === "user" && m.parts.some((p) => p.type === "text" && p.text.includes(objective)),
      )
      if (visible) return undefined
      return reminderText(goal.objective)
    })

    return Service.of({ get, set, resume, pause, clear, pauseActive, onIdle, reminder })
  }),
)

export const node = LayerNode.make({
  service: Service,
  layer: layer,
  deps: [Database.node, EventV2Bridge.node, LLM.node],
})
