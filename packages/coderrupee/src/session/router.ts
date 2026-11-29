import type { Provider } from "@/provider/provider"
import { Token } from "@/util/token"

/** What a turn needs from a model: the capabilities it uses and the context the request itself takes. */
export type RouterNeed = {
  readonly tools: boolean
  readonly image: boolean
  readonly pdf: boolean
  readonly context: number
}

/** The parts of a prompt, read for the modalities it carries. */
export type RouterPart =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "file"; readonly mime: string }
  | { readonly type: string }

export function routerNeed(input: { parts: readonly RouterPart[]; tools: boolean }): RouterNeed {
  let text = ""
  let image = false
  let pdf = false

  for (const part of input.parts) {
    if (part.type === "text" && "text" in part) text += part.text
    if (part.type !== "file" || !("mime" in part)) continue

    if (part.mime.startsWith("image/")) image = true
    if (part.mime === "application/pdf") pdf = true
  }

  return { tools: input.tools, image, pdf, context: Token.estimate(text) }
}

/**
 * Whether the agent can call tools at all: an empty or missing map means the default set, which includes them.
 */
export function routerUsesTools(tools: Record<string, boolean> | undefined) {
  if (!tools || Object.keys(tools).length === 0) return true

  return Object.values(tools).some((enabled) => enabled)
}

export function routerSupports(model: Provider.Model, need: RouterNeed) {
  if (need.tools && !model.capabilities.toolcall) return false
  if (need.image && !model.capabilities.input.image) return false
  if (need.pdf && !model.capabilities.input.pdf) return false

  return model.limit.context >= need.context
}

/** USD per million input and output tokens, the unit every provider catalog reports. */
export function routerPrice(model: Provider.Model) {
  return model.cost.input + model.cost.output
}

/**
 * The cheapest model that supports the turn. Ties go to the larger context, then to the id, so the same catalog
 * always routes the same way.
 */
export function pickCheapest(models: readonly Provider.Model[], need: RouterNeed) {
  return models
    .filter((model) => routerSupports(model, need))
    .sort((a, b) => routerPrice(a) - routerPrice(b) || b.limit.context - a.limit.context || a.id.localeCompare(b.id))[0]
}
