import { createMemo, createResource, createSignal, For, Show, type Component } from "solid-js"
import { TextInput } from "@coderrupee/ui/text-input"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import { useLanguage } from "@/runtime/i18n/language"
import { useServers } from "@/runtime/server/registry"
import { useServerCtx } from "@/runtime/server/runtime"
import type { ServerConnection } from "@/runtime/server/registry"

export type SubagentModelRole = "explore" | "general" | "background"

export type SubagentModels = Partial<Record<SubagentModelRole, string>>

const ROLES: readonly SubagentModelRole[] = ["explore", "general", "background"]

export function subagentModelRoles(stored: SubagentModels | undefined): SubagentModels {
  const out: SubagentModels = {}

  for (const role of ROLES) {
    const value = stored?.[role]
    if (typeof value === "string" && value.trim()) out[role] = value.trim()
  }

  return out
}

// Reads the global config documents' `subagent_models` mapping and writes it back through the experimental config update.
// Settings > General has no ServerProvider, so resolve the local server through the registry like StackSection does.
export const SubagentModelsSection: Component = () => {
  const language = useLanguage()
  const servers = useServers()
  const local = createMemo(
    () => servers.list.find((server: ServerConnection.Any) => server.type === "sidecar") ?? servers.list[0],
  )
  const ctx = useServerCtx(local)
  const sdk = () => ctx()?.sdk
  const [stored, setStored] = createSignal<SubagentModels>({})

  createResource(sdk, async (client) => {
    const entries = await client.api.config.get().catch(() => [])
    const values = entries.flatMap((entry) =>
      entry.type === "document" ? [(entry.info as { subagent_models?: SubagentModels }).subagent_models] : [],
    )
    setStored(subagentModelRoles(values.filter((value): value is SubagentModels => !!value).at(-1)))
    return true
  })

  const write = async (role: SubagentModelRole, value: string) => {
    const next = { ...stored(), [role]: value }
    setStored(next)
    await sdk()
      ?.api.experimental.config.update({ subagent_models: next } as never)
      .catch(() => undefined)
  }

  return (
    <Show when={sdk()}>
      <section class="settings-section" aria-label={language.t("settings.general.section.subagentModels")}>
        <h3 class="settings-section-title">{language.t("settings.general.section.subagentModels")}</h3>
        <SettingsList>
          <For each={ROLES}>
            {(role) => (
              <SettingsRow
                title={language.t(`settings.general.row.subagentModel.${role}.title`)}
                description={language.t(`settings.general.row.subagentModel.${role}.description`)}
              >
                <div class="w-full sm:w-[220px]">
                  <TextInput
                    data-action={`settings-subagent-model-${role}`}
                    type="text"
                    appearance="base"
                    value={stored()[role] ?? ""}
                    placeholder="provider/model"
                    spellcheck={false}
                    autocomplete="off"
                    aria-label={language.t(`settings.general.row.subagentModel.${role}.title`)}
                    onInput={(event: Event & { currentTarget: HTMLInputElement }) => void write(role, event.currentTarget.value.trim())}
                  />
                </div>
              </SettingsRow>
            )}
          </For>
        </SettingsList>
      </section>
    </Show>
  )
}
