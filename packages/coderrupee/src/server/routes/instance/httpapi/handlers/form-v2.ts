import { QuestionV1 } from "@coderrupee/schema/question-v1"
import { Location } from "@coderrupee/core/location"
import { InstanceStore } from "@/project/instance-store"
import { Question } from "@/question"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { FormNotFoundError } from "@coderrupee/protocol/errors"
import { response } from "@coderrupee/server/location"
import { ServerApi as Api } from "../api"
import type { FormDetail, FormState } from "@coderrupee/protocol/groups/form"

// Projects the engine's question service onto the form contract the desktop client speaks.
// Questions carry {question, header, options[], multiple?}; forms carry {title, fields, state}.
// The question service is instance-scoped, so it is resolved inside the instance for the location.
export const formV2Handlers = HttpApiBuilder.group(Api, "server.form", (handlers) => {
  const at = <A, E>(effect: Effect.Effect<A, E, Question.Service>) =>
    Effect.gen(function* () {
      const location = yield* Location.Service
      const instances = yield* InstanceStore.Service
      return yield* instances.provide({ directory: location.directory }, Effect.flatMap(Question.Service, () => effect))
    })

  return handlers
    .handle("form.list", () =>
      response(
        at(
          Effect.flatMap(Question.Service, (questions) =>
            Effect.map(questions.list(), (requests) =>
              requests
                .filter((request) => String(request.sessionID) === "global")
                .map((request) => toForm(request)),
            ),
          ),
        ),
      ),
    )
    .handle("session.form.list", (ctx) =>
      at(
        Effect.flatMap(Question.Service, (questions) =>
          Effect.map(questions.list(), (requests) =>
            requests
              .filter((request) => String(request.sessionID) === ctx.params.sessionID)
              .map((request) => toForm(request)),
          ),
        ),
      ),
    )
    .handle("session.form.reply", (ctx) =>
      at(
        Effect.flatMap(Question.Service, (questions) =>
          questions
            .reply({
              requestID: QuestionV1.ID.make(ctx.params.formID),
              answers: toAnswers(ctx.params.formID, ctx.payload.answer),
            })
            .pipe(Effect.asVoid),
        ),
      ).pipe(
        Effect.catchTag("Question.NotFoundError", () =>
          Effect.fail(new FormNotFoundError({ formID: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` })),
        ),
      ),
    )
    .handle("session.form.cancel", (ctx) =>
      at(
        Effect.flatMap(Question.Service, (questions) =>
          questions.reject(QuestionV1.ID.make(ctx.params.formID)).pipe(Effect.asVoid),
        ),
      ).pipe(
        Effect.catchTag("Question.NotFoundError", () =>
          Effect.fail(new FormNotFoundError({ formID: ctx.params.formID, message: `Form not found: ${ctx.params.formID}` })),
        ),
      ),
    )
})

function toForm(request: Question.Request): FormDetail {
  const questions = request.questions
  return {
    id: String(request.id),
    sessionID: String(request.sessionID),
    title: questions[0]?.header ?? "Question",
    fields: questions.map((question, index) => {
      const key = `q${index}`
      if (question.multiple) {
        return {
          key,
          type: "multiselect" as const,
          title: question.header,
          description: question.question,
          required: true,
          options: question.options.map((option) => ({
            value: option.label,
            label: option.label,
            description: option.description,
          })),
        }
      }
      return {
        key,
        type: "string" as const,
        title: question.header,
        description: question.question,
        required: true,
      }
    }) as unknown as FormDetail["fields"],
    state: { status: "pending" } satisfies FormState,
  }
}

function toAnswers(formID: string, answer: Record<string, string | number | boolean | ReadonlyArray<string>>) {
  const keys = Object.keys(answer).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
  if (keys.length === 0) return [[formID]]
  return keys.map((key) => {
    const value = answer[key]!
    return Array.isArray(value) ? [...value] : [String(value)]
  })
}
