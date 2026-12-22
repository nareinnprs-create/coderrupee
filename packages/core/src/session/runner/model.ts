export * as SessionRunnerModel from "./model"

import { makeLocationNode } from "../../effect/app-node"
import { AuthenticationReason, LLMError, type Model } from "@coderrupee/llm"
import * as AnthropicMessages from "@coderrupee/llm/protocols/anthropic-messages"
import * as BedrockConverse from "@coderrupee/llm/protocols/bedrock-converse"
import * as Gemini from "@coderrupee/llm/protocols/gemini"
import * as OpenAICompatibleChat from "@coderrupee/llm/protocols/openai-compatible-chat"
import * as OpenAIResponses from "@coderrupee/llm/protocols/openai-responses"
import { Auth, type AnyRoute, type AuthShape } from "@coderrupee/llm/route"
import { Context, Effect, Layer, Schema } from "effect"
import { Headers } from "effect/http"
import { produce } from "immer"
import { Catalog } from "../../catalog"
import { Credential } from "../../credential"
import { Integration } from "../../integration"
import { ModelV2 } from "../../model"
import { ProviderV2 } from "../../provider"
import { SessionSchema } from "../schema"

export class ModelNotSelectedError extends Schema.TaggedError<ModelNotSelectedError>()(
  "SessionRunnerModel.ModelNotSelectedError",
  {
    sessionID: SessionSchema.ID,
  },
) {
  override get message() {
    return `No model is available for session ${this.sessionID}`
  }
}

export class ModelUnavailableError extends Schema.TaggedError<ModelUnavailableError>()(
  "SessionRunnerModel.ModelUnavailableError",
  {
    providerID: ProviderV2.ID,
    modelID: ModelV2.ID,
  },
) {
  override get message() {
    return `Model unavailable: ${this.providerID}/${this.modelID}`
  }
}

export class VariantUnavailableError extends Schema.TaggedError<VariantUnavailableError>()(
  "SessionRunnerModel.VariantUnavailableError",
  {
    providerID: ProviderV2.ID,
    modelID: ModelV2.ID,
    variant: ModelV2.VariantID,
  },
) {
  override get message() {
    return `Variant unavailable for ${this.providerID}/${this.modelID}: ${this.variant}`
  }
}

export class UnsupportedApiError extends Schema.TaggedError<UnsupportedApiError>()(
  "SessionRunnerModel.UnsupportedApiError",
  {
    providerID: ProviderV2.ID,
    modelID: ModelV2.ID,
    api: Schema.String,
  },
) {
  override get message() {
    return `Unsupported API for ${this.providerID}/${this.modelID}: ${this.api}`
  }
}

export type Error =
  | ModelNotSelectedError
  | ModelUnavailableError
  | VariantUnavailableError
  | UnsupportedApiError
  | Integration.AuthorizationError

export interface Interface {
  readonly resolve: (session: SessionSchema.Info) => Effect.Effect<Model, Error>
}

export class Service extends Context.Service<Service, Interface>()("@coderrupee/v2/SessionRunnerModel") {}

/** Test or embedding seam for supplying a model resolver directly. */
export const layerWith = (resolve: Interface["resolve"]) => Layer.succeed(Service, Service.of({ resolve }))

const apiKey = (model: ModelV2.Info, credential?: Credential.Value) => {
  if (credential?.type === "key") return Auth.value(credential.key)
  if (credential?.type === "oauth") return Auth.value(credential.access)
  const value = model.request.body.apiKey ?? model.api.settings?.apiKey
  if (typeof value === "string") return Auth.value(value)
}

function expandEnv(value: string) {
  return value.replace(/\$\{([^}]+)\}/g, (item, key) => process.env[String(key)] ?? item)
}

const withDefaults = (
  model: ModelV2.Info,
  route: AnyRoute,
  extra?: { readonly body?: Record<string, unknown> },
) => {
  const body = model.request.body
  const httpBody = Object.hasOwn(body, "apiKey")
    ? Object.fromEntries(Object.entries(body).filter(([key]) => key !== "apiKey"))
    : body
  return route.with({
    provider: model.providerID,
    endpoint: model.api.url === undefined ? undefined : { baseURL: expandEnv(model.api.url) },
    headers: model.request.headers,
    http: { body: extra?.body ? { ...extra.body, ...httpBody } : httpBody },
    limits: { context: model.limit.context, output: model.limit.output },
  })
}

