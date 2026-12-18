import { describe, expect } from "bun:test"
import { DateTime, Effect } from "effect"
import { Database } from "@coderrupee/core/database/database"
import { AppNodeBuilder } from "@coderrupee/core/effect/app-node-builder"
import { LayerNode } from "@coderrupee/core/effect/layer-node"
import { EventV2 } from "@coderrupee/core/event"
import { Project } from "@coderrupee/core/project"
import { ProjectTable } from "@coderrupee/core/project/sql"
import { AbsolutePath } from "@coderrupee/core/schema"
import { SessionV2 } from "@coderrupee/core/session"
import { SessionInput } from "@coderrupee/core/session/input"
import { SessionMessage } from "@coderrupee/core/session/message"
import { SessionInputTable, SessionTable } from "@coderrupee/core/session/sql"
import { testEffect } from "./lib/effect"

const it = testEffect(AppNodeBuilder.build(LayerNode.group([Database.node, EventV2.node])))
const sessionID = SessionV2.ID.make("ses_input_test")

const setup = Effect.gen(function* () {
  const { db } = yield* Database.Service
  yield* db
    .insert(ProjectTable)
    .values({ id: Project.ID.global, worktree: AbsolutePath.make("/project"), sandboxes: [] })
    .run()
    .pipe(Effect.orDie)
  yield* db
    .insert(SessionTable)
    .values({
      id: sessionID,
      project_id: Project.ID.global,
      slug: "input",
      directory: "/project",
      title: "input",
      version: "test",
    })
    .run()
    .pipe(Effect.orDie)
})

describe("SessionInput.pending", () => {
  it.effect("projects every inbox item type in admission order", () =>
    Effect.gen(function* () {
      yield* setup
      const { db } = yield* Database.Service
      yield* db
        .insert(SessionInputTable)
        .values([
          {
            id: SessionMessage.ID.make("msg_inbox_user"),
            session_id: sessionID,
            type: "user",
            data: { text: "queued prompt" },
            delivery: "queue",
            admitted_seq: 1,
            time_created: 100,
          },
          {
            id: SessionMessage.ID.make("msg_inbox_synthetic"),
            session_id: sessionID,
            type: "synthetic",
            data: { text: "context", description: "Background work" },
            delivery: "steer",
            admitted_seq: 2,
            time_created: 200,
          },
          {
            id: SessionMessage.ID.make("msg_inbox_compaction"),
            session_id: sessionID,
            type: "compaction",
            data: {},
            delivery: "steer",
            admitted_seq: 3,
            time_created: 300,
          },
          {
            id: SessionMessage.ID.make("msg_inbox_move"),
            session_id: sessionID,
            type: "move",
            data: { location: { directory: "/destination" }, projectID: Project.ID.global, subpath: "nested" },
            delivery: "queue",
            admitted_seq: 4,
            time_created: 400,
          },
          {
            id: SessionMessage.ID.make("msg_inbox_promoted"),
            session_id: sessionID,
            type: "user",
            data: { text: "already visible" },
            delivery: "steer",
            admitted_seq: 5,
            promoted_seq: 5,
            time_created: 500,
          },
        ])
        .run()
        .pipe(Effect.orDie)

      const pending = yield* SessionInput.pending(db, sessionID)
      expect(
        pending.map((item) => ({
          id: String(item.id),
          sessionID: String(item.sessionID),
          time: { created: DateTime.toEpochMillis(item.time.created) },
          type: item.type,
          payload: item.payload,
          delivery: item.delivery,
        })),
      ).toEqual([
        {
          id: "msg_inbox_user",
          sessionID,
          time: { created: 100 },
          type: "user",
          payload: { text: "queued prompt" },
          delivery: "queue",
        },
        {
          id: "msg_inbox_synthetic",
          sessionID,
          time: { created: 200 },
          type: "synthetic",
          payload: { text: "context", description: "Background work" },
          delivery: "steer",
        },
        {
          id: "msg_inbox_compaction",
          sessionID,
          time: { created: 300 },
          type: "compaction",
          payload: {},
          delivery: "steer",
        },
        {
          id: "msg_inbox_move",
          sessionID,
          time: { created: 400 },
          type: "move",
          payload: { location: { directory: "/destination" }, projectID: Project.ID.global, subpath: "nested" },
          delivery: "queue",
        },
      ])
    }),
  )
})
