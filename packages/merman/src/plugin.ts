import type { TuiPlugin, TuiPluginModule } from "@coderrupee/plugin/tui/legacy"
import { createMermaidCodeBlockRenderer } from "./markdown.js"

const tui: TuiPlugin = async (api) => {
  api.markdown.registerCodeBlockRenderer(
    "mermaid",
    createMermaidCodeBlockRenderer(api.renderer, () => ({
      colors: {
        text: api.theme.current.markdownText,
        primary: api.theme.current.text,
        secondary: api.theme.current.textMuted,
        muted: api.theme.current.border,
        warning: api.theme.current.info,
        background: api.theme.current.background,
      },
    })),
  )
}

export default { id: "coderrupee.merman", tui } satisfies TuiPluginModule
