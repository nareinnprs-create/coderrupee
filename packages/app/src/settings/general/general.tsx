import { Component, Show, createMemo, createSignal, onCleanup, onMount } from "solid-js"
import { createMediaQuery } from "@solid-primitives/media"
import { Button } from "@coderrupee/ui/button"
import { Select } from "@coderrupee/ui/select"
import { Switch } from "@coderrupee/ui/switch"
import { TextInput } from "@coderrupee/ui/text-input"
import { Icon } from "@coderrupee/ui/icon"
import { showToast } from "@/shell/notifications/toast"
import { TimelineDetailControl } from "@/settings/timeline-detail"
import { useLanguage } from "@/runtime/i18n/language"
import { usePlatform } from "@/runtime/platform/platform"
import { ExternalLink } from "@/runtime/platform/external-link"
import { PluginSettingsSections } from "@/runtime/plugin/settings-page-view"
import {
  type BackgroundActivity,
  type FollowUpBehavior,
  type OpenFileLinks,
  type QuestionSubmitKey,
  type ShellMarking,
  type SidebarRowActions,
  type SidebarRowDetails,
  type TerminalPlacement,
  type TimelineWidth,
  type WorkspaceDefaultDestination,
  useSettings,
} from "@/settings/model"
import { formatKeybind } from "@/shell/commands/command"
import { SettingsList } from "@/settings/list"
import { SettingsRow } from "@/settings/row"
import { createShellOptions } from "./behavior"
import { StackSection } from "./stack"
import { SubagentModelsSection } from "./subagent-models"
import { createOptimisticSetting, type ShellSettingsController } from "./controllers"
import { InterfaceModeSetting } from "./interface-mode"
import "@/settings/settings.css"

const AutoApprovePermissionsSetting: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  return (
    <SettingsRow
      title={language.t("command.permissions.autoaccept.enable")}
      description={language.t("settings.permissions.autoAccept.default.description")}
    >
      <div data-action="settings-auto-accept-permissions">
        <Switch
          checked={settings.permissions.autoApproveDefault()}
          onChange={(checked) => settings.permissions.setAutoApproveDefault(checked)}
        />
      </div>
    </SettingsRow>
  )
}

const WorkspaceDestinationSetting: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  const options = createMemo((): { value: WorkspaceDefaultDestination; label: string }[] => [
    { value: "last-used", label: language.t("settings.workspaces.default.lastUsed") },
    { value: "local", label: language.t("settings.workspaces.default.local") },
    { value: "new", label: language.t("settings.workspaces.default.new") },
  ])

  return (
    <SettingsRow
      title={language.t("settings.workspaces.default.title")}
      description={language.t("settings.workspaces.default.description")}
    >
      <Select
        data-action="settings-workspace-destination"
        options={options()}
        current={options().find((option) => option.value === settings.workspaces.defaultDestination())}
        value={(option) => option.value}
        label={(option) => option.label}
        placement="bottom-end"
        gutter={6}
        onSelect={(option) => option && settings.workspaces.setDefaultDestination(option.value)}
      />
    </SettingsRow>
  )
}

export const ShellSetting: Component<{ controller: ShellSettingsController }> = (props) => {
  const language = useLanguage()

  const options = createMemo(() =>
    createShellOptions({
      shells: props.controller.shells(),
      current: props.controller.current(),
    }),
  )

  return (
    <SettingsRow
      title={language.t("settings.general.row.shell.title")}
      description={language.t("settings.general.row.shell.description")}
    >
      <Select
        data-action="settings-shell"
        options={options()}
        current={options().find((option) => option.value === props.controller.current()) ?? options()[0]}
        placement="bottom-end"
        gutter={6}
        value={(option) => option.id}
        label={(option) => {
          if (option.id === "auto") return language.t("settings.general.row.shell.autoDefault")

          if (!option.terminalOnly) return option.name

          return `${option.name} (${language.t("settings.general.row.shell.terminalOnly")})`
        }}
        onSelect={(option) => option && props.controller.select(option.value)}
      />
    </SettingsRow>
  )
}

