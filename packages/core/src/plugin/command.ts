export * as CommandPlugin from "./command"

import { define } from "./internal"
import { Effect } from "effect"
import { Location } from "../location"
import PROMPT_INITIALIZE from "./command/initialize.txt"
import PROMPT_REVIEW from "./command/review.txt"
import PROMPT_ASK from "./command/ask.txt"
import PROMPT_SCHEDULE from "./command/schedule.txt"
import PROMPT_GRAPHIFY from "./command/graphify.txt"
import PROMPT_TESTS from "./command/tests.txt"
import PROMPT_VOICE from "./command/voice.txt"
import PROMPT_SECOND_OPINION from "./command/second-opinion.txt"
import PROMPT_UPDATE_DOCS from "./command/update-docs.txt"

export const Plugin = define({
  id: "command",
  effect: Effect.fn(function* (ctx) {
    const location = yield* Location.Service
    yield* ctx.command.transform((draft) => {
      draft.update("init", (command) => {
        command.template = PROMPT_INITIALIZE.replace("${path}", location.project.directory)
        command.description = "guided AGENTS.md setup"
      })
      draft.update("review", (command) => {
        command.template = PROMPT_REVIEW.replace("${path}", location.project.directory)
        command.description = "review changes [commit|branch|pr], defaults to uncommitted"
        command.subtask = true
      })
      draft.update("ask", (command) => {
        command.template = PROMPT_ASK
        command.description = "answer a question about this repo with file:line citations"
        command.subtask = true
      })
      draft.update("schedule", (command) => {
        command.template = PROMPT_SCHEDULE
        command.description = "manage scheduled prompts [create|list|pause|resume|delete]"
      })
      draft.update("graphify", (command) => {
        command.template = PROMPT_GRAPHIFY.replaceAll("${path}", location.project.directory)
        command.description = "build or query this project's knowledge graph"
      })
      draft.update("tests", (command) => {
        command.template = PROMPT_TESTS
        command.description = "write tests for files below the coverage threshold [paths...]"
        command.subtask = true
      })
      draft.update("voice", (command) => {
        command.template = PROMPT_VOICE
        command.description = "dictate into the prompt from an audio file [file]"
        command.subtask = false
      })
      draft.update("second-opinion", (command) => {
        command.template = PROMPT_SECOND_OPINION
        command.description = "answer a question with a second, critical opinion from another model"
        command.subtask = true
      })
      draft.update("update-docs", (command) => {
        command.template = PROMPT_UPDATE_DOCS
        command.description = "update README/docs to match the code since the last release, then open a PR"
        command.agent = "documenter"
        command.subtask = true
      })
    })
  }),
})
