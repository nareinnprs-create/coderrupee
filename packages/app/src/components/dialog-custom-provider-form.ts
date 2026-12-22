const PROVIDER_ID = /^[a-z0-9][a-z0-9-_]*$/
const OPENAI_COMPATIBLE = "@ai-sdk/openai-compatible"

type Translator = (key: string, vars?: Record<string, string | number | boolean>) => string

export type ProviderConfigKey = "provider" | "providers"

export type ProviderConfigMap = Record<string, unknown>

export type ProviderConfigSource = {
  provider?: ProviderConfigMap
  providers?: ProviderConfigMap
  disabled_providers?: string[]
  enabled_providers?: string[]
  localModels?: Record<string, unknown>
}

export type ModelErr = {
  id?: string
  name?: string
}

export type HeaderErr = {
  key?: string
  value?: string
}

export type ModelRow = {
  row: string
  id: string
  name: string
  /** Model ID in the loaded config; present on existing models and locked while editing. */
  originalID?: string
  err: ModelErr
}

export type HeaderRow = {
  row: string
  key: string
  value: string
  /** Header name in the loaded config, used to tell a preserved redacted value from a renamed one. */
  originalKey?: string
  /** The loaded value was redacted by the server; blank means preserve unless the row is removed. */
  redacted?: boolean
  err: HeaderErr
}

export type FormState = {
  providerID: string
  name: string
  baseURL: string
  apiKey: string
  /** An API key already exists in config; blank input preserves it. */
  apiKeyPresent?: boolean
  /** The user explicitly removed the existing API key. */
  apiKeyClear?: boolean
  models: ModelRow[]
  headers: HeaderRow[]
  err: {
    providerID?: string
    name?: string
    baseURL?: string
  }
}

type ValidateArgs = {
  form: FormState
  t: Translator
  disabledProviders: string[]
  existingProviderIDs: Set<string>
  /** The custom provider being edited, whose own ID is allowed. */
  editingID?: string
  /** Full existing config for the provider being edited, so untouched fields survive. */
  existing?: ProviderConfigMap
}

export const DEFAULT_MODEL_LIMITS = { context: 128000, output: 8192 }

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

export function isRedactedSecret(value: unknown): boolean {
  if (typeof value !== "string") return false
  const normalized = value.trim().toLowerCase()
  return (
    normalized === "[redacted]" ||
    normalized === "redacted" ||
    normalized === "***" ||
    normalized === "********" ||
    normalized === "<redacted>"
  )
}