const FollowUpBehaviorSetting: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  const options = createMemo((): { value: FollowUpBehavior; label: string }[] => [
    { value: "queue", label: language.t("settings.general.row.followUpBehavior.queue") },
    { value: "steer", label: language.t("settings.general.row.followUpBehavior.steer") },
  ])

  return (
    <SettingsRow
      title={language.t("settings.general.row.followUpBehavior.title")}
      description={language.t("settings.general.row.followUpBehavior.description", {
        keybind: formatKeybind("mod+enter", language.t),
      })}
    >
      <Select
        data-action="settings-follow-up-behavior"
        options={options()}
        current={options().find((option) => option.value === settings.general.followUpBehavior())}
        value={(option) => option.value}
        label={(option) => option.label}
        placement="bottom-end"
        gutter={6}
        onSelect={(option) => option && settings.general.setFollowUpBehavior(option.value)}
      />
    </SettingsRow>
  )
}

const QuestionSubmitKeySetting: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  const options = createMemo((): { value: QuestionSubmitKey; label: string }[] => [
    { value: "enter", label: formatKeybind("enter", language.t) },
    { value: "mod+enter", label: formatKeybind("mod+enter", language.t) },
  ])

  return (
    <SettingsRow
      title={language.t("settings.general.row.questionSubmitKey.title")}
      description={language.t("settings.general.row.questionSubmitKey.description", {
        keybind: formatKeybind(settings.general.questionSubmitKey() === "enter" ? "shift+enter" : "enter", language.t),
      })}
    >
      <Select
        data-action="settings-question-submit-key"
        options={options()}
        current={options().find((option) => option.value === settings.general.questionSubmitKey())}
        value={(option) => option.value}
        label={(option) => option.label}
        placement="bottom-end"
        gutter={6}
        onSelect={(option) => option && settings.general.setQuestionSubmitKey(option.value)}
      />
    </SettingsRow>
  )
}

const BackgroundActivitySetting = () => {
  const language = useLanguage()
  const settings = useSettings()

  const options = createMemo((): { value: BackgroundActivity; label: string }[] => [
    { value: "off", label: language.t("settings.timeline.row.backgroundActivity.off") },
    { value: "left", label: language.t("settings.timeline.row.backgroundActivity.left") },
    { value: "center", label: language.t("settings.timeline.row.backgroundActivity.center") },
    { value: "right", label: language.t("settings.timeline.row.backgroundActivity.right") },
  ])

  return (
    <SettingsRow
      title={language.t("settings.timeline.row.backgroundActivity.title")}
      description={language.t("settings.timeline.row.backgroundActivity.description")}
    >
      <Select
        data-action="settings-background-activity"
        aria-label={language.t("settings.timeline.row.backgroundActivity.title")}
        options={options()}
        current={options().find((option) => option.value === settings.general.backgroundActivity())}
        value={(option) => option.value}
        label={(option) => option.label}
        placement="bottom-end"
        gutter={6}
        onSelect={(option) => option && settings.general.setBackgroundActivity(option.value)}
      />
    </SettingsRow>
  )
}

const TimelineWidthSetting = () => {
  const language = useLanguage()
  const settings = useSettings()

  const options = createMemo((): { value: TimelineWidth; label: string }[] => [
    { value: "focused", label: language.t("settings.timeline.row.width.focused") },
    { value: "comfortable", label: language.t("settings.timeline.row.width.comfortable") },
    { value: "wide", label: language.t("settings.timeline.row.width.wide") },
  ])

  return (
    <SettingsRow
      title={language.t("settings.timeline.row.width.title")}
      description={language.t("settings.timeline.row.width.description")}
    >
      <Select
        data-action="settings-timeline-width"
        aria-label={language.t("settings.timeline.row.width.title")}
        options={options()}
        current={options().find((option) => option.value === settings.general.timelineWidth())}
        value={(option) => option.value}
        label={(option) => option.label}
        placement="bottom-end"
        gutter={6}
        onSelect={(option) => option && settings.general.setTimelineWidth(option.value)}
      />
    </SettingsRow>
  )
}