const withVariant = (
  model: ModelV2.Info,
  variantID: ModelV2.VariantID | undefined,
): Effect.Effect<ModelV2.Info, VariantUnavailableError> => {
  const id = variantID === "default" || variantID === undefined ? model.request.variant : variantID
  const variant = model.variants.find((item) => item.id === id)
  if (!variant && variantID !== undefined && variantID !== "default")
    return Effect.fail(
      new VariantUnavailableError({
        providerID: model.providerID,
        modelID: model.id,
        variant: variantID,
      }),
    )
  return Effect.succeed(
    variant
      ? produce(model, (draft) => {
          Object.assign(draft.request.headers, variant.headers)
          Object.assign(draft.request.body, variant.body)
        })
      : model,
  )
}

const apiName = (model: ModelV2.Info) =>
  model.api.type === "aisdk" ? `${model.api.type}:${model.api.package}` : model.api.type

const DEFAULT_BASE_URLS: Record<string, string> = {
  "@ai-sdk/mistral": "https://api.mistral.ai/v1",
  "@ai-sdk/groq": "https://api.groq.com/openai/v1",
  "@ai-sdk/deepinfra": "https://api.deepinfra.com/v1/openai",
  "@ai-sdk/cerebras": "https://api.cerebras.ai/v1",
  "@ai-sdk/perplexity": "https://api.perplexity.ai",
  "@ai-sdk/togetherai": "https://api.together.xyz/v1",
  "@ai-sdk/vercel": "https://api.v0.dev/v1",
  "@ai-sdk/cohere": "https://api.cohere.com/compatibility/v1",
  "@ai-sdk/xai": "https://api.x.ai/v1",
  "@openrouter/ai-sdk-provider": "https://openrouter.ai/api/v1",
  "venice-ai-sdk-provider": "https://api.venice.ai/api/v1",
  "@ai-sdk/alibaba": "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
  "@ai-sdk/gateway": "https://ai-gateway.vercel.sh/v1",
  "@ai-sdk/github-copilot": "https://api.githubcopilot.com",
}

const KNOWN_PACKAGES = new Set([
  "@ai-sdk/openai",
  "@ai-sdk/anthropic",
  "@ai-sdk/openai-compatible",
  "@ai-sdk/google",
  "@ai-sdk/google-vertex",
  "@ai-sdk/google-vertex/anthropic",
  "@ai-sdk/azure",
  "@ai-sdk/amazon-bedrock",
  "@ai-sdk/amazon-bedrock/mantle",
  "ai-gateway-provider",
  ...Object.keys(DEFAULT_BASE_URLS),
])

const bearerAuth = (key: ReturnType<typeof apiKey>) => (key === undefined ? Auth.none : Auth.bearer(key))

function googleAdcAuth() {
  return Auth.custom((input) =>
    Effect.tryPromise({
      try: async () => {
        const { GoogleAuth } = await import("google-auth-library")
        const auth = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/cloud-platform"] })
        const client = await auth.getClient()
        const token = await client.getAccessToken()
        if (!token.token) throw new Error("Google ADC returned no access token")
        return Headers.set(input.headers, "authorization", `Bearer ${token.token}`)
      },
      catch: (cause) =>
        new LLMError({
          module: "Auth",
          method: "apply",
          reason: new AuthenticationReason({
            message: `Google ADC authentication failed: ${cause instanceof Error ? cause.message : String(cause)}`,
            kind: "missing",
          }),
        }),
    }),
  )
}

function googleVertexBaseURL(model: ModelV2.Info, packageName: "gemini" | "anthropic") {
  const body = model.request.body
  const project =
    (typeof body.project === "string" ? body.project : undefined) ??
    process.env.GOOGLE_VERTEX_PROJECT ??
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCP_PROJECT ??
    process.env.GCLOUD_PROJECT
  const location = String(
    (typeof body.location === "string" ? body.location : undefined) ??
      process.env.GOOGLE_VERTEX_LOCATION ??
      process.env.GOOGLE_CLOUD_LOCATION ??
      process.env.VERTEX_LOCATION ??
      "us-central1",
  )
  if (!project) return undefined
  if (packageName === "anthropic") {
    const host =
      location === "eu" || location === "us" ? `aiplatform.${location}.rep.googleapis.com` : `${location}-aiplatform.googleapis.com`
    return `https://${host}/v1/projects/${project}/locations/${location}/publishers/anthropic/models`
  }
  const host = location === "global" ? "aiplatform.googleapis.com" : `${location}-aiplatform.googleapis.com`
  return `https://${host}/v1beta1/projects/${project}/locations/${location}/publishers/google`
}

