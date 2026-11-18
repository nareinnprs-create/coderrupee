import { Icon } from "@coderrupee/ui/icon"
import {
  Toast,
  showToast as showLegacyToast,
  toaster as legacyToaster,
  type ToastOptions,
} from "@coderrupee/ui/toast"
import type { JSX } from "solid-js"
import { ToastV2, showToastV2, toasterV2 } from "@coderrupee/ui/v2/toast-v2"

let v2 = false

export function setV2Toast(value: boolean) {
  v2 = value
}

export function ToastRegion(props: { v2: boolean }) {
  if (props.v2) return <ToastV2.Region />
  return <Toast.Region />
}

export function showToast(options: ToastOptions | string) {
  if (!v2) return showLegacyToast(options)
  if (typeof options === "string") return showToastV2(options)

  return showToastV2({
    ...options,
    icon: resolveIcon(options.icon, options.variant),
    actions: options.actions?.map((action) => ({
      ...action,
      variant: action.onClick === "dismiss" ? "secondary" : "primary",
    })),
  })
}

// v1 and v2 ids come from separate registries, so dismissal has to use the same
// implementation that issued the id.
export function dismissToast(toastId: number) {
  if (!v2) return legacyToaster.dismiss(toastId)
  return toasterV2.dismiss(toastId)
}

function resolveIcon(icon: ToastOptions["icon"], variant: ToastOptions["variant"]) {
  // SAFETY: solid-sonner inserts `icon` as a JSX child and Solid calls a function child under the
  // toast's render owner; the v2 region renders it the same way, so the function passes through.
  if (icon !== undefined) return icon as JSX.Element
  return variant === "success" ? <Icon name="check" /> : undefined
}