const LanguageSetting = () => {
  const language = useLanguage()

  const options = createMemo(() =>
    language.locales.map((locale) => ({
      value: locale,
      label: language.label(locale),
    })),
  )

  return (
    <SettingsRow
      title={language.t("settings.general.row.language.title")}
      description={language.t("settings.general.row.language.description")}
    >
      <Select
        data-action="settings-language"
        options={options()}
        placement="bottom-end"
        gutter={6}
        current={options().find((option) => option.value === language.locale())}
        value={(option) => option.value}
        label={(option) => option.label}
        onSelect={(option) => option && language.setLocale(option.value)}
      />
    </SettingsRow>
  )
}

const OpenFileLinksSetting: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  const options = createMemo((): { value: OpenFileLinks; label: string }[] => [
    { value: "side", label: language.t("settings.general.row.openFileLinks.side") },
    { value: "browser", label: language.t("settings.general.row.openFileLinks.browser") },
  ])

  return (
    <SettingsRow
      title={language.t("settings.general.row.openFileLinks.title")}
      description={language.t("settings.general.row.openFileLinks.description")}
    >
      <Select
        data-action="settings-open-file-links"
        options={options()}
        current={options().find((option) => option.value === settings.general.openFileLinks())}
        value={(option) => option.value}
        label={(option) => option.label}
        placement="bottom-end"
        gutter={6}
        onSelect={(option) => option && settings.general.setOpenFileLinks(option.value)}
      />
    </SettingsRow>
  )
}

const ScrollToBottomOnSubmitSetting: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  return (
    <SettingsRow
      title={language.t("settings.general.row.scrollToBottomOnSubmit.title")}
      description={language.t("settings.general.row.scrollToBottomOnSubmit.description")}
    >
      <div data-action="settings-scroll-to-bottom-on-submit">
        <Switch
          checked={settings.general.scrollToBottomOnSubmit()}
          onChange={(checked) => settings.general.setScrollToBottomOnSubmit(checked)}
        />
      </div>
    </SettingsRow>
  )
}

const TerminalSettings: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  const placementOptions = createMemo((): { value: TerminalPlacement; label: string }[] => [
    { value: "side", label: language.t("settings.general.row.terminalPlacement.side") },
    { value: "bottom", label: language.t("settings.general.row.terminalPlacement.bottom") },
  ])

  const markingOptions = createMemo((): { value: ShellMarking; label: string }[] => [
    { value: "bash", label: language.t("settings.general.row.shellMarking.bash") },
    { value: "cmd", label: language.t("settings.general.row.shellMarking.cmd") },
    { value: "powershell", label: language.t("settings.general.row.shellMarking.powershell") },
  ])

  return (
    <section class="settings-section" aria-label={language.t("settings.general.section.terminal")}>
      <h3 class="settings-section-title">{language.t("settings.general.section.terminal")}</h3>
      <SettingsList>
        <SettingsRow
          title={language.t("settings.general.row.terminalPlacement.title")}
          description={language.t("settings.general.row.terminalPlacement.description")}
        >
          <Select
            data-action="settings-terminal-placement"
            options={placementOptions()}
            current={placementOptions().find((option) => option.value === settings.general.terminalPlacement())}
            value={(option) => option.value}
            label={(option) => option.label}
            placement="bottom-end"
            gutter={6}
            onSelect={(option) => option && settings.general.setTerminalPlacement(option.value)}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.general.row.shellMarking.title")}
          description={language.t("settings.general.row.shellMarking.description")}
        >
          <Select
            data-action="settings-shell-marking"
            options={markingOptions()}
            current={markingOptions().find((option) => option.value === settings.general.shellMarking())}
            value={(option) => option.value}
            label={(option) => option.label}
            placement="bottom-end"
            gutter={6}
            onSelect={(option) => option && settings.general.setShellMarking(option.value)}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.general.row.optionAsMeta.title")}
          description={language.t("settings.general.row.optionAsMeta.description")}
        >
          <div data-action="settings-option-as-meta">
            <Switch
              checked={settings.general.optionAsMeta()}
              onChange={(checked) => settings.general.setOptionAsMeta(checked)}
            />
          </div>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.general.row.terminalLeaderKey.title")}
          description={language.t("settings.general.row.terminalLeaderKey.description")}
        >
          <div class="w-full sm:w-[160px]">
            <TextInput
              data-action="settings-terminal-leader-key"
              type="text"
              appearance="base"
              value={settings.general.terminalLeaderKey()}
              onInput={(event) => settings.general.setTerminalLeaderKey(event.currentTarget.value)}
              placeholder="ctrl+b"
              spellcheck={false}
              autocorrect="off"
              autocomplete="off"
              autocapitalize="off"
              aria-label={language.t("settings.general.row.terminalLeaderKey.title")}
            />
          </div>
        </SettingsRow>
      </SettingsList>
    </section>
  )
}

