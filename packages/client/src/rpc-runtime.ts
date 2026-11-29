export * as RpcRuntime from "./rpc-runtime.js"

import type { Rpc } from "@coderrupee/schema/rpc"
import type { CoderRupeeEvent } from "@coderrupee/protocol/groups/event"
import { isRpcError, isRpcInternalError } from "./promise/generated/types.js"
import { Effect, Schema } from "effect"

type RpcEventManifest = Extract<CoderRupeeEvent, { type: `rpc.${string}` }>
// The event manifest may not carry rpc.* entries yet; keep the wire shape for RPC transports that emit them.
export type RpcEvent = RpcEventManifest extends never
  ? { readonly type: `rpc.${string}`; readonly data: unknown }
  : RpcEventManifest

export function read(schema: Rpc.Method["output"], value: unknown) {
  // Standard Schema results have already been parsed by the server.
  return Schema.isSchema(schema) ? Schema.decodeUnknownEffect(schema)(value) : Effect.succeed(value)
}

export function readError(method: Rpc.Method, error: unknown): Effect.Effect<never, unknown> {
  if (!isRpcError(error) && !isRpcInternalError(error)) return Effect.fail(error)
  const schema = method.errors?.[error.type]
  if (!method.errors || !Object.hasOwn(method.errors, error.type) || schema === undefined) {
    return Effect.fail(
      error.data === undefined
        ? { type: error.type, message: error.message }
        : { type: error.type, message: error.message, data: error.data },
    )
  }
  return read(schema, error.data).pipe(
    Effect.catch((cause) => Effect.die(cause)),
    Effect.flatMap((data) =>
      Effect.fail(
        data === undefined
          ? { type: error.type, message: error.message }
          : { type: error.type, message: error.message, data },
      ),
    ),
  )
}

export const event = Effect.fn("Client.Rpc.event")(function* <
  D extends Rpc.Definition,
  Name extends keyof D["events"] & string,
>(
  definition: D,
  name: Name,
  schema: Rpc.EventDefinition,
  event: RpcEvent,
): Effect.fn.Return<Rpc.EventPayload<D, Name>, unknown> {
  const data = yield* read(schema.schema, event.data)
  // SAFETY: The event type was selected by the caller and data was decoded with this event's schema.
  // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion
  return {
    ...event,
    type: eventType(definition, name),
    data,
  } as Rpc.EventPayload<D, Name>
})

export function eventType<const D extends Rpc.Definition, const Name extends keyof D["events"] & string>(
  definition: D,
  name: Name,
): `rpc.${D["id"]}.${Name}` {
  return `rpc.${definition.id}.${name}`
}
