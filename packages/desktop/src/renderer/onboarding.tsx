import { ServerConnection, useServers, useTabs } from "@coderrupee/app"
import { createSignal, onMount, Show } from "solid-js"
import appIcon from "./assets/app-icon.png"
import { shouldCreateDefaultProject } from "./onboarding-logic"

const MIN_FIRST_LAUNCH_SPLASH_MS = 700

export function DesktopFirstLaunchOnboarding(props: { initialUrl: string; onLoaded: () => void }) {
  const servers = useServers()
  const tabs = useTabs()
  const [splash, setSplash] = createSignal(false)

  onMount(() => {
    void runFirstLaunchOnboarding().finally(props.onLoaded)
  })

  async function runFirstLaunchOnboarding() {
    try {
      const existingInstall = await window.api.isOldLayoutEligible()
      const pending = await window.api.isFirstLaunchOnboardingPending()
      if (!pending) return

      const shouldTrigger = shouldCreateDefaultProject({
        pending,
        existingInstall,
        initialUrl: props.initialUrl,
        tabCount: tabs.store.length,
        onlyBuiltinServers: servers.list.every(ServerConnection.builtin),
      })

      console.info("[desktop-onboarding] first launch onboarding evaluated", {
        pending,
        shouldTrigger,
        existingInstall,
        initialUrl: props.initialUrl,
        tabs: tabs.store.length,
        servers: servers.list.map(ServerConnection.key),
      })

      // The main process creates the default project on a first launch; the app's home imports it.
      if (shouldTrigger) {
        setSplash(true)
        const started = Date.now()
        await window.api.finishFirstLaunchOnboarding(true)
        const remaining = MIN_FIRST_LAUNCH_SPLASH_MS - (Date.now() - started)
        if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining))
        setSplash(false)
        return
      }
      await window.api.finishFirstLaunchOnboarding(false)
    } catch (error) {
      setSplash(false)
      console.error("[desktop-onboarding] first launch onboarding failed", error)
    }
  }

  return (
    <Show when={splash()}>
      <div
        data-testid="first-launch-splash"
        class="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background-base"
        aria-busy="true"
      >
        <img src={appIcon} alt="" class="w-16 h-16" draggable={false} />
        <span class="text-lg font-medium text-text-strong">CoderRupee</span>
      </div>
    </Show>
  )
}