const SidebarSettings: Component = () => {
  const language = useLanguage()
  const settings = useSettings()

  const actionsOptions = createMemo((): { value: SidebarRowActions; label: string }[] => [
    { value: "hover", label: language.t("settings.general.row.sidebarRowActions.hover") },
    { value: "always", label: language.t("settings.general.row.sidebarRowActions.always") },
    { value: "hidden", label: language.t("settings.general.row.sidebarRowActions.hidden") },
  ])

  const detailsOptions = createMemo((): { value: SidebarRowDetails; label: string }[] => [
    { value: "full", label: language.t("settings.general.row.sidebarRowDetails.full") },
    { value: "compact", label: language.t("settings.general.row.sidebarRowDetails.compact") },
    { value: "hidden", label: language.t("settings.general.row.sidebarRowDetails.hidden") },
  ])

  return (
    <section class="settings-section" aria-label={language.t("settings.general.section.sidebar")}>
      <h3 class="settings-section-title">{language.t("settings.general.section.sidebar")}</h3>
      <SettingsList>
        <SettingsRow
          title={language.t("settings.general.row.sidebarRowActions.title")}
          description={language.t("settings.general.row.sidebarRowActions.description")}
        >
          <Select
            data-action="settings-sidebar-row-actions"
            options={actionsOptions()}
            current={actionsOptions().find((option) => option.value === settings.general.sidebarRowActions())}
            value={(option) => option.value}
            label={(option) => option.label}
            placement="bottom-end"
            gutter={6}
            onSelect={(option) => option && settings.general.setSidebarRowActions(option.value)}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.general.row.sidebarRowDetails.title")}
          description={language.t("settings.general.row.sidebarRowDetails.description")}
        >
          <Select
            data-action="settings-sidebar-row-details"
            options={detailsOptions()}
            current={detailsOptions().find((option) => option.value === settings.general.sidebarRowDetails())}
            value={(option) => option.value}
            label={(option) => option.label}
            placement="bottom-end"
            gutter={6}
            onSelect={(option) => option && settings.general.setSidebarRowDetails(option.value)}
          />
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.general.row.sidebarKeepRunningAtBottom.title")}
          description={language.t("settings.general.row.sidebarKeepRunningAtBottom.description")}
        >
          <div data-action="settings-sidebar-keep-running-at-bottom">
            <Switch
              checked={settings.general.sidebarKeepRunningAtBottom()}
              onChange={(checked) => settings.general.setSidebarKeepRunningAtBottom(checked)}
            />
          </div>
        </SettingsRow>
        <SettingsRow
          title={language.t("settings.general.row.sidebarShowSubagentSessions.title")}
          description={language.t("settings.general.row.sidebarShowSubagentSessions.description")}
        >
          <div data-action="settings-sidebar-show-subagents">
            <Switch
              checked={settings.general.sidebarShowSubagentSessions()}
              onChange={(checked) => settings.general.setSidebarShowSubagentSessions(checked)}
            />
          </div>
        </SettingsRow>
      </SettingsList>
    </section>
  )
}