export function validateCustomProvider(input: ValidateArgs) {
  const providerID = (input.editingID ?? input.form.providerID).trim()
  const name = input.form.name.trim()
  const baseURL = input.form.baseURL.trim()
  const apiKey = input.form.apiKey.trim()

  const env = apiKey.match(/^\{env:([^}]+)\}$/)?.[1]?.trim()
  const key = apiKey && !env ? apiKey : undefined

  const idError = !providerID
    ? input.t("provider.custom.error.providerID.required")
    : !PROVIDER_ID.test(providerID)
      ? input.t("provider.custom.error.providerID.format")
      : undefined

  const nameError = !name ? input.t("provider.custom.error.name.required") : undefined
  const urlError = !baseURL
    ? input.t("provider.custom.error.baseURL.required")
    : !/^https?:\/\//.test(baseURL)
      ? input.t("provider.custom.error.baseURL.format")
      : undefined

  const disabled = input.disabledProviders.includes(providerID)
  const existsError = idError
    ? undefined
    : providerID !== input.editingID && input.existingProviderIDs.has(providerID) && !disabled
      ? input.t("provider.custom.error.providerID.exists")
      : undefined

  const existingModels = isRecord(input.existing?.models) ? input.existing.models : {}
  const seenModels = new Set<string>()
  const models = input.form.models.map((m) => {
    const id = m.id.trim()
    const idError = !id
      ? input.t("provider.custom.error.required")
      : seenModels.has(id)
        ? input.t("provider.custom.error.duplicate")
        : (() => {
            seenModels.add(id)
            return undefined
          })()
    const nameError = !m.name.trim() ? input.t("provider.custom.error.required") : undefined
    return { id: idError, name: nameError }
  })
  const modelsValid = models.every((m) => !m.id && !m.name)
  const modelConfig = Object.fromEntries(
    input.form.models.map((m) => {
      const id = m.id.trim()
      const existing = existingModels[m.originalID ?? id]
      // Keep every field of an existing model; only a new model gets default limits.
      const value = isRecord(existing)
        ? { ...existing, name: m.name.trim() }
        : { name: m.name.trim(), limit: { ...DEFAULT_MODEL_LIMITS } }
      return [id, value]
    }),
  )

  const seenHeaders = new Set<string>()
  const headers = input.form.headers.map((h) => {
    const key = h.key.trim()
    const value = h.value.trim()
    const preserved = !!h.redacted && value === "" && key === h.originalKey?.trim()

    if (!key && !value) return {}
    const keyError = !key
      ? input.t("provider.custom.error.required")
      : seenHeaders.has(key.toLowerCase())
        ? input.t("provider.custom.error.duplicate")
        : (() => {
            seenHeaders.add(key.toLowerCase())
            return undefined
          })()
    const valueError = !value && !preserved ? input.t("provider.custom.error.required") : undefined
    return { key: keyError, value: valueError }
  })
  const headersValid = headers.every((h) => !h.key && !h.value)
  const headerConfig = Object.fromEntries(
    input.form.headers
      .map((h) => ({ key: h.key.trim(), value: h.value.trim(), preserved: !!h.redacted && h.value.trim() === "" }))
      .filter((h) => !!h.key && !!h.value && !h.preserved)
      .map((h) => [h.key, h.value]),
  )

  const err = {
    providerID: idError ?? existsError,
    name: nameError,
    baseURL: urlError,
  }

  const ok = !idError && !existsError && !nameError && !urlError && modelsValid && headersValid
  if (!ok) return { err, models, headers }

  const existing = isRecord(input.existing) ? input.existing : {}
  const existingOptions = isRecord(existing.options) ? existing.options : {}
  const { apiKey: existingApiKey, ...existingOptionRest } = existingOptions
  const preservedKey = existingApiKey !== undefined && !isRedactedSecret(existingApiKey)
  const nextOptions = isRecord(input.existing)
    ? {
        ...existingOptionRest,
        ...(preservedKey ? { apiKey: existingApiKey } : {}),
        baseURL,
        ...(key ? { apiKey: key } : {}),
        ...(Object.keys(headerConfig).length || isRecord(existingOptions.headers) ? { headers: headerConfig } : {}),
      }
    : {
        baseURL,
        ...(key ? { apiKey: key } : {}),
        ...(Object.keys(headerConfig).length ? { headers: headerConfig } : {}),
      }

  return {
    err,
    models,
    headers,
    result: {
      providerID,
      name,
      key,
      config: {
        ...(isRecord(input.existing) ? existing : {}),
        npm: OPENAI_COMPATIBLE,
        name,
        ...(env ? { env: [env] } : Array.isArray(existing.env) ? { env: existing.env } : {}),
        options: nextOptions,
        models: modelConfig,
      },
    },
  }
}

export function customProviderConfigEntries(config: ProviderConfigSource) {
  const entries = new Map<string, { id: string; entry: ProviderConfigMap; sourceKey: ProviderConfigKey }>()
  for (const [id, entry] of Object.entries(config.provider ?? {})) {
    if (isRecord(entry)) entries.set(id, { id, entry, sourceKey: "provider" })
  }
  for (const [id, entry] of Object.entries(config.providers ?? {})) {
    if (isRecord(entry)) entries.set(id, { id, entry, sourceKey: "providers" })
  }
  return [...entries.values()]
}

export function isCustomProvider(entry: ProviderConfigMap) {
  return (
    entry.npm === OPENAI_COMPATIBLE ||
    entry.package === OPENAI_COMPATIBLE ||
    (isRecord(entry.api) && entry.api.package === OPENAI_COMPATIBLE)
  )
}

