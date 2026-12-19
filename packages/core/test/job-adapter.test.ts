import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import type { BackgroundJob } from "@coderrupee/core/background-job"
import { Job } from "@coderrupee/core/job"
import { toJobInfo } from "@coderrupee/core/job-info"
import { SessionID } from "@coderrupee/schema/session-id"

const root = SessionID.make("ses_root")
const child = SessionID.make("ses_child")
const other = SessionID.make("ses_other")

const base = { started_at: 10, status: "running" as const }

describe("Job adapter", () => {
  test("projects fork bash and task jobs onto Job.Info", () => {
    expect(
      toJobInfo({
        ...base,
        id: "job_shell",
        type: "bash",
        title: "bun test",
        metadata: { sessionID: root },
      }),
    ).toEqual({
      kind: "shell",
      id: "job_shell",
      sessionID: root,
      status: "running",
      title: "bun test",
      time: { started: 10 },
      shellID: "job_shell",
      command: "bun test",
    })

    expect(
      toJobInfo({
        ...base,
        id: child,
        type: "task",
        title: "audit routes",
        metadata: { parentSessionId: root, sessionId: child },
      }),
    ).toEqual({
      kind: "subagent",
      id: child,
      sessionID: root,
      childSessionID: child,
      status: "running",
      title: "audit routes",
      time: { started: 10 },
      agent: "subagent",
      description: "audit routes",
    })

    expect(toJobInfo({ ...base, id: "job_other", type: "test" })).toBeUndefined()
  })

  test("filters by session, kind, status, and descendants", async () => {
    const entries: BackgroundJob.Info[] = [
      { ...base, id: "sh_root", type: "bash", title: "root", metadata: { sessionID: root } },
      {
        ...base,
        id: child,
        type: "task",
        title: "child",
        metadata: { parentSessionId: root, sessionId: child },
      },
      { ...base, id: "sh_child", type: "bash", title: "child shell", metadata: { sessionID: child } },
      {
        ...base,
        id: "sh_other",
        type: "bash",
        title: "other",
        status: "completed",
        metadata: { sessionID: other },
      },
    ]
    const jobs = { list: () => Effect.succeed(entries) }
    const lookup = {
      get: (id: string) =>
        Effect.succeed(id === child ? { parentID: root } : id === root ? {} : undefined),
    }
    const list = (filter: Job.ListFilter) => Effect.runPromise(Job.list(jobs, lookup, filter))

    expect((await list({ sessionID: root })).map((item) => item.id)).toEqual(["sh_root", child])
    expect((await list({ sessionID: root, kind: "shell" })).map((item) => item.id)).toEqual(["sh_root"])
    expect((await list({ sessionID: root, descendants: true })).map((item) => item.id)).toEqual([
      "sh_root",
      child,
      "sh_child",
    ])
    expect((await list({ status: "completed" })).map((item) => item.id)).toEqual(["sh_other"])
  })
})
