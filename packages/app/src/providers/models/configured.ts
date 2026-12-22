import { createEffect, createMemo, on } from "solid-js"
import { useData } from "@/runtime/server/current"
import { useWorkspaceLocation } from "@/workspaces/location"
import { useServerSDK } from "@/runtime/server/client"
import { parseModelReference } from "@/hooks/provider-catalog"

export function useConfiguredModel() {
  const data = useData()
  const location = useWorkspaceLocation()
  const server = useServerSDK()
  createEffect(
    on(
      () => [location().directory, server.connection.status()] as const,
      ([directory]) => {
        void data.location.config.sync({ directory }).catch(() => undefined)
      },
    ),
  )
  const documents = () => data.location.config.list({ directory: location().directory })

  const model = createMemo(() => {
    const entry = documents()?.findLast((entry) => {
      if (entry.type !== "document") return false
      const info = entry.info as { model?: unknown } | undefined
      return info?.model !== undefined
    })
    const info = entry?.type === "document" ? (entry.info as { model?: unknown } | undefined) : undefined
    const model = info?.model

    if (!model) return

    if (typeof model === "object") {
      const ref = model as { providerID?: unknown; model?: unknown; variant?: unknown }
      if (typeof ref.providerID !== "string" || typeof ref.model !== "string") return
      return {
        providerID: ref.providerID,
        modelID: ref.model,
        variant: typeof ref.variant === "string" ? ref.variant : undefined,
      }
    }

    if (typeof model !== "string") return
    return parseModelReference(model)
  })

  return Object.assign(model, { ready: () => documents() !== undefined })
}
