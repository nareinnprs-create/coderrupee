import { createSignal, onCleanup, Show } from "solid-js"
import { announcer, type Announcement } from "@/settings/screen-reader"

/** Two live regions so polite status updates and urgent approval prompts keep their priority. */
export function ScreenReaderAnnouncer() {
  const [current, setCurrent] = createSignal<Announcement | undefined>(announcer.current())
  onCleanup(announcer.subscribe(setCurrent))

  const text = (priority: Announcement["priority"]) => {
    const value = current()

    if (!value || value.priority !== priority) return undefined

    // Repeat the same phrase with a zero-width toggle so screen readers announce it again.
    return value.id % 2 ? `${value.text}\u200b` : value.text
  }

  return (
    <>
      <div
        class="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="screen-reader-announcer"
        data-priority="polite"
      >
        <Show when={text("polite")}>{(value) => <span>{value()}</span>}</Show>
      </div>
      <div
        class="sr-only"
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        data-slot="screen-reader-announcer"
        data-priority="assertive"
      >
        <Show when={text("assertive")}>{(value) => <span>{value()}</span>}</Show>
      </div>
    </>
  )
}