const DesktopSettings: Component = () => {
  const language = useLanguage()
  const platform = usePlatform()
  const desktop = createMemo(() => platform.platform === "desktop")

  const [keepRunningSync, setKeepRunningSync] = createSignal(0)
  const [closeToTraySync, setCloseToTraySync] = createSignal(0)

  const keepRunning = createOptimisticSetting({
    source: () => (desktop() && platform.getKeepRunningInBackground ? { sync: keepRunningSync() } : undefined),
    initial: false,
    initialMeta: undefined,
    load: async () => ({ value: (await platform.getKeepRunningInBackground?.()) ?? false, meta: undefined }),
    write: (checked) => platform.setKeepRunningInBackground?.(checked),
  })

  const closeToTray = createOptimisticSetting({
    source: () => (desktop() && platform.getCloseToTrayEnabled ? { sync: closeToTraySync() } : undefined),
    initial: false,
    initialMeta: undefined,
    load: async () => ({ value: (await platform.getCloseToTrayEnabled?.()) ?? false, meta: undefined }),
    write: (checked) => platform.setCloseToTrayEnabled?.(checked),
  })

  onMount(() => {
    const stopKeepRunning = platform.onKeepRunningInBackgroundChanged?.(() =>
      setKeepRunningSync((value) => value + 1),
    )
    const stopCloseToTray = platform.onCloseToTrayEnabledChanged?.(() => setCloseToTraySync((value) => value + 1))
    onCleanup(() => {
      stopKeepRunning?.()
      stopCloseToTray?.()
    })
  })

  const autoStart = createOptimisticSetting({
    source: () => (desktop() && platform.getAutoStartEnabled ? true : undefined),
    initial: false,
    initialMeta: undefined,
    load: async () => ({ value: (await platform.getAutoStartEnabled?.()) ?? false, meta: undefined }),
    write: (checked) => platform.setAutoStartEnabled?.(checked),
  })

  const updaterAutoCheck = createOptimisticSetting({
    source: () => (desktop() && platform.getUpdaterAutoCheck ? true : undefined),
    initial: true,
    initialMeta: undefined,
    load: async () => ({ value: (await platform.getUpdaterAutoCheck?.()) ?? true, meta: undefined }),
    write: (checked) => platform.setUpdaterAutoCheck?.(checked),
  })

  const updaterInstallOnQuit = createOptimisticSetting({
    source: () => (desktop() && platform.getUpdaterInstallOnQuit ? true : undefined),
    initial: false,
    initialMeta: undefined,
    load: async () => ({ value: (await platform.getUpdaterInstallOnQuit?.()) ?? false, meta: undefined }),
    write: (checked) => platform.setUpdaterInstallOnQuit?.(checked),
  })

  const installCli = async () => {
    const result = await platform.installCliShim?.().catch(() => ({ ok: false as const, error: "" }))
    if (!result) return

    if (result.ok) {
      showToast({ title: language.t("settings.general.row.cliShim.installed", { path: result.path }) })
      return
    }

    showToast({
      variant: "error",
      title: language.t("settings.general.row.cliShim.failed"),
      description: result.error || undefined,
    })
  }

  return (
    <Show when={desktop()}>
      <section class="settings-section" aria-label={language.t("settings.general.section.desktop")}>
        <h3 class="settings-section-title">{language.t("settings.general.section.desktop")}</h3>
        <SettingsList>
          <SettingsRow
            title={language.t("settings.general.row.keepRunningInBackground.title")}
            description={language.t("settings.general.row.keepRunningInBackground.description")}
          >
            <div data-action="settings-keep-running-in-background">
              <Switch checked={keepRunning.value()} onChange={keepRunning.select} />
            </div>
          </SettingsRow>
          <SettingsRow
            title={language.t("settings.general.row.closeToTray.title")}
            description={language.t("settings.general.row.closeToTray.description")}
          >
            <div data-action="settings-close-to-tray">
              <Switch checked={closeToTray.value()} onChange={closeToTray.select} />
            </div>
          </SettingsRow>
          <SettingsRow
            title={language.t("settings.general.row.autoStart.title")}
            description={language.t("settings.general.row.autoStart.description")}
          >
            <div data-action="settings-auto-start">
              <Switch checked={autoStart.value()} onChange={autoStart.select} />
            </div>
          </SettingsRow>
          <SettingsRow
            title={language.t("settings.general.row.updaterAutoCheck.title")}
            description={language.t("settings.general.row.updaterAutoCheck.description")}
          >
            <div data-action="settings-updater-auto-check">
              <Switch checked={updaterAutoCheck.value()} onChange={updaterAutoCheck.select} />
            </div>
          </SettingsRow>
          <SettingsRow
            title={language.t("settings.general.row.updaterInstallOnQuit.title")}
            description={language.t("settings.general.row.updaterInstallOnQuit.description")}
          >
            <div data-action="settings-updater-install-on-quit">
              <Switch checked={updaterInstallOnQuit.value()} onChange={updaterInstallOnQuit.select} />
            </div>
          </SettingsRow>
          <SettingsRow
            title={language.t("settings.general.row.cliShim.title")}
            description={language.t("settings.general.row.cliShim.description")}
          >
            <div data-action="settings-install-cli-shim">
              <Button variant="secondary" size="small" onClick={() => void installCli()}>
                {language.t("settings.general.row.cliShim.action")}
              </Button>
            </div>
          </SettingsRow>
        </SettingsList>
      </section>
    </Show>
  )
}