function resolveBedrockModelID(modelID: string, region: string | undefined) {
  if (modelID.startsWith("arn:")) return modelID
  const prefixes = ["global.", "us.", "eu.", "jp.", "apac.", "au."]
  if (prefixes.some((prefix) => modelID.startsWith(prefix))) return modelID
  const resolved = region ?? "us-east-1"
  const prefix = resolved.split("-")[0]
  if (prefix === "us") {
    const needs = ["nova-micro", "nova-lite", "nova-pro", "nova-premier", "nova-2", "claude", "deepseek.r1"].some(
      (item) => modelID.includes(item),
    )
    return needs && !resolved.startsWith("us-gov") ? `us.${modelID}` : modelID
  }
  if (prefix === "eu") {
    const regionNeeds = ["eu-west-1", "eu-west-2", "eu-west-3", "eu-north-1", "eu-central-1", "eu-south-1", "eu-south-2"].some(
      (item) => resolved.includes(item),
    )
    const modelNeeds = ["claude", "nova-lite", "nova-micro", "llama3", "pixtral"].some((item) => modelID.includes(item))
    return regionNeeds && modelNeeds ? `eu.${modelID}` : modelID
  }
  if (prefix !== "ap") return modelID
  if (
    ["ap-southeast-2", "ap-southeast-4"].includes(resolved) &&
    ["anthropic.claude-sonnet-4-5", "anthropic.claude-haiku"].some((item) => modelID.includes(item))
  ) {
    return `au.${modelID}`
  }
  const apPrefix = resolved === "ap-northeast-1" ? "jp" : "apac"
  return ["claude", "nova-lite", "nova-micro", "nova-pro"].some((item) => modelID.includes(item))
    ? `${apPrefix}.${modelID}`
    : modelID
}

function awsCredentials(region: string, profile: string | undefined) {
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    return Effect.succeed({
      region,
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      sessionToken: process.env.AWS_SESSION_TOKEN,
    })
  }
  return Effect.tryPromise(async () => {
    const { fromNodeProviderChain } = await import("@aws-sdk/credential-providers")
    const credentials = await fromNodeProviderChain(profile ? { profile } : {})()
    return {
      region,
      accessKeyId: credentials.accessKeyId,
      secretAccessKey: credentials.secretAccessKey,
      sessionToken: credentials.sessionToken,
    }
  }).pipe(
    Effect.timeout("3 seconds"),
    Effect.catch(() => Effect.succeed(undefined)),
  )
}

function openAiHeaders(credential: Credential.Value | undefined): Record<string, string> {
  if (credential?.type !== "oauth") return {}
  const accountID = credential.metadata?.accountID
  return typeof accountID === "string" ? { "ChatGPT-Account-Id": accountID } : {}
}