export function customProviderFormValues(entry: ProviderConfigMap, sourceKey: ProviderConfigKey) {
  const options = isRecord(entry.options) ? entry.options : {}
  const api = isRecord(entry.api) ? entry.api : {}
  const apiSettings = isRecord(api.settings) ? api.settings : {}
  const request = isRecord(entry.request) ? entry.request : {}
  const body = isRecord(request.body) ? request.body : {}
  const requestHeaders = isRecord(request.headers) ? request.headers : {}

  const v2 = sourceKey === "providers"
  const baseURL = v2
    ? typeof api.url === "string"
      ? api.url
      : typeof body.baseURL === "string"
        ? body.baseURL
        : ""
    : typeof options.baseURL === "string"
      ? options.baseURL
      : ""

  const apiKeyPresent = v2
    ? Object.hasOwn(apiSettings, "apiKey") ||
      Object.hasOwn(body, "apiKey") ||
      Object.entries(requestHeaders).some(
        ([key, value]) =>
          (key.toLowerCase() === "authorization" || key.toLowerCase() === "x-api-key") && typeof value === "string",
      )
    : Object.hasOwn(options, "apiKey")

  const rawHeaders = v2 ? requestHeaders : isRecord(options.headers) ? options.headers : {}
  const headers = Object.entries(rawHeaders)
    .filter((pair): pair is [string, string] => typeof pair[1] === "string")
    .filter(([key]) => !v2 || !apiKeyPresent || key.toLowerCase() !== "authorization")
    .map(([key, value]) => ({
      ...headerRow(),
      key,
      originalKey: key,
      value: isRedactedSecret(value) ? "" : value,
      ...(isRedactedSecret(value) ? { redacted: true } : {}),
    }))

  const models = isRecord(entry.models)
    ? Object.entries(entry.models).map(([modelID, value]) => ({
        ...modelRow(),
        id: modelID,
        originalID: modelID,
        name: isRecord(value) && typeof value.name === "string" ? value.name : modelID,
      }))
    : []

  return {
    name: typeof entry.name === "string" ? entry.name : "",
    baseURL,
    apiKey: "",
    apiKeyPresent,
    models: models.length ? models : [modelRow()],
    headers: headers.length ? headers : [headerRow()],
  }
}

type BuildPatchArgs = {
  form: FormState
  existing?: ProviderConfigMap
  sourceKey: ProviderConfigKey
  disabledProviders: string[]
  editingID?: string
}

