import { ProjectV2 } from "@coderrupee/core/project"
import { Project } from "@/project/project"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { ProjectNotFoundError } from "@coderrupee/protocol/errors"
import { ServerApi as Api } from "../api"

// The v2 project routes are implemented here rather than in @coderrupee/server because the
// project service (list/update against the local database) belongs to this package.
export const projectV2Handlers = HttpApiBuilder.group(Api, "server.project", (handlers) =>
  Effect.gen(function* () {
    const projects = yield* Project.Service

    return handlers
      .handle("project.list", () => projects.list())
      .handle("project.update", (ctx) =>
        projects
          .update({
            projectID: ctx.params.projectID as ProjectV2.ID,
            name: ctx.payload.name,
            icon: ctx.payload.icon,
            commands: ctx.payload.commands,
          })
          .pipe(
            Effect.catchTag("Project.NotFoundError", (error) =>
              Effect.fail(
                new ProjectNotFoundError({
                  projectID: error.projectID,
                  message: `Project not found: ${error.projectID}`,
                }),
              ),
            ),
          ),
      )
  }),
)
