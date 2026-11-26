import type { ConfigProviderV1 } from "@coderrupee/core/v1/config/provider"
import type { ConfigV1 } from "@coderrupee/core/v1/config/config"

// Local OpenAI-compatible servers expose the model list under /v1/models.
const DISCOVERY_TIMEOUT_MS = 1_500

type LocalModelsConfig = ConfigV1.Info["localModels"]

type DiscoveredModel = NonNullable<ConfigProviderV1.Info["models"]>[string]

/**
 * Provider entries for the local model servers configured under `localModels`.
 * Pure: the same config always yields the same entries. Explicit `provider` config
 * with the same id should win, so merge these under the user's own provider map.
 */
export function localModelProviders(config: { localModels?: LocalModelsConfig }): Record<string, ConfigProviderV1.Info> {
  const entries: Record<string, ConfigProviderV1.Info> = {}
  const ollama = config.localModels?.ollama
  if (ollama)
    entries["ollama"] = {
      npm: "@ai-sdk/openai-compatible",
      name: "Ollama (local)",
      options: { baseURL: openAiBaseURL(ollama.url) },
    }
  const lmstudio = config.localModels?.lmstudio
  if (lmstudio)
    entries["lmstudio"] = {
      npm: "@ai-sdk/openai-compatible",
      name: "LM Studio (local)",
      options: { baseURL: openAiBaseURL(lmstudio.url) },
    }
  return entries
}

function openAiBaseURL(url: string) {
  const trimmed = url.replace(/\/+$/, "")
  return trimmed.endsWith("/v1") ? trimmed : `${trimmed}/v1`
}

type ModelListResponse = { data?: { id?: string }[] }

/**
 * Best-effort model discovery against a local OpenAI-compatible server.
 * Resolves to an empty map when the server is unreachable — a preset without
 * discovered models is inert, never a startup failure.
 */
export async function discoverLocalModels(baseURL: string): Promise<Record<string, DiscoveredModel>> {
  // Race an explicit timer: AbortSignal.timeout does not reliably abort in-flight Bun fetches on Windows.
  const timeout = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), DISCOVERY_TIMEOUT_MS))
  const response = await Promise.race([
    fetch(`${baseURL.replace(/\/+$/, "")}/models`).catch(() => undefined),
    timeout,
  ])
  if (!response?.ok) return {}
  const body = (await response.json().catch(() => undefined)) as ModelListResponse | undefined
  if (!body?.data) return {}
  return Object.fromEntries(
    body.data
      .filter((model): model is { id: string } => typeof model?.id === "string")
      .map((model) => [model.id, {}]),
  )
}

export * as LocalModels from "./local-models"
