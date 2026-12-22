import { parseGenerativeUi } from "./generative-ui-outline"
import { GenerativeUi } from "./generative-ui"
import { Markdown } from "./markdown"

const workflow = [
  "```ui",
  "row",
  "  box Before",
  "    text One grammar per fence",
  "  arrow",
  "  box After",
  "    text One outline",
  "```",
].join("\n")

const settings = [
  "```ui",
  "screen Hex settings",
  "  title Microphone",
  "  toggle {on} Skip a closed laptop's mic",
  "  toggle {off} Ask before switching",
  "  box Status",
  "    item {done} Parser · landed",
  "    item {working} Views · on a branch",
  "    kv Owner: #108",
  "  box Actions",
  "    chips voice, spoken, agent",
  "    rule",
  "    button {primary} Ship",
  "    button Hold",
  "```",
].join("\n")

const chat = [
  "```ui",
  "phone iPhone",
  "  from Harbor",
  "  say Alex {voice}: filter Lumen to Hex",
  "  say build {claude-opus-5-5}: Filtered. #96 waits on a pick.",
  "    tools harbor, lumen",
  "  say you: Looks good",
  "  field Message",
  "```",
].join("\n")

const invalid = "```ui\nbuton Save\n```"

export default {
  title: "CoderRupee/Session/Generative UI",
  id: "session-generative-ui",
}

export const Workflow = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={workflow} />
    </div>
  ),
}

export const SettingsScreen = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={settings} />
    </div>
  ),
}

export const PhoneChat = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={chat} />
    </div>
  ),
}

export const UnknownPartRendersQuietly = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={invalid} />
    </div>
  ),
}

export const EmptyFallsBackToCode = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={"```ui\n   \n```"} />
    </div>
  ),
}

export const NativeOutline = {
  render: () => {
    const parsed = parseGenerativeUi(workflow.replace(/^```ui\n|\n```$/g, ""))
    return (
      <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
        {parsed.ok ? <GenerativeUi outline={parsed.outline} /> : null}
      </div>
    )
  },
}