const fromCatalogModelEffect = (
  model: ModelV2.Info,
  credential?: Credential.Value,
): Effect.Effect<Model, UnsupportedApiError> =>
  Effect.gen(function* () {
    let resolved =
      credential?.type !== "key" || credential.metadata === undefined
        ? model
        : produce(model, (draft) => {
            Object.assign(draft.request.body, credential.metadata)
          })
    let key = apiKey(resolved, credential)
    if (resolved.api.type !== "aisdk")
      return yield* new UnsupportedApiError({
        providerID: resolved.providerID,
        modelID: resolved.id,
        api: apiName(resolved),
      })

    const pkg = resolved.api.package
    const url = resolved.api.url
    const baseURL = (fallback?: string) => (url ? expandEnv(url) : fallback)
    const fail = () =>
      Effect.fail(
        new UnsupportedApiError({
          providerID: resolved.providerID,
          modelID: resolved.id,
          api: apiName(resolved),
        }),
      )

    if (pkg === "@ai-sdk/openai") {
      const oauth = credential?.type === "oauth"
      const codexURL = oauth && resolved.providerID === ProviderV2.ID.openai ? "https://chatgpt.com/backend-api/codex" : undefined
      const route = OpenAIResponses.route.with({
        provider: resolved.providerID,
        auth: bearerAuth(key),
        ...(url || codexURL ? { endpoint: { baseURL: baseURL(codexURL) } } : {}),
        headers: openAiHeaders(credential),
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "@ai-sdk/anthropic") {
      let oauth = credential?.type === "oauth"
      if (resolved.providerID === "claude-code" && key === undefined) {
        const { readCredentials } = yield* Effect.promise(() => import("../../plugin/provider/claude-code"))
        const stored = yield* Effect.tryPromise(() => readCredentials()).pipe(Effect.catch(() => Effect.succeed(undefined)))
        if (stored) {
          key = Auth.value(stored.accessToken)
          oauth = true
        }
      }
      const auth = oauth && key !== undefined ? Auth.bearer(key) : key === undefined ? Auth.none : Auth.header("x-api-key", key)
      const route = AnthropicMessages.route.with({
        provider: resolved.providerID,
        auth,
        ...(url ? { endpoint: { baseURL: expandEnv(url) } } : {}),
        ...(oauth ? { headers: { "anthropic-beta": "oauth-2025-04-20" } } : {}),
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "@ai-sdk/openai-compatible") {
      if (!url) return yield* fail()
      const route = OpenAICompatibleChat.route.with({
        provider: resolved.providerID,
        auth: bearerAuth(key),
        endpoint: { baseURL: expandEnv(url) },
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "@ai-sdk/google") {
      const route = Gemini.route.with({
        provider: resolved.providerID,
        auth: key === undefined ? Auth.none : Auth.header("x-goog-api-key", key),
        ...(url ? { endpoint: { baseURL: expandEnv(url) } } : {}),
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "@ai-sdk/google-vertex") {
      const vertexURL = googleVertexBaseURL(resolved, "gemini")
      const route = Gemini.route.with({
        provider: resolved.providerID,
        auth: key === undefined ? googleAdcAuth() : Auth.header("x-goog-api-key", key),
        ...(url || vertexURL ? { endpoint: { baseURL: baseURL(vertexURL) } } : {}),
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "@ai-sdk/google-vertex/anthropic") {
      const vertexURL = googleVertexBaseURL(resolved, "anthropic")
      if (!url && !vertexURL) return yield* fail()
      const route = AnthropicMessages.route.with({
        provider: resolved.providerID,
        auth: key === undefined ? googleAdcAuth() : Auth.bearer(key),
        endpoint: {
          baseURL: baseURL(vertexURL),
          path: ({ request }) => `/${encodeURIComponent(request.model.id)}:streamRawPredict`,
        },
      })
      return withDefaults(resolved, route, { body: { anthropic_version: "vertex-2023-10-16" } }).model({
        id: resolved.api.id,
      })
    }

    if (pkg === "@ai-sdk/azure") {
      const resourceName =
        (typeof resolved.request.body.resourceName === "string" ? resolved.request.body.resourceName : undefined) ??
        process.env.AZURE_RESOURCE_NAME
      const azureURL =
        baseURL(resourceName ? `https://${resourceName.trim()}.openai.azure.com/openai/v1` : undefined) ?? undefined
      if (!azureURL) return yield* fail()
      const auth = key === undefined ? Auth.none : Auth.header("api-key", key)
      const route = OpenAIResponses.route.with({
        provider: resolved.providerID,
        auth,
        endpoint: { baseURL: azureURL, query: { "api-version": "v1" } },
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "@ai-sdk/amazon-bedrock") {
      const region =
        (typeof resolved.request.body.region === "string" ? resolved.request.body.region : undefined) ??
        process.env.AWS_REGION ??
        process.env.AWS_DEFAULT_REGION ??
        "us-east-1"
      const profile =
        (typeof resolved.request.body.profile === "string" ? resolved.request.body.profile : undefined) ??
        process.env.AWS_PROFILE
      const endpoint =
        baseURL(
          `https://bedrock-runtime.${region}.amazonaws.com`,
        ) ?? `https://bedrock-runtime.${region}.amazonaws.com`
      const auth: AuthShape =
        key !== undefined
          ? Auth.bearer(key)
          : BedrockConverse.sigV4Auth(yield* awsCredentials(region, profile))
      const route = BedrockConverse.route.with({
        provider: resolved.providerID,
        auth,
        endpoint: { baseURL: endpoint },
      })
      return withDefaults(resolved, route).model({ id: resolveBedrockModelID(resolved.api.id, region) })
    }

    if (pkg === "@ai-sdk/amazon-bedrock/mantle") {
      const region =
        (typeof resolved.request.body.region === "string" ? resolved.request.body.region : undefined) ??
        process.env.AWS_REGION ??
        "us-east-1"
      const route = OpenAICompatibleChat.route.with({
        provider: resolved.providerID,
        auth: bearerAuth(key),
        endpoint: { baseURL: baseURL(`https://bedrock-mantle.${region}.api.aws/v1`)! },
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "ai-gateway-provider") {
      const body = resolved.request.body
      const accountId =
        (typeof body.accountId === "string" ? body.accountId : undefined) ?? process.env.CLOUDFLARE_ACCOUNT_ID
      const gatewayId =
        (typeof body.gatewayId === "string" ? body.gatewayId : undefined) ??
        (typeof body.gateway === "string" ? body.gateway : undefined) ??
        process.env.CLOUDFLARE_GATEWAY_ID
      const gatewayURL =
        url ??
        (accountId && gatewayId
          ? `https://gateway.ai.cloudflare.com/v1/${encodeURIComponent(accountId)}/${encodeURIComponent(gatewayId)}/compat`
          : undefined)
      if (!gatewayURL) return yield* fail()
      const route = OpenAICompatibleChat.route.with({
        provider: resolved.providerID,
        auth: key === undefined ? Auth.none : Auth.bearerHeader("cf-aig-authorization", key),
        endpoint: { baseURL: expandEnv(gatewayURL) },
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    if (pkg === "@ai-sdk/xai") {
      const route = OpenAIResponses.route.with({
        provider: resolved.providerID,
        auth: bearerAuth(key),
        endpoint: { baseURL: baseURL(DEFAULT_BASE_URLS[pkg])! },
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    const compatibleURL = baseURL(DEFAULT_BASE_URLS[pkg] ?? undefined)
    if (compatibleURL) {
      const route = OpenAICompatibleChat.route.with({
        provider: resolved.providerID,
        auth: bearerAuth(key),
        endpoint: { baseURL: compatibleURL },
      })
      return withDefaults(resolved, route).model({ id: resolved.api.id })
    }

    return yield* fail()
  })

export const fromCatalogModel = (
  model: ModelV2.Info,
  credential?: Credential.Value,
): Effect.Effect<Model, UnsupportedApiError> => fromCatalogModelEffect(model, credential)

export const resolve = (session: SessionSchema.Info, model: ModelV2.Info, credential?: Credential.Value) => {
  // Persistent reasoning stays on the root session; subagents inherit the model without it.
  const variant =
    session.parentID !== undefined && session.model?.variant === "persistent" ? undefined : session.model?.variant
  return withVariant(model, variant).pipe(Effect.flatMap((model) => fromCatalogModel(model, credential)))
}

export const supported = (model: ModelV2.Info) => {
  if (model.api.type !== "aisdk") return false
  if (model.api.package === "@ai-sdk/openai-compatible" || model.api.package === "ai-gateway-provider")
    return model.api.url !== undefined
  return KNOWN_PACKAGES.has(model.api.package) || model.api.url !== undefined
}

/** Resolves models from the catalog belonging to the current Location runtime. */
export const locationLayer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const catalog = yield* Catalog.Service
    const integrations = yield* Integration.Service
    return Service.of({
      resolve: Effect.fn("SessionRunnerModel.resolve")(function* (session) {
        // Location plugins populate and filter the catalog asynchronously during layer startup.
        const defaultModel = session.model ? undefined : yield* catalog.model.default()
        const selected = session.model
          ? (yield* catalog.model.available()).find(
              (model) => model.providerID === session.model?.providerID && model.id === session.model.id,
            )
          : defaultModel && supported(defaultModel)
            ? defaultModel
            : (yield* catalog.model.available()).find(supported)
        if (!selected && session.model)
          return yield* new ModelUnavailableError({
            providerID: session.model.providerID,
            modelID: session.model.id,
          })
        if (!selected) return yield* new ModelNotSelectedError({ sessionID: session.id })
        const provider = yield* catalog.provider.get(selected.providerID)
        const connection = yield* integrations.connection.active(
          provider?.integrationID ?? Integration.ID.make(selected.providerID),
        )
        return yield* resolve(
          session,
          selected,
          connection ? yield* integrations.connection.resolve(connection) : undefined,
        )
      }),
    })
  }),
)

export const node = makeLocationNode({ service: Service, layer: locationLayer, deps: [Catalog.node, Integration.node] })
