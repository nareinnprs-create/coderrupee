import { parseGenerativeUi } from "./generative-ui-outline"
import { GenerativeUi } from "./generative-ui"
import { Markdown } from "./markdown"

const markdownOutline = [
  "```ui",
  "title: Release status",
  "description: Checks for version 2.4.1",
  "status: success | Deployed in 42s",
  "facts:",
  "- Version: 2.4.1",
  "- Tests: 128 passed",
  "rows:",
  "- [check] Build | passed",
  "- [clock] Deploy | running",
  "chat:",
  "- user: Should we ship?",
  "- assistant: Yes, all checks pass.",
  "```",
].join("\n")

const jsonOutline = [
  "```ui",
  JSON.stringify(
    {
      title: "Deploy summary",
      frames: [
        {
          title: "Checks",
          tone: "success",
          status: { label: "All green", detail: "3 checks", tone: "success" },
          facts: [
            { label: "Build", value: "passed" },
            { label: "Tests", value: "128" },
          ],
          rows: [
            { label: "Build", icon: "check", state: "passed" },
            { label: "Deploy", detail: "us-east", icon: "terminal", state: "running" },
          ],
        },
      ],
    },
    null,
    2,
  ),
  "```",
].join("\n")

export default {
  title: "CoderRupee/Session/Generative UI",
  id: "session-generative-ui",
}

export const MarkdownOutline = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={markdownOutline} />
    </div>
  ),
}

export const JsonOutline = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={jsonOutline} />
    </div>
  ),
}

export const InvalidFallsBackToCode = {
  render: () => (
    <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
      <Markdown text={"```ui\n{ not valid json\n```"} />
    </div>
  ),
}

export const NativeOutline = {
  render: () => {
    const parsed = parseGenerativeUi(markdownOutline.replace(/^```ui\n|\n```$/g, ""))
    return (
      <div class="mx-auto max-w-[640px] rounded-lg border border-border-weak-base bg-background-base px-5 py-4">
        {parsed.ok ? <GenerativeUi outline={parsed.outline} /> : null}
      </div>
    )
  },
}
