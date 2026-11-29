import { type ComponentProps } from "solid-js"

export const Mark = (props: { class?: string }) => {
  return (
    <svg
      data-component="logo-mark"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 16 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g stroke="var(--icon-strong-base)" stroke-width="2.05" fill="none">
        <path data-slot="logo-logo-mark-shadow" d="M6.15 1.38H0V18.62H6.15" />
        <path data-slot="logo-logo-mark-mono" d="M6.15 1.38H15.38V10H6.15M6.15 10L16 18.62" />
      </g>
    </svg>
  )
}

export const Splash = (props: Pick<ComponentProps<"svg">, "ref" | "class">) => {
  return (
    <svg
      ref={props.ref}
      data-component="logo-splash"
      classList={{ [props.class ?? ""]: !!props.class }}
      viewBox="0 0 80 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2.5" y="2.5" width="75" height="95" rx="17.5" fill="var(--icon-strong-base)" stroke="#FF765F" stroke-width="5" />
    </svg>
  )
}

export const Logo = (props: { class?: string }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 294 42"
      fill="none"
      classList={{ [props.class ?? ""]: !!props.class }}
    >
      <g>
        <path d="M24 30H6V18H24V30Z" fill="var(--icon-weak-base)" />
        <path d="M24 12H6V30H24V36H0V6H24V12Z" fill="var(--icon-base)" />
        <path d="M48 30H36V18H48V30Z" fill="var(--icon-weak-base)" />
        <path d="M48 12H36V30H48V12ZM54 36H30V6H54V36Z" fill="var(--icon-base)" />
        <path d="M78 30H66V18H78V30Z" fill="var(--icon-weak-base)" />
        <path d="M78 12H66V30H78V12ZM84 36H60V6H78V0H84V36Z" fill="var(--icon-base)" />
        <path d="M114 24V30H96V24H114Z" fill="var(--icon-weak-base)" />
        <path d="M96 12V18H108V12H96ZM114 24H96V30H114V36H90V6H114V24Z" fill="var(--icon-base)" />
        <path d="M138 30H126V18H138V30Z" fill="var(--icon-weak-base)" />
        <path d="M126 36H120V6H126V36ZM138 12H126V6H138V12ZM138 18H132V12H138V18Z" fill="var(--icon-base)" />
        <path d="M168 30H156V18H168V30Z" fill="var(--icon-strong-base)" />
        <path d="M156 36H150V6H156V36ZM168 12H156V6H168V12ZM168 18H162V12H168V18Z" fill="var(--icon-strong-base)" />
        <path d="M198 30H186V18H198V30Z" fill="var(--icon-strong-base)" />
        <path d="M186 30H198V6H204V36H180V6H186V30Z" fill="var(--icon-strong-base)" />
        <path d="M228 30H216V18H228V30Z" fill="var(--icon-strong-base)" />
        <path d="M216 30H228V12H216V30ZM234 36H216V42H210V6H234V36Z" fill="var(--icon-strong-base)" />
        <path d="M264 24V30H246V24H264Z" fill="var(--icon-strong-base)" />
        <path d="M246 12V18H258V12H246ZM264 24H246V30H264V36H240V6H264V24Z" fill="var(--icon-strong-base)" />
        <path d="M294 24V30H276V24H294Z" fill="var(--icon-strong-base)" />
        <path d="M276 12V18H288V12H276ZM294 24H276V30H294V36H270V6H294V24Z" fill="var(--icon-strong-base)" />
      </g>
    </svg>
  )
}
