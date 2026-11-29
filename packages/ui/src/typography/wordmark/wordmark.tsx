import { createUniqueId, type ComponentProps } from "solid-js"

export function Wordmark(
  props: Pick<ComponentProps<"svg">, "class"> & { fade?: boolean; muted?: boolean; outline?: boolean },
) {
  const mask = createUniqueId()
  const maskGradient = createUniqueId()

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 904.62 129"
      fill="none"
      classList={{
        [props.class ?? ""]: !!props.class,
        "overflow-visible [&_path]:[vector-effect:non-scaling-stroke]": props.outline,
      }}
    >
      <g opacity={props.muted === false ? 1 : 0.6} class="[[data-color-scheme=dark]_&]:opacity-100">
        <g mask={props.fade === false ? undefined : `url(#${mask})`}>
          <g
            opacity={props.muted === false ? 1 : 0.16 * 0.7}
            fill={props.outline ? "none" : "currentColor"}
            stroke={props.outline ? "currentColor" : undefined}
            stroke-width={props.outline ? 1 : undefined}
          >
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M73.8462 36.8571H18.4615V92.1429H73.8462V110.5714H0V18.4286H73.8462V36.8571Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M147.6923 36.8571H110.7692V92.1429H147.6923V36.8571ZM166.1538 110.5714H92.3077V18.4286H166.1538V110.5714Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M240 36.8571H203.0769V92.1429H240V36.8571ZM258.4615 110.5714H184.6154V18.4286H240V0H258.4615V110.5714Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M295.3846 36.8571V55.2857H332.3077V36.8571H295.3846ZM350.7692 73.7143H295.3846V92.1429H350.7692V110.5714H276.9231V18.4286H350.7692V73.7143Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M387.6923 110.5714H369.2308V18.4286H387.6923V110.5714ZM424.6154 36.8571H387.6923V18.4286H424.6154V36.8571ZM424.6154 55.2857H406.1538V36.8571H424.6154V55.2857Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M480 110.5714H461.5385V18.4286H480V110.5714ZM516.9231 36.8571H480V18.4286H516.9231V36.8571ZM516.9231 55.2857H498.4615V36.8571H516.9231V55.2857Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M572.3077 92.1429H609.2308V18.4286H627.6923V110.5714H553.8462V18.4286H572.3077V92.1429Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M664.6154 92.1429H701.5385V36.8571H664.6154V92.1429ZM720 110.5714H664.6154V129H646.1538V18.4286H720V110.5714Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M756.9231 36.8571V55.2857H793.8462V36.8571H756.9231ZM812.3077 73.7143H756.9231V92.1429H812.3077V110.5714H738.4615V18.4286H812.3077V73.7143Z"
            />
            <path
              pathLength={props.outline ? 1 : undefined}
              d="M849.2308 36.8571V55.2857H886.1538V36.8571H849.2308ZM904.6154 73.7143H849.2308V92.1429H904.6154V110.5714H830.7692V18.4286H904.6154V73.7143Z"
            />
          </g>
        </g>
      </g>
      <defs>
        <mask id={mask} style="mask-type:alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="904.62" height="129">
          <rect width="904.62" height="129" fill={`url(#${maskGradient})`} />
        </mask>
        <linearGradient id={maskGradient} x1="452.31" y1="68" x2="452.31" y2="129" gradientUnits="userSpaceOnUse">
          <stop stop-color="white" stop-opacity="0.7" />
          <stop offset="1" stop-color="white" stop-opacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}
