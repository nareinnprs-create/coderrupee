import wordmark from "./brand-wordmark.svg"

/** Static CoderRupee wordmark; the previous letter animation spelled the upstream brand. */
export function AnimatedWordmark(props: { active: boolean }) {
  void props.active
  return <img class="settings-about-wordmark" src={wordmark} alt="CoderRupee" />
}
