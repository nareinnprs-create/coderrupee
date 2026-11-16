import { createSignal, Match, onCleanup, onMount, Show, Switch } from "solid-js"
import { FileIcon } from "@coderrupee/ui/file-icon"
import { Icon as IconV2 } from "@coderrupee/ui/v2/icon"
import { useI18n } from "@coderrupee/ui/context/i18n"
import { getFilenameTruncated } from "@coderrupee/core/util/path"
import { TooltipV2 } from "@coderrupee/ui/v2/tooltip-v2"
import { AttachmentCardV2 } from "./attachment-card-v2"
import { observeReviewElement } from "./review-observer"

/**
 * What a comment is about: lines of a file, or quoted text. A quote from outside the timeline names its source, such
 * as a terminal.
 */
export type CommentCardV2Target =
  | { type: "file"; path: string; selection?: { startLine: number; endLine: number } }
  | { type: "quote"; text: string; source?: { label: string; icon: string } }

export function commentCardTarget(
  comment:
    | { type?: "file"; path: string; selection?: { startLine: number; endLine: number } }
    | { type: "quote"; text: string; source?: { label: string; icon: string } },
): CommentCardV2Target {
  if (comment.type === "quote") return { type: "quote", text: comment.text, source: comment.source }

  return { type: "file", path: comment.path, selection: comment.selection }
}

const QUOTE_PREVIEW_LENGTH = 200

const QUOTE_TOOLTIP_LENGTH = 600

export function quoteTooltip(quote: { text: string; comment?: string }) {
  const text = quote.text.length > QUOTE_TOOLTIP_LENGTH ? `${quote.text.slice(0, QUOTE_TOOLTIP_LENGTH)}…` : quote.text

  return quote.comment ? `${quote.comment}\n\n${text}` : text
}

export function CommentCardV2(props: {
  comment: string
  target: CommentCardV2Target
  active?: boolean
  title?: string
  tooltip?: boolean
  wide?: boolean
  onClick?: () => void
}) {
  const i18n = useI18n()
  let title: HTMLSpanElement | undefined
  const [truncated, setTruncated] = createSignal(false)
  const quote = () => (props.target.type === "quote" ? props.target.text.slice(0, QUOTE_PREVIEW_LENGTH) : undefined)
  const source = () => (props.target.type === "quote" ? props.target.source : undefined)
  const heading = () => props.comment || (quote() ?? "")
  const tooltipDisabled = () => !props.tooltip || (!truncated() && !(props.target.type === "quote" && props.comment))

  onMount(() => {
    const element = title
    if (!element) return
    const sync = () => setTruncated(element.scrollWidth > element.clientWidth)
    const measure = () => requestAnimationFrame(sync)
    const stopObserving = observeReviewElement(element, () => measure())
    void document.fonts?.ready.then(measure)
    onCleanup(stopObserving)
  })

  return (
    <TooltipV2
      placement="top"
      openDelay={1000}
      value={props.title ?? heading()}
      disabled={tooltipDisabled()}
      class={props.wide ? "w-full" : undefined}
      contentStyle={{ "max-width": "320px", "white-space": "pre-wrap" }}
    >
      <AttachmentCardV2
        title={heading()}
        active={props.active}
        clickable={!!props.onClick}
        wide={props.wide}
        surface="base"
        titleRef={(element) => {
          title = element
        }}
        onClick={props.onClick}
      >
        <Switch>
          <Match when={props.target.type === "file" ? props.target : undefined}>
            {(file) => (
              <>
                <FileIcon node={{ path: file().path, type: "file" }} />
                <span>
                  {getFilenameTruncated(file().path, 14)}
                  <Show when={file().selection}>
                    {(sel) =>
                      sel().startLine === sel().endLine ? `:${sel().startLine}` : `:${sel().startLine}-${sel().endLine}`
                    }
                  </Show>
                </span>
              </>
            )}
          </Match>
          <Match when={quote()}>
            {(text) => (
              <>
                <span data-slot="comment-card-quote">
                  <IconV2 name={source()?.icon ?? "outline-quote"} data-slot="attachment-card-icon" />
                  <span data-slot="attachment-card-label" dir="auto">
                    {props.comment ? text() : (source()?.label ?? i18n.t("ui.commentCard.quote"))}
                  </span>
                </span>
                <Show when={props.onClick}>
                  <span data-slot="comment-card-action" data-commented={props.comment ? "" : undefined}>
                    <IconV2 name="comment" data-slot="attachment-card-icon" />
                    <span data-slot="attachment-card-label">
                      {props.comment ? i18n.t("ui.commentCard.editComment") : i18n.t("ui.commentCard.addComment")}
                    </span>
                  </span>
                </Show>
              </>
            )}
          </Match>
        </Switch>
      </AttachmentCardV2>
    </TooltipV2>
  )
}
