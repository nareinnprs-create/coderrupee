import { createSimpleContext } from "./helper"
import { createMarkdownParser } from "./marked-parser"
import { registerCoderRupeeTheme } from "./marked-theme-register"

export { CoderRupeeTheme } from "./marked-theme"

registerCoderRupeeTheme()

export const { use: useMarked, provider: MarkedProvider } = createSimpleContext({
  name: "Marked",
  init: () => createMarkdownParser(),
})