export function buildCustomProviderPatch(input: BuildPatchArgs) {
  const existing = isRecord(input.existing) ? input.existing : undefined
  const sourceKey = existing ? input.sourceKey : "provider"
  const id = (input.editingID ?? input.form.providerID).trim()
  const name = input.form.name.trim()
  const baseURL = input.form.baseURL.trim()
  const apiKey = input.form.apiKey.trim()
  const env = apiKey.match(/^\{env:([^}]+)\}$/)?.[1]?.trim()
  const key = apiKey && !env ? apiKey : undefined
  const clearKey = !!existing && !!input.form.apiKeyClear && !apiKey

  const existingModels = isRecord(existing?.models) ? existing.models : {}
  const nextModelIDs = new Set(input.form.models.map((row) => row.id.trim()).filter(Boolean))
  const models: Record<string, unknown> = {}
  for (const row of input.form.models) {
    const modelID = row.id.trim()
    if (!modelID) continue
    const existingID = row.originalID ?? modelID
    const base = existingModels[existingID]
    models[modelID] = isRecord(base)
      ? { name: row.name.trim() }
      : { name: row.name.trim(), limit: { ...DEFAULT_MODEL_LIMITS } }
    if (existingID !== modelID) models[existingID] = null
  }
  for (const existingID of Object.keys(existingModels)) {
    if (!nextModelIDs.has(existingID)) models[existingID] = null
  }

  const headerPatch = (existingHeaders: Record<string, unknown>, extraPreserved?: ReadonlySet<string>) => {
    const next = new Map<string, string>()
    const preserved = new Set<string>(extraPreserved ?? [])
    for (const row of input.form.headers) {
      const key = row.key.trim()
      const value = row.value.trim()
      if (!key) continue
      if (row.redacted && value === "" && key === row.originalKey?.trim()) {
        preserved.add(key)
        continue
      }
      if (value) next.set(key, value)
    }
    const patch: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(existingHeaders)) {
      if (typeof value !== "string") continue
      if (preserved.has(key)) continue
      if (!next.has(key)) patch[key] = null
    }
    for (const [key, value] of next) patch[key] = value
    return patch
  }

  if (sourceKey === "providers") {
    const api = isRecord(existing?.api) ? existing.api : {}
    const settings = isRecord(api.settings) ? api.settings : {}
    const request = isRecord(existing?.request) ? existing.request : {}
    const body = isRecord(request.body) ? request.body : {}
    const existingHeaders = isRecord(request.headers) ? request.headers : {}
    const authorizationKey = Object.keys(existingHeaders).find((key) => key.toLowerCase() === "authorization")
    // A hidden Authorization header may be derived from the inline key; preserve it unless the key changes.
    const preserved = new Set<string>()
    if (input.form.apiKeyPresent && authorizationKey) preserved.add(authorizationKey)
    const headers = headerPatch(existingHeaders, preserved)

    // Keep the existing Authorization header in step with an inline key that lives in settings/body.
    if (key && authorizationKey) headers[authorizationKey] = `Bearer ${key}`
    if (clearKey && authorizationKey) headers[authorizationKey] = null

    const apiPatch: Record<string, unknown> = {
      ...(isRecord(existing?.api) ? {} : { type: "aisdk", package: OPENAI_COMPATIBLE }),
      url: baseURL,
      ...(key ? { settings: { apiKey: key } } : {}),
      ...(clearKey ? { settings: { apiKey: null } } : {}),
    }
    const bodyPatch: Record<string, unknown> = {}
    if (Object.hasOwn(body, "apiKey")) {
      if (key) bodyPatch.apiKey = key
      if (clearKey) bodyPatch.apiKey = null
    }
    const requestPatch: Record<string, unknown> = {}
    if (Object.keys(headers).length) requestPatch.headers = headers
    if (Object.keys(bodyPatch).length) requestPatch.body = bodyPatch

    const next: Record<string, unknown> = {
      name,
      api: apiPatch,
      ...(env ? { env: [env] } : {}),
      models,
      ...(Object.keys(requestPatch).length ? { request: requestPatch } : {}),
    }
    // settings may be undefined above; keep the patch minimal when untouched.
    if (!key && !clearKey) delete (apiPatch as Record<string, unknown>).settings

    return {
      providerID: id,
      name,
      key,
      env,
      clearKey,
      removedModels: Object.entries(models)
        .filter(([, value]) => value === null)
        .map(([modelID]) => modelID),
      removedHeaders: Object.entries(headers)
        .filter(([, value]) => value === null)
        .map(([header]) => header),
      config: next,
      patch: {
        providers: { [id]: next },
        ...(existing
          ? {}
          : {
              disabled_providers: input.disabledProviders.filter((providerID) => providerID !== id),
            }),
      } satisfies Record<string, unknown>,
    }
  }

  const existingOptions = isRecord(existing?.options) ? existing.options : {}
  const existingHeaders = isRecord(existingOptions.headers) ? existingOptions.headers : {}
  const headers = headerPatch(existingHeaders)
  const optionsPatch: Record<string, unknown> = {
    baseURL,
    ...(key ? { apiKey: key } : {}),
    ...(clearKey ? { apiKey: null } : {}),
    ...(Object.keys(headers).length ? { headers } : {}),
  }
  const next: Record<string, unknown> = {
    ...(existing ?? {}),
    npm: OPENAI_COMPATIBLE,
    name,
    ...(env ? { env: [env] } : Array.isArray(existing?.env) ? { env: existing.env } : {}),
    options: { ...existingOptions, ...optionsPatch },
    models: { ...existingModels, ...models },
  }

  return {
    providerID: id,
    name,
    key,
    env,
    clearKey,
    removedModels: Object.entries(models)
      .filter(([, value]) => value === null)
      .map(([modelID]) => modelID),
    removedHeaders: Object.entries(headers)
      .filter(([, value]) => value === null)
      .map(([header]) => header),
    config: next,
    patch: {
      provider: { [id]: { name, npm: OPENAI_COMPATIBLE, ...(env ? { env: [env] } : {}), options: optionsPatch, models } },
      ...(existing
        ? {}
        : {
            disabled_providers: input.disabledProviders.filter((providerID) => providerID !== id),
          }),
    } satisfies Record<string, unknown>,
  }
}

export function buildCustomProviderDeletePatch(
  id: string,
  sourceKey: ProviderConfigKey,
  config: ProviderConfigSource,
): Record<string, unknown> {
  const patch: Record<string, unknown> = { [sourceKey]: { [id]: null } }
  if (config.disabled_providers?.includes(id)) {
    patch.disabled_providers = config.disabled_providers.filter((providerID) => providerID !== id)
  }
  if (config.enabled_providers?.includes(id)) {
    patch.enabled_providers = config.enabled_providers.filter((providerID) => providerID !== id)
  }
  return patch
}

export function isProviderDisabled(
  id: string,
  entry: ProviderConfigMap | undefined,
  config: ProviderConfigSource,
): boolean {
  if (config.disabled_providers?.includes(id)) return true
  if (entry?.disabled === true) return true
  if (config.enabled_providers && !config.enabled_providers.includes(id)) return true
  return false
}

