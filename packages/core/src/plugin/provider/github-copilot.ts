import { Effect, Schema } from "effect"
import type { IntegrationOAuthMethodRegistration } from "@coderrupee/plugin/v2/effect/integration"
import { Credential } from "../../credential"
import { InstallationVersion } from "../../installation/version"
import { Integration } from "../../integration"
import { ModelV2 } from "../../model"
import { ProviderV2 } from "../../provider"
import { define } from "../internal"

const integrationID = Integration.ID.make("github-copilot")
const methodID = Integration.MethodID.make("github-copilot")
const clientID = "Ov23li8tweQw6odWQebz"
const pollingSafetyMargin = 3000

const Device = Schema.Struct({
  device_code: Schema.String,
  user_code: Schema.String,
  verification_uri: Schema.String,
  interval: Schema.Number,
})
const Token = Schema.Struct({
  access_token: Schema.String,
})
const TokenPending = Schema.Struct({ error: Schema.String })
const DeviceToken = Schema.Union([Token, TokenPending])

function normalizeDomain(url: string) {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "")
}

function copilotBase(enterpriseUrl?: string) {
  return enterpriseUrl ? `https://copilot-api.${normalizeDomain(enterpriseUrl)}` : "https://api.githubcopilot.com"
}

function githubUrls(domain: string) {
  return {
    deviceCode: `https://${domain}/login/device/code`,
    accessToken: `https://${domain}/login/oauth/access_token`,
  }
}

function request<S extends Schema.Top>(schema: S, url: string, body: unknown) {
  return Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "User-Agent": `coderrupee/${InstallationVersion}`,
        },
        body: JSON.stringify(body),
        signal,
      })
      if (!response.ok) throw new Error(`Request failed: ${response.status}`)
      return Schema.decodeUnknownSync(schema as unknown as Schema.Codec<unknown, unknown, never, never>)(
        await response.json(),
      ) as Schema.Schema.Type<S>
    },
    catch: (cause) => cause,
  })
}

function authorize(domain: string, deploymentType: string) {
  return Effect.gen(function* () {
    const urls = githubUrls(domain)
    const device = yield* request(Device, urls.deviceCode, { client_id: clientID, scope: "read:user" })
    const wait = (seconds: number) => Effect.sleep(seconds * 1000 + pollingSafetyMargin)
    const callback = Effect.gen(function* () {
      let interval = device.interval
      while (true) {
        yield* wait(interval)
        const result = yield* request(DeviceToken, urls.accessToken, {
          client_id: clientID,
          device_code: device.device_code,
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        })
        if ("access_token" in result) {
          return Credential.OAuth.make({
            type: "oauth",
            methodID,
            access: result.access_token,
            refresh: result.access_token,
            expires: 0,
            metadata: deploymentType === "enterprise" ? { enterpriseUrl: domain } : undefined,
          })
        }
        if (result.error === "authorization_pending") continue
        if (result.error === "slow_down") {
          interval += 5
          continue
        }
        return yield* Effect.fail(new Error(`Device authorization failed: ${result.error}`))
      }
    })
    return {
      mode: "auto" as const,
      url: device.verification_uri,
      instructions: `Enter code: ${device.user_code}`,
      callback,
    }
  })
}

const oauth = {
  integrationID,
  method: {
    id: methodID,
    type: "oauth",
    label: "Login with GitHub Copilot",
    prompts: [
      {
        type: "select",
        key: "deploymentType",
        message: "Select GitHub deployment type",
        options: [
          { label: "GitHub.com", value: "github.com", hint: "Public" },
          { label: "GitHub Enterprise", value: "enterprise", hint: "Data residency or self-hosted" },
        ],
      },
      {
        type: "text",
        key: "enterpriseUrl",
        message: "Enter your GitHub Enterprise URL or domain",
        placeholder: "company.ghe.com or https://company.ghe.com",
        when: { key: "deploymentType", op: "eq", value: "enterprise" },
      },
    ],
  },
  authorize: (inputs) =>
    inputs.deploymentType === "enterprise" && !inputs.enterpriseUrl?.trim()
      ? Effect.fail(new Error("URL or domain is required"))
      : authorize(
          inputs.deploymentType === "enterprise" ? normalizeDomain(inputs.enterpriseUrl ?? "") : "github.com",
          inputs.deploymentType ?? "github.com",
        ),
} satisfies IntegrationOAuthMethodRegistration

export const GithubCopilotPlugin = define({
  id: "github-copilot",
  effect: Effect.fn(function* (ctx) {
    yield* ctx.integration.transform((draft) => {
      draft.update("github-copilot", (integration) => {
        integration.name = "GitHub Copilot"
      })
      draft.method.remove("github-copilot", { type: "key" })
      draft.method.update(oauth)
    })
    yield* ctx.catalog.transform(
      Effect.fn(function* (evt) {
        const item = evt.provider.get(ProviderV2.ID.githubCopilot)
        if (!item) return
        const connection = yield* ctx.integration.connection.active("github-copilot")
        const credential = connection
          ? yield* ctx.integration.connection.resolve(connection).pipe(Effect.catch(() => Effect.succeed(undefined)))
          : undefined
        const enterpriseUrl =
          credential?.type === "oauth" && typeof credential.metadata?.enterpriseUrl === "string"
            ? credential.metadata.enterpriseUrl
            : undefined
        if (enterpriseUrl) {
          const base = copilotBase(enterpriseUrl)
          evt.provider.update(item.provider.id, (provider) => {
            if (provider.api.type === "aisdk") provider.api.url = base
          })
          for (const model of item.models.values()) {
            evt.model.update(item.provider.id, model.id, (draft) => {
              if (draft.api.type === "aisdk") draft.api.url = base
            })
          }
        }
        if (!item.models.has(ModelV2.ID.make("gpt-5-chat-latest"))) return
        evt.model.update(item.provider.id, ModelV2.ID.make("gpt-5-chat-latest"), (model) => {
          // This chat-only alias conflicts with the Copilot GPT-5 Responses route,
          // so hide it only for Copilot rather than for every provider catalog.
          model.enabled = false
        })
      }),
    )
    yield* ctx.aisdk.sdk(
      Effect.fn(function* (evt) {
        if (evt.package !== "@ai-sdk/github-copilot") return
        const mod = yield* Effect.promise(() => import("../../github-copilot/copilot-provider"))
        evt.sdk = mod.createOpenaiCompatible(evt.options)
      }),
    )
    yield* ctx.aisdk.language(
      Effect.fn(function* (evt) {
        if (evt.model.providerID !== ProviderV2.ID.githubCopilot) return
        if (evt.sdk.responses === undefined && evt.sdk.chat === undefined) {
          evt.language = evt.sdk.languageModel(evt.model.api.id)
          return
        }
        if (evt.options.endpoint === "responses" && evt.sdk.responses) {
          evt.language = evt.sdk.responses(evt.model.api.id)
          return
        }
        if (evt.options.endpoint === "chat" && evt.sdk.chat) {
          evt.language = evt.sdk.chat(evt.model.api.id)
          return
        }
        const match = /^gpt-(\d+)/.exec(evt.model.api.id)
        // Copilot supports Responses for GPT-5 class models, except mini variants
        // which still need the chat-completions endpoint.
        evt.language =
          match && Number(match[1]) >= 5 && !evt.model.api.id.startsWith("gpt-5-mini") && evt.sdk.responses
            ? evt.sdk.responses(evt.model.api.id)
            : evt.sdk.chat(evt.model.api.id)
      }),
    )
  }),
})
