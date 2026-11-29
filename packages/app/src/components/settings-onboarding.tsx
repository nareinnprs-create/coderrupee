import { useParams } from "@solidjs/router"
import { type Component, For, JSX, Show, createMemo, createSignal } from "solid-js"
import { createStore } from "solid-js/store"
import { Button } from "@coderrupee/ui/button"
import { Select } from "@coderrupee/ui/select-compat"
import { TextField } from "@coderrupee/ui/text-field"
import { Tag } from "@coderrupee/ui/v2/badge-v2"
import { useServerSDK } from "@/context/server-sdk"
import { useServerSync } from "@/context/server-sync"
import { decode64 } from "@/utils/base64"
import { popularProviders, useProviders } from "@/hooks/use-providers"
import { SettingsList } from "./settings-list"
import {
  ONBOARDING_STEPS,
  buildBudgetPatch,
  buildDefaultAgentPatch,
  nextStep,
  previousStep,
  type OnboardingStep,
} from "./settings-onboarding-logic"

const AGENTS = ["build", "plan"] as const

export const SettingsOnboarding: Component = () => {
  const sdk = useServerSDK()
  const serverSync = useServerSync()
  const directory = createMemo(() => decode64(useParams().dir))
  const providers = useProviders(directory)
  const [step, setStep] = createSignal<OnboardingStep>("providers")
  const [message, setMessage] = createSignal<string>()
  const [form, setForm] = createStore({
    selected: [] as string[],
    keys: {} as Record<string, string>,
    sessionMaxUsd: "",
    warnAt: "",
    defaultAgent: "build" as (typeof AGENTS)[number],
  })

  const popular = createMemo(() => {
    const items: { id: string; name: string }[] = providers.popular().slice()
    items.sort((a, b) => popularProviders.indexOf(a.id) - popularProviders.indexOf(b.id))
    return items
  })
  const connectedIDs = createMemo(() => new Set(providers.connected().map((p) => p.id)))

  const toggleProvider = (id: string) => {
    const on = form.selected.includes(id)
    setForm("selected", on ? form.selected.filter((item) => item !== id) : [...form.selected, id])
    if (on) setForm("keys", id, "")
  }

  const run = async (action: () => Promise<{ error?: unknown }>) => {
    setMessage(undefined)
    try {
      const result = await action()
      if (result.error) throw result.error
      return true
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
      return false
    }
  }

  const saveKeys = async () => {
    for (const id of form.selected) {
      const key = form.keys[id]?.trim()
      if (!key) continue
      const ok = await run(() => sdk().client.auth.set({ providerID: id, auth: { type: "api", key } }))
      if (!ok) return false
    }
    return true
  }

  const saveBudgets = async () => {
    const patch = buildBudgetPatch(form.sessionMaxUsd, form.warnAt)
    if (!patch) return true
    return run(() => serverSync().updateConfig(patch))
  }

  const saveTeam = async () => {
    const patch = buildDefaultAgentPatch(form.defaultAgent)
    if (!patch) return true
    return run(() => serverSync().updateConfig(patch))
  }

  const advance = async () => {
    if (step() === "keys" && !(await saveKeys())) return
    if (step() === "budgets" && !(await saveBudgets())) return
    if (step() === "team") {
      if (!(await saveTeam())) return
      setStep("done")
      return
    }
    setStep((current) => nextStep(current))
  }

  const stepTitle = () =>
    ({
      providers: "Step 1 of 4 · Pick providers",
      keys: "Step 2 of 4 · Enter API keys",
      budgets: "Step 3 of 4 · Set budgets",
      team: "Step 4 of 4 · Confirm team config",
      done: "Setup complete",
    })[step()]

  const summary = () => [
    `Providers: ${form.selected.length ? form.selected.join(", ") : "none selected"}`,
    `Session budget: ${form.sessionMaxUsd.trim() ? `$${form.sessionMaxUsd} (warn at ${form.warnAt.trim() || "80%"})` : "unset"}`,
    `Default agent: ${form.defaultAgent}`,
  ]

  return (
    <div class="flex flex-col h-full overflow-y-auto no-scrollbar px-4 pb-10 sm:px-10 sm:pb-10">
      <div class="sticky top-0 z-10 bg-[linear-gradient(to_bottom,var(--surface-stronger-non-alpha)_calc(100%_-_24px),transparent)]">
        <div class="flex items-center justify-between gap-4 pt-6 pb-8">
          <h2 class="text-16-medium text-text-strong">Onboarding</h2>
          <span class="text-12-regular text-text-weak">{stepTitle()}</span>
        </div>
      </div>

      <div class="flex flex-col gap-8 w-full">
        <Show when={message()}>
          <div class="text-12-regular text-text-danger">{message()}</div>
        </Show>

        <Show when={step() === "providers"}>
          <div class="flex flex-col gap-3">
            <p class="text-12-regular text-text-weak">
              Choose the providers this workspace should use. You can add more later in the Providers tab.
            </p>
            <SettingsList>
              <For each={popular()}>
                {(item) => (
                  <SettingsRow title={item.name}>
                    <div class="flex items-center gap-2">
                      <Show when={connectedIDs().has(item.id)}>
                        <Tag>connected</Tag>
                      </Show>
                      <Button
                        size="small"
                        variant={form.selected.includes(item.id) ? "primary" : "secondary"}
                        onClick={() => toggleProvider(item.id)}
                      >
                        {form.selected.includes(item.id) ? "Selected" : "Select"}
                      </Button>
                    </div>
                  </SettingsRow>
                )}
              </For>
            </SettingsList>
          </div>
        </Show>

        <Show when={step() === "keys"}>
          <div class="flex flex-col gap-3">
            <p class="text-12-regular text-text-weak">
              Paste an API key for each selected provider. Keys are stored in the local credential store; leave a field
              empty to skip that provider for now.
            </p>
            <SettingsList>
              <For each={form.selected}>
                {(id) => (
                  <SettingsRow title={id} description="API key">
                    <div class="w-full sm:w-[320px]">
                      <TextField
                        label={`${id} API key`}
                        hideLabel
                        type="password"
                        value={form.keys[id] ?? ""}
                        onChange={(value) => setForm("keys", id, value)}
                        placeholder="sk-..."
                      />
                    </div>
                  </SettingsRow>
                )}
              </For>
            </SettingsList>
          </div>
        </Show>

        <Show when={step() === "budgets"}>
          <div class="flex flex-col gap-3">
            <p class="text-12-regular text-text-weak">
              Optional guardrail: stop a session when its spend reaches the limit. Leave empty for no session budget.
            </p>
            <SettingsList>
              <SettingsRow title="Session spend limit (USD)" description="Stops the run when the session reaches it.">
                <div class="w-[160px]">
                  <TextField
                    label="Session limit"
                    hideLabel
                    type="text"
                    value={form.sessionMaxUsd}
                    onChange={(value) => setForm("sessionMaxUsd", value)}
                    placeholder="10"
                  />
                </div>
              </SettingsRow>
              <SettingsRow title="Warn at" description="Fraction of the limit where the warning fires (0-1).">
                <div class="w-[160px]">
                  <TextField
                    label="Warn at"
                    hideLabel
                    type="text"
                    value={form.warnAt}
                    onChange={(value) => setForm("warnAt", value)}
                    placeholder="0.8"
                  />
                </div>
              </SettingsRow>
            </SettingsList>
          </div>
        </Show>

        <Show when={step() === "team"}>
          <div class="flex flex-col gap-3">
            <SettingsList>
              <SettingsRow title="Default agent" description="Used when no agent is specified.">
                <div class="w-full sm:w-[220px]">
                  <Select
                    options={[...AGENTS]}
                    current={form.defaultAgent}
                    value={(agent) => agent}
                    label={(agent) => agent}
                    onSelect={(agent) => agent && setForm("defaultAgent", agent)}
                    variant="secondary"
                    size="small"
                    triggerVariant="settings"
                  />
                </div>
              </SettingsRow>
            </SettingsList>
            <div class="flex flex-col gap-1 text-12-regular text-text-weak">
              <For each={summary()}>{(line) => <span>{line}</span>}</For>
            </div>
          </div>
        </Show>

        <Show when={step() === "done"}>
          <div class="flex flex-col gap-2">
            <p class="text-14-medium text-text-strong">You are set up.</p>
            <p class="text-12-regular text-text-weak">
              Everything can be changed later in these settings. Close this dialog and start a session.
            </p>
          </div>
        </Show>

        <div class="flex justify-between py-3">
          <Button
            size="normal"
            variant="ghost"
            disabled={step() === "providers" || step() === "done"}
            onClick={() => setStep((current) => previousStep(current))}
          >
            Back
          </Button>
          <Show
            when={step() !== "done"}
            fallback={
              <Button size="normal" variant="secondary" onClick={() => setStep("providers")}>
                Start over
              </Button>
            }
          >
            <Button size="normal" variant="secondary" onClick={() => void advance()}>
              {step() === "team" ? "Finish" : "Next"}
            </Button>
          </Show>
        </div>
      </div>
    </div>
  )
}

const SettingsRow: Component<{ title: string; description?: string; children: JSX.Element }> = (props) => {
  return (
    <div class="flex flex-wrap items-center gap-4 py-3 border-b border-border-weak-base last:border-none sm:flex-nowrap">
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="text-14-medium text-text-strong">{props.title}</span>
        <Show when={props.description}>
          <span class="text-12-regular text-text-weak">{props.description}</span>
        </Show>
      </div>
      <div class="flex w-full justify-end sm:w-auto sm:shrink-0">{props.children}</div>
    </div>
  )
}
