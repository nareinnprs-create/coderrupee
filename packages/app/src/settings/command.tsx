import { useCommand } from "@/shell/commands/command"
import { useLanguage } from "@/runtime/i18n/language"
import { useSettingsSurface } from "./surface"
import type { SettingsRootTab } from "./surface"

export const settingsOpenCommand = { id: "settings.open", keybind: "mod+comma" }

export function useSettingsDialog(defaultValue?: SettingsRootTab) {
  const settings = useSettingsSurface()

  return () => settings.open(defaultValue)
}

export function useSettingsCommand() {
  const command = useCommand()
  const language = useLanguage()
  const settings = useSettingsSurface()
  const show = () => settings.open()

  command.register("settings", () => [
    {
      ...settingsOpenCommand,
      title: language.t("command.settings.open"),
      category: language.t("command.category.settings"),
      onSelect: show,
    },
    {
      id: "automations.open",
      title: language.t("command.automations.open"),
      description: language.t("command.automations.open.description"),
      category: language.t("command.category.settings"),
      slash: "automations",
      onSelect: () => settings.open("automations"),
    },
    {
      id: "automations.open.alias",
      title: language.t("command.automations.open"),
      category: language.t("command.category.settings"),
      slash: "automation",
      hidden: true,
      onSelect: () => settings.open("automations"),
    },
    {
      id: "secrets.open",
      title: language.t("command.secrets.open"),
      description: language.t("command.secrets.open.description"),
      category: language.t("command.category.settings"),
      slash: "secret",
      onSelect: () => settings.open("secrets"),
    },
    {
      id: "developer.open",
      title: language.t("command.developer.open"),
      description: language.t("command.developer.open.description"),
      category: language.t("command.category.settings"),
      onSelect: () => settings.open("developer"),
    },
  ])

  return show
}
