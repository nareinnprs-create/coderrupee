import { Effect, Schema } from "effect"
import * as Tool from "./tool"
import { claimFor, ownerForSession, releaseFor } from "@/server/team"

const Parameters = Schema.Struct({
  path: Schema.String.annotate({ description: "File or directory you are about to change" }),
  eta: Schema.optional(Schema.String).annotate({ description: "When you expect to be done, such as '20m'" }),
  release: Schema.optional(Schema.Boolean).annotate({ description: "Release your claim instead of taking one" }),
})

export const ClaimTool = Tool.define(
  "claim",
  Effect.succeed({
    description:
      "Claim a file or directory before a risky edit, or release your claim. If another session already claimed it, the result names the owner and ETA instead of taking the claim.",
    parameters: Parameters,
    execute: (params: Schema.Schema.Type<typeof Parameters>, ctx: Tool.Context) =>
      Effect.gen(function* () {
        const owner = ownerForSession(ctx.sessionID) ?? process.env.CODERRUPEE_OWNER ?? "local"

        if (params.release) {
          const released = releaseFor({ path: params.path, owner })
          return {
            title: released ? `Released ${params.path}` : `Not yours: ${params.path}`,
            output: released ? `Released the claim on ${params.path}.` : `${params.path} is not claimed by ${owner}.`,
            metadata: {},
          }
        }

        const result = claimFor({ path: params.path, owner, sessionID: ctx.sessionID, eta: params.eta })
        if (result.conflict) {
          const eta = result.conflict.eta ? `, ETA ${result.conflict.eta}` : ""
          return {
            title: `Claimed by ${result.conflict.owner}`,
            output: `${params.path} is claimed by ${result.conflict.owner}${eta}. Coordinate before editing it.`,
            metadata: {},
          }
        }

        return {
          title: `Claimed ${params.path}`,
          output: `Claimed ${params.path} for ${owner}${params.eta ? `, ETA ${params.eta}` : ""}.`,
          metadata: {},
        }
      }),
  }),
)
