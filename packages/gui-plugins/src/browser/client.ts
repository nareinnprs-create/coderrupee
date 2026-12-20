import { CoderRupee, type RpcCallInput, type RpcCallOptions } from "@coderrupee/client/promise"
import { Effect, Schema, Stream } from "effect"
import { Browser } from "@coderrupee/plugin-browser/rpc"
import type { Rpc } from "@coderrupee/schema/rpc"

const methods = Browser.Definition.methods
type MethodName = keyof typeof methods

/** The browser pane's Effect view of the server client; RPC rides the promise transport and failures become Effect failures. */
export function makeBrowserPaneClient(options: { readonly baseUrl: string; readonly headers?: HeadersInit }) {
  const raw = CoderRupee.make(options)
  const call = <M extends MethodName>(
    method: M,
    input: Rpc.Input<(typeof methods)[M]["input"]>,
    callOptions?: RpcCallOptions,
  ): Effect.Effect<Rpc.Output<(typeof methods)[M]["output"]>, unknown> =>
    // Preserve the rejection itself: pane.ts classifies rpc.unavailable and SessionNotFoundError, which Effect's
    // default UnknownError wrapper would hide.
    Effect.tryPromise({
      try: () =>
        raw.rpc.call(
          { rpcID: Browser.Definition.id, method, location: callOptions?.location, ...payload(input) },
          { signal: callOptions?.signal, headers: callOptions?.headers },
        ),
      catch: (error) => error,
    }).pipe(
      Effect.map((result) =>
        // SAFETY: the server produced `result.output` with this method's schema, so its decoded shape is this method's Type.
        // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion
        Schema.decodeUnknownSync(methods[method].output)(result.output) as Rpc.Output<(typeof methods)[M]["output"]>,
      ),
    )
  return {
    session: {
      get: (input: Parameters<typeof raw.session.get>[0]) =>
        Effect.tryPromise({ try: () => raw.session.get(input), catch: (error) => error }),
    },
    plugin: {
      list: (input?: Parameters<typeof raw.plugin.list>[0]) =>
        Effect.tryPromise({ try: () => raw.plugin.list(input), catch: (error) => error }),
    },
    rpc: {
      attach: (input: Rpc.Input<(typeof methods)["attach"]["input"]>, callOptions?: RpcCallOptions) =>
        call("attach", input, callOptions),
      command: (input: Rpc.Input<(typeof methods)["command"]["input"]>, callOptions?: RpcCallOptions) =>
        call("command", input, callOptions),
      result: (input: Rpc.Input<(typeof methods)["result"]["input"]>, callOptions?: RpcCallOptions) =>
        call("result", input, callOptions),
      state: (input: Rpc.Input<(typeof methods)["state"]["input"]>, callOptions?: RpcCallOptions) =>
        call("state", input, callOptions),
      "tunnel.open": (input: Rpc.Input<(typeof methods)["tunnel.open"]["input"]>, callOptions?: RpcCallOptions) =>
        call("tunnel.open", input, callOptions),
      "tunnel.read": (input: Rpc.Input<(typeof methods)["tunnel.read"]["input"]>, callOptions?: RpcCallOptions) =>
        call("tunnel.read", input, callOptions),
      "tunnel.write": (input: Rpc.Input<(typeof methods)["tunnel.write"]["input"]>, callOptions?: RpcCallOptions) =>
        call("tunnel.write", input, callOptions),
      "tunnel.close": (input: Rpc.Input<(typeof methods)["tunnel.close"]["input"]>, callOptions?: RpcCallOptions) =>
        call("tunnel.close", input, callOptions),
    },
    event: { subscribe: () => Stream.fromAsyncIterable(raw.event.subscribe(), (error) => error) },
  }
}

function payload(input: unknown) {
  // SAFETY: the caller's input was checked against its method's input schema; the wire carries its JSON shape unchanged.
  // oxlint-disable-next-line typescript-eslint/no-unsafe-type-assertion
  return { input: input as RpcCallInput["input"] }
}
