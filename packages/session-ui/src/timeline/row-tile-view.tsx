import { Show } from "solid-js"
import { Icon } from "@coderrupee/ui/icon"
import type { RowTileSpec } from "./row-tile"

/** A 22 pt outline icon tile with an optional status pip, rendered beside a timeline row. */
export function TimelineRowTile(props: { tile: RowTileSpec }) {
  return (
    <span data-slot="timeline-row-tile" data-state={props.tile.state} aria-hidden="true">
      <Icon name={props.tile.icon} size="small" />
      <Show when={props.tile.state}>
        <span data-slot="timeline-row-pip" />
      </Show>
    </span>
  )
}
