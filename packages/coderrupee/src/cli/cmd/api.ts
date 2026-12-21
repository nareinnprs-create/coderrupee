import { EOL } from "node:os"
import { Effect } from "effect"
import { effectCmd, fail } from "../effect-cmd"
import { resolveServerConnection } from "../server-connection"

const methods = new Set(["delete", "get", "head", "options", "patch", "post", "put"])

type Operation = {
  operationId?: string
}

export type OpenApi = {
  paths?: Record<string, Record<string, Operation>>
}

export function resolveOperation(spec: OpenApi, operationID: string, params: Record<string, string>) {
  for (const [path, operations] of Object.entries(spec.paths ?? {})) {
    for (const [method, operation] of Object.entries(operations)) {
      if (!methods.has(method) || operation.operationId !== operationID) continue
      return { method: method.toUpperCase(), path: interpolate(path, params) }
    }
  }
  throw new Error(`Operation not found: ${operationID}`)
}

export function rawRequest(input: readonly string[]) {
  if (input.length !== 2 || !methods.has(input[0].toLowerCase()) || !input[1].startsWith("/")) return
  return { method: input[0].toUpperCase(), path: input[1] }
}

export function interpolate(path: string, params: Record<string, string>) {
  const used = new Set<string>()
  const pathname = path.replaceAll(/\{([^}]+)\}/g, (_, name: string) => {
    const value = params[name]
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`)
    used.add(name)
    return encodeURIComponent(value)
  })
  const query = new URLSearchParams(Object.entries(params).filter(([name]) => !used.has(name))).toString()
  return query ? `${pathname}?${query}` : pathname
}

export async function loadOpenApi(url: string, headers: Record<string, string>) {
  let lastStatus: number | undefined
  let lastError: unknown
  for (const pathname of ["/openapi.json", "/doc"]) {
    try {
      const response = await fetch(new URL(pathname, url), { headers })
      if (response.ok) return (await response.json()) as OpenApi
      lastStatus = response.status
    } catch (error) {
      lastError = error
    }
  }
  if (lastStatus !== undefined) throw new Error(`Failed to load OpenAPI document: HTTP ${lastStatus}`)
  throw new Error(
    `Failed to load OpenAPI document: ${lastError instanceof Error ? lastError.message : String(lastError ?? "unreachable")}`,
  )
}

export async function resolveRequest(
  connection: { url: string; headers: Record<string, string> },
  input: readonly string[],
  params: Record<string, string>,
) {
  const raw = rawRequest(input)
  if (raw) return raw
  if (input.length !== 1) throw new Error("Expected an operation name or an HTTP method and path")
  return resolveOperation(await loadOpenApi(connection.url, connection.headers), input[0], params)
}

export function parseParams(values: readonly string[] | undefined) {
  const params: Record<string, string> = {}
  for (const entry of values ?? []) {
    const index = entry.indexOf("=")
    if (index < 1) throw new Error(`Invalid --param, expected key=value: ${entry}`)
    params[entry.slice(0, index)] = entry.slice(index + 1)
  }
  return params
}

export function formatResponseBody(text: string, contentType: string | null) {
  if (!text) return ""
  if (contentType?.includes("application/json") || /^\s*[\[{]/.test(text)) {
    try {
      return JSON.stringify(JSON.parse(text), null, 2)
    } catch {
      return text
    }
  }
  return text
}

export const ApiCommand = effectCmd({
  command: "api <request..>",
  describe: "make a request to the running server using its OpenAPI document",
  instance: false,
  builder: (yargs) =>
    yargs
      .positional("request", {
        describe: "OpenAPI operation ID, or an HTTP method followed by a path",
        type: "string",
        array: true,
        demandOption: true,
      })
      .option("data", {
        alias: ["d"],
        type: "string",
        describe: "request body",
      })
      .option("header", {
        alias: ["H"],
        type: "string",
        array: true,
        describe: "request header in name:value form (repeatable)",
      })
      .option("param", {
        type: "string",
        array: true,
        describe: "OpenAPI path or query parameter as key=value (repeatable)",
      }),
  handler: (args) =>
    Effect.gen(function* () {
      const connection = yield* Effect.tryPromise({
        try: () => resolveServerConnection(),
        catch: (error) => error instanceof Error ? error.message : String(error),
      }).pipe(Effect.mapError((message) => new CliFailure(message)))
      const request = yield* Effect.tryPromise({
        try: async () => {
          const params = parseParams(args.param)
          return resolveRequest(connection, args.request, params)
        },
        catch: (error) => new CliFailure(error instanceof Error ? error.message : String(error)),
      }).pipe(Effect.mapError((error) => error))
      const headers = new Headers(connection.headers)
      for (const header of args.header ?? []) {
        const index = header.indexOf(":")
        if (index < 1) return yield* fail(`Invalid header, expected name:value: ${header}`)
        headers.set(header.slice(0, index).trim(), header.slice(index + 1).trim())
      }
      const body = args.data
      if (body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json")
      const response = yield* Effect.tryPromise({
        try: () =>
          fetch(new URL(request.path, connection.url), {
            method: request.method,
            headers,
            body,
          }),
        catch: (error) =>
          new CliFailure(`Could not reach ${connection.url}: ${error instanceof Error ? error.message : String(error)}`),
      }).pipe(Effect.mapError((error) => error))
      const text = yield* Effect.promise(() => response.text())
      const output = formatResponseBody(text, response.headers.get("content-type"))
      if (output) process.stdout.write(output + (output.endsWith(EOL) ? "" : EOL))
      if (!response.ok) {
        process.stderr.write(`HTTP ${response.status} ${response.statusText}${EOL}`)
        process.exitCode = 1
      }
    }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          const message = error instanceof Error ? error.message : String(error)
          if (message) process.stderr.write(message + EOL)
          process.exitCode = 1
        }),
      ),
    ),
})

class CliFailure extends Error {}
