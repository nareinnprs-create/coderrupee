import { EOL } from "node:os"
import { Cause, Effect } from "effect"
import { effectCmd } from "../effect-cmd"
import { parseServerURL, resolveServerConnection } from "../server-connection"

export function pairingLinks(urls: readonly string[], code: string) {
  return urls.map((url) => new URL(`/auth/connect/${encodeURIComponent(code)}`, url).href)
}

export function parsePairingCode(body: unknown) {
  const raw = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {}
  const nested = typeof raw.data === "object" && raw.data !== null ? (raw.data as Record<string, unknown>) : raw
  if (typeof nested.code !== "string" || !nested.code) throw new Error("Pairing response did not include a code")
  return {
    code: nested.code,
    expiresIn: typeof nested.expires_in === "number" ? nested.expires_in : 300,
  }
}

export const PairCommand = effectCmd({
  command: "pair",
  describe: "print one-time links to connect a browser or app",
  instance: false,
  builder: (yargs) =>
    yargs
      .option("url", {
        type: "string",
        describe: "use this HTTP(S) server URL in pairing links",
      })
      .option("remote", {
        type: "boolean",
        default: false,
        describe: "pair through a remote tunnel (not supported in this build)",
      })
      .option("yes", {
        alias: ["y"],
        type: "boolean",
        default: false,
        describe: "skip confirmation prompts",
      }),
  handler: (args) =>
    Effect.gen(function* () {
      if (args.remote) {
        return yield* Effect.fail(
          new Error(
            [
              "Remote pairing (--remote) is not supported: this build has no OpenTunnel integration and only creates local pairing links.",
              "Run `coderrupee pair` for local links, or set a reachable hostname with `coderrupee service set hostname 0.0.0.0` and pass --url.",
            ].join(EOL),
          ),
        )
      }
      const explicitURL = args.url ? parseServerURL(args.url) : undefined
      const connection = yield* Effect.tryPromise(() => resolveServerConnection())
      const headers = connection.headers
      const response = yield* Effect.tryPromise(() =>
        fetch(new URL("/api/pair", connection.url), {
          method: "POST",
          headers,
        }),
      )
      if (!response.ok) {
        const text = yield* Effect.promise(() => response.text().catch(() => ""))
        return yield* Effect.fail(
          new Error(`Could not create a pairing link: HTTP ${response.status}${text ? ` ${text}` : ""}`),
        )
      }
      const pairing = parsePairingCode(yield* Effect.promise(() => response.json()))
      const urls = yield* Effect.gen(function* () {
        if (explicitURL) return [explicitURL]
        const info = yield* Effect.tryPromise(() =>
          fetch(new URL("/api/info", connection.url), { headers }).then((res) => (res.ok ? res.json() : undefined)),
        ).pipe(Effect.orElseSucceed(() => undefined))
        const listed =
          typeof info === "object" && info !== null && Array.isArray((info as { urls?: unknown }).urls)
            ? ((info as { urls: unknown[] }).urls.filter((item): item is string => typeof item === "string"))
            : []
        return listed.length ? listed : [connection.url]
      })
      const links = pairingLinks(urls, pairing.code)
      const minutes = Math.max(1, Math.round(pairing.expiresIn / 60))
      process.stdout.write(
        [
          "",
          `  Open a link to connect. Links work once and expire in ${minutes} minutes.`,
          "",
          ...(links.length ? links.map((link) => `  ${link}`) : ["  (no server URLs)"]),
          "",
        ].join(EOL) + EOL,
      )
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.sync(() => {
          const error = Cause.squash(cause)
          process.stderr.write((error instanceof Error ? error.message : String(error)) + EOL)
          process.exitCode = 1
        }),
      ),
    ),
})
