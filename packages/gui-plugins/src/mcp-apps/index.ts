import { Schema } from "effect"
import { Plugin, Store } from "@coderrupee/plugin/gui"
import en from "./i18n/en"

/** Interactive `ui://` MCP Apps are off until the user enables them in Settings. */
const Config = Schema.Struct({
  enabled: Schema.Boolean,
})

export default Plugin.define({
  stores: {
    config: Store.global(Config, { enabled: false }),
  },
  i18n: { en },
})