export const SettingsGeneral: Component = () => {
  const language = useLanguage()
  const platform = usePlatform()
  const settings = useSettings()
  const mobile = createMediaQuery("(max-width: 767px)")
  const desktop = createMemo(() => platform.platform === "desktop")

  const pinchZoom = createOptimisticSetting({
    source: () => (desktop() && "getPinchZoomEnabled" in platform) || undefined,
    initial: false,
    initialMeta: undefined,
    load: async () => ({ value: (await platform.getPinchZoomEnabled?.()) ?? false, meta: undefined }),
    write: (checked) => platform.setPinchZoomEnabled?.(checked),
  })

  const spellcheck = createOptimisticSetting({
    source: () => (desktop() && "getSpellcheckEnabled" in platform) || undefined,
    initial: true,
    initialMeta: undefined,
    load: async () => ({ value: (await platform.getSpellcheckEnabled?.()) ?? true, meta: undefined }),
    write: (checked) => platform.setSpellcheckEnabled?.(checked),
  })

  const GeneralSection = () => (
    <div class="settings-section">
      <h3 class="settings-section-title">{language.t("settings.general.section.general")}</h3>
      <SettingsList>
        <InterfaceModeSetting />
        <SettingsRow
          title={language.t("settings.general.row.sharedSidePanel.title")}
          description={language.t("settings.general.row.sharedSidePanel.description")}
        >
          <div data-action="settings-shared-side-panel">
            <Switch
              checked={settings.general.sharedSidePanel()}
              onChange={(checked) => settings.general.setSharedSidePanel(checked)}
            />
          </div>
        </SettingsRow>
        <LanguageSetting />

        <WorkspaceDestinationSetting />
        <AutoApprovePermissionsSetting />

        <SettingsRow
          title={language.t("settings.general.row.showCustomAgents.title")}
          description={language.t("settings.general.row.showCustomAgents.description")}
        >
          <div data-action="settings-show-custom-agents">
            <Switch
              checked={settings.general.showCustomAgents()}
              onChange={(checked) => settings.general.setShowCustomAgents(checked)}
            />
          </div>
        </SettingsRow>

        <FollowUpBehaviorSetting />

        <QuestionSubmitKeySetting />

        <OpenFileLinksSetting />

        <ScrollToBottomOnSubmitSetting />

        <Show when={desktop()}>
          <SettingsRow
            title={language.t("settings.general.row.pinchZoom.title")}
            description={language.t("settings.general.row.pinchZoom.description")}
          >
            <div data-action="settings-pinch-zoom">
              <Switch checked={pinchZoom.value()} onChange={pinchZoom.select} />
            </div>
          </SettingsRow>
          <SettingsRow
            title={language.t("settings.general.row.spellcheck.title")}
            description={language.t("settings.general.row.spellcheck.description")}
          >
            <div data-action="settings-spellcheck">
              <Switch checked={spellcheck.value()} onChange={spellcheck.select} />
            </div>
          </SettingsRow>
        </Show>

        <PluginSettingsSections page="general" section="general" />

        <Show when={mobile()}>
          <SettingsRow
            title={language.t("settings.general.row.mobileTitlebarBottom.title")}
            description={language.t("settings.general.row.mobileTitlebarBottom.description")}
          >
            <div data-action="settings-mobile-titlebar-bottom">
              <Switch
                checked={settings.general.mobileTitlebarPosition() === "bottom"}
                onChange={(checked) => settings.general.setMobileTitlebarPosition(checked ? "bottom" : "top")}
              />
            </div>
          </SettingsRow>
        </Show>
      </SettingsList>
    </div>
  )

  return (
    <>
      <div class="settings-tab-header">
        <div class="settings-tab-header-row">
          <div class="flex flex-col gap-1">
            <h2 class="settings-tab-title">{language.t("settings.tab.preferences")}</h2>
            <span class="text-11-regular text-v2-text-text-muted">
              {language.t("settings.preferences.description")}
            </span>
          </div>
          <div class="settings-tab-header-actions">
            <ExternalLink
              data-action="settings-help-feedback"
              href="https://github.com/nareinnprs-create/coderrupee/issues"
              class="inline-flex items-center gap-1.5 text-13-regular text-v2-text-text-muted no-underline hover:text-v2-text-text-base hover:underline"
            >
              {language.t("settings.helpFeedback")}
              <Icon name="arrow-up-right" size="small" />
            </ExternalLink>
          </div>
        </div>
      </div>
      <div class="settings-tab-body settings-tab-body--sectioned">
        <GeneralSection />
        <TerminalSettings />
        <SidebarSettings />
        <SubagentModelsSection />
        <DesktopSettings />
        <StackSection />

        <section class="settings-section" aria-label={language.t("settings.timeline.title")}>
          <h3 class="settings-section-title">{language.t("settings.timeline.title")}</h3>
          <SettingsList>
            <div class="border-b-[0.5px] border-v2-border-border-base py-5">
              <TimelineDetailControl
                value={settings.general.timelineDetail()}
                onChange={settings.general.setTimelineDetail}
              />
            </div>
            <TimelineWidthSetting />
            <BackgroundActivitySetting />
            <SettingsRow
              title={language.t("settings.timeline.row.foldUserMessages.title")}
              description={language.t("settings.timeline.row.foldUserMessages.description")}
            >
              <div data-action="settings-fold-user-messages">
                <Switch
                  checked={settings.general.foldUserMessages()}
                  onChange={(checked) => settings.general.setFoldUserMessages(checked)}
                  hideLabel
                >
                  {language.t("settings.timeline.row.foldUserMessages.title")}
                </Switch>
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.timeline.row.turnDiffs.title")}
              description={language.t("settings.timeline.row.turnDiffs.description")}
            >
              <div data-action="settings-show-turn-diffs">
                <Switch
                  checked={settings.general.showTurnDiffs()}
                  onChange={(checked) => settings.general.setShowTurnDiffs(checked)}
                />
              </div>
            </SettingsRow>
            <SettingsRow
              title={language.t("settings.timeline.row.wrapCodeBlocks.title")}
              description={language.t("settings.timeline.row.wrapCodeBlocks.description")}
            >
              <div data-action="settings-wrap-code-blocks">
                <Switch
                  checked={settings.general.wrapCodeBlocks()}
                  onChange={(checked) => settings.general.setWrapCodeBlocks(checked)}
                />
              </div>
            </SettingsRow>
          </SettingsList>
        </section>

        <PluginSettingsSections page="general" />
      </div>
    </>
  )
}
