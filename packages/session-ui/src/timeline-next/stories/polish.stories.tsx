import { For } from "solid-js"
import { CurrentSessionProviders } from "../../storybook/current-session-story"
import { pendingAndQueuedDocument, subagentDocument } from "../../storybook"
import { timelinePresets } from "../../timeline/detail"
import { NextSessionTimeline } from "./session-timeline"

export default {
  title: "OpenCode/Timeline/Polish toggles",
  id: "timeline-polish",
  parameters: { layout: "fullscreen" },
}

function Frame(props: { label: string; readable?: boolean; smooth?: boolean; iconTiles?: boolean }) {
  return (
    <section class="flex min-w-0 flex-col gap-2">
      <h2 class="px-6 pt-4 text-[12px] font-[530] text-v2-text-text-muted">{props.label}</h2>
      <div class="min-w-0 rounded-lg border border-v2-border-border-base py-4">
        <CurrentSessionProviders document={pendingAndQueuedDocument}>
          <NextSessionTimeline
            document={pendingAndQueuedDocument}
            timelineDetail={timelinePresets[2]!.value}
            readable={props.readable}
            smooth={props.smooth}
            iconTiles={props.iconTiles}
          />
        </CurrentSessionProviders>
      </div>
    </section>
  )
}

export const Default = {
  render: () => (
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-6 py-6">
      <Frame label="Default" />
    </div>
  ),
}

export const HighReadability = {
  render: () => (
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-6 py-6">
      <Frame label="High-readability timeline" readable />
    </div>
  ),
}

export const IconTiles = {
  render: () => (
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-6 py-6">
      <Frame label="Timeline icon tiles" iconTiles />
      <div class="min-w-0 rounded-lg border border-v2-border-border-base py-4">
        <CurrentSessionProviders document={subagentDocument}>
          <NextSessionTimeline
            document={subagentDocument}
            timelineDetail={timelinePresets[2]!.value}
            iconTiles
          />
        </CurrentSessionProviders>
      </div>
    </div>
  ),
}

export const Smooth = {
  render: () => (
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-6 py-6">
      <Frame label="Smooth timeline" smooth />
    </div>
  ),
}

export const AllToggles = {
  render: () => (
    <div class="mx-auto flex w-full max-w-[760px] flex-col gap-6 py-6">
      <For each={["All toggles"]}>
        {(label) => <Frame label={label} readable smooth iconTiles />}
      </For>
    </div>
  ),
}