export function buildProviderEnabledPatch(
  id: string,
  enabled: boolean,
  config: ProviderConfigSource,
  entry?: ProviderConfigMap,
  sourceKey: ProviderConfigKey = "provider",
): Record<string, unknown> {
  const disabled = (config.disabled_providers ?? []).filter((providerID) => providerID !== id)
  if (!enabled) disabled.push(id)
  const patch: Record<string, unknown> = { disabled_providers: disabled }

  if (enabled && config.enabled_providers && !config.enabled_providers.includes(id)) {
    patch.enabled_providers = [...config.enabled_providers, id]
  }
  if (enabled && sourceKey === "providers" && entry?.disabled === true) {
    patch.providers = { [id]: { disabled: false } }
  }
  return patch
}

export function inlineCredentialPatch(
  id: string,
  entry: ProviderConfigMap,
  sourceKey: ProviderConfigKey,
): Record<string, unknown> | undefined {
  if (sourceKey === "providers") {
    const api = isRecord(entry.api) ? entry.api : {}
    const settings = isRecord(api.settings) ? api.settings : {}
    const request = isRecord(entry.request) ? entry.request : {}
    const body = isRecord(request.body) ? request.body : {}
    const headers = isRecord(request.headers) ? request.headers : {}
    const secretHeaders = Object.keys(headers).filter((key) => {
      const name = key.toLowerCase()
      return name === "authorization" || name === "x-api-key"
    })
    const apiPatch: Record<string, unknown> = {}
    if (Object.hasOwn(settings, "apiKey")) apiPatch.settings = { apiKey: null }
    const bodyPatch = Object.hasOwn(body, "apiKey") ? { apiKey: null } : undefined
    const headerPatch = secretHeaders.length ? Object.fromEntries(secretHeaders.map((key) => [key, null])) : undefined
    const requestPatch: Record<string, unknown> = {
      ...(bodyPatch ? { body: bodyPatch } : {}),
      ...(headerPatch ? { headers: headerPatch } : {}),
    }
    if (!Object.keys(apiPatch).length && !Object.keys(requestPatch).length) return
    return {
      providers: {
        [id]: {
          ...(Object.keys(apiPatch).length ? { api: apiPatch } : {}),
          ...(Object.keys(requestPatch).length ? { request: requestPatch } : {}),
        },
      },
    }
  }

  const options = isRecord(entry.options) ? entry.options : {}
  const headers = isRecord(options.headers) ? options.headers : {}
  const secretHeaders = Object.keys(headers).filter((key) => {
    const name = key.toLowerCase()
    return name === "authorization" || name === "x-api-key"
  })
  const optionsPatch: Record<string, unknown> = {
    ...(Object.hasOwn(options, "apiKey") ? { apiKey: null } : {}),
    ...(secretHeaders.length ? { headers: Object.fromEntries(secretHeaders.map((key) => [key, null])) } : {}),
  }
  if (!Object.keys(optionsPatch).length) return
  return { provider: { [id]: { options: optionsPatch } } }
}

export function hasInlineCredential(entry: ProviderConfigMap | undefined, sourceKey: ProviderConfigKey): boolean {
  if (!entry) return false
  if (sourceKey === "providers") {
    const api = isRecord(entry.api) ? entry.api : {}
    const settings = isRecord(api.settings) ? api.settings : {}
    const request = isRecord(entry.request) ? entry.request : {}
    const body = isRecord(request.body) ? request.body : {}
    const headers = isRecord(request.headers) ? request.headers : {}
    return (
      Object.hasOwn(settings, "apiKey") ||
      Object.hasOwn(body, "apiKey") ||
      Object.keys(headers).some((key) => {
        const name = key.toLowerCase()
        return name === "authorization" || name === "x-api-key"
      })
    )
  }
  const options = isRecord(entry.options) ? entry.options : {}
  const headers = isRecord(options.headers) ? options.headers : {}
  return (
    Object.hasOwn(options, "apiKey") ||
    Object.keys(headers).some((key) => {
      const name = key.toLowerCase()
      return name === "authorization" || name === "x-api-key"
    })
  )
}

let row = 0

const nextRow = () => `row-${row++}`

export const modelRow = (): ModelRow => ({ row: nextRow(), id: "", name: "", err: {} })
export const headerRow = (): HeaderRow => ({ row: nextRow(), key: "", value: "", err: {} })
