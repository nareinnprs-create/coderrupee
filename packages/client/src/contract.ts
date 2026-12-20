import { makeDefaultApi } from "@coderrupee/protocol/api"
import { InvalidRequestError, SessionNotFoundError } from "@coderrupee/protocol/errors"
import { HttpApiMiddleware } from "effect/http-api"

class LocationMiddleware extends HttpApiMiddleware.Service<LocationMiddleware>()(
  "@coderrupee/client/LocationMiddleware",
) {}

class SessionLocationMiddleware extends HttpApiMiddleware.Service<SessionLocationMiddleware>()(
  "@coderrupee/client/SessionLocationMiddleware",
  { error: [InvalidRequestError, SessionNotFoundError] },
) {}

export const ClientApi = makeDefaultApi({
  locationMiddleware: LocationMiddleware,
  sessionLocationMiddleware: SessionLocationMiddleware,
})

export const groupNames = {
  "server.health": "health",
  "server.debug": "debug",
  "server.location": "location",
  "server.agent": "agents",
  "server.session": "sessions",
  "server.message": "messages",
  "server.model": "models",
  "server.provider": "providers",
  "server.integration": "integrations",
  "server.credential": "credentials",
  "server.permission": "permissions",
  "server.fs": "files",
  "server.command": "commands",
  "server.skill": "skills",
  "server.event": "events",
  "server.pty": "ptys",
  "server.question": "questions",
  "server.reference": "references",
  "server.projectCopy": "projectCopies",
  "server.stats": "stats",
  "server.job": "jobs",
} as const

export const endpointNames = {
  "session.messages": "list",
  "session.inbox.list": "inbox.list",
  "session.inbox.cancel": "inbox.cancel",
  "session.inbox.update": "inbox.update",
  "session.form.list": "form.list",
  "session.form.create": "form.create",
  "session.form.get": "form.get",
  "session.form.reply": "form.reply",
  "session.form.cancel": "form.cancel",
  "integration.connect.key": "connectKey",
  "integration.connect.oauth": "connectOauth",
  "integration.attempt.status": "attemptStatus",
  "integration.attempt.complete": "attemptComplete",
  "integration.attempt.cancel": "attemptCancel",
  "permission.request.list": "listRequests",
  "permission.saved.list": "listSaved",
  "permission.saved.remove": "removeSaved",
  "question.request.list": "listRequests",
} as const

// skill.file is a wildcard binary route; the generator only supports JSON/wildcard paths through its
// dedicated Effect adapter, which this fork does not emit.
export const omitEndpoints = new Set(["fs.read", "pty.connect", "pty.connectToken", "media.blob", "skill.file"])

