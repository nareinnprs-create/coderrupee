import { Project } from "@coderrupee/schema/project"
import { AbsolutePath } from "@coderrupee/schema/schema"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiError, HttpApiGroup, OpenApi } from "effect/http-api"

export const ProjectListQuery = Schema.Struct({
  archived: Schema.optional(Schema.Boolean),
}).annotate({ identifier: "ProjectListQuery" })

export const ProjectUpdateInput = Schema.Struct({
  // Sent by the generated client for compatibility; the project is addressed by id.
  canonical: Schema.optional(AbsolutePath),
  name: Schema.optional(Schema.String),
  icon: Schema.optional(Project.Icon),
  commands: Schema.optional(Project.Commands),
}).annotate({ identifier: "ProjectUpdateInput" })

export const ProjectGroup = HttpApiGroup.make("server.project")
  .add(
    HttpApiEndpoint.get("project.list", "/api/project", {
      query: ProjectListQuery,
      success: Schema.Array(Project.Info),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.project.list",
        summary: "List projects",
        description: "Retrieve every known project, newest activity first.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.patch("project.update", "/api/project/:projectID", {
      params: Schema.Struct({ projectID: Project.ID }),
      payload: ProjectUpdateInput,
      success: Project.Info,
      error: HttpApiError.NotFound,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "v2.project.update",
        summary: "Update project",
        description: "Rename a project or change its icon and commands.",
      }),
    ),
  )
