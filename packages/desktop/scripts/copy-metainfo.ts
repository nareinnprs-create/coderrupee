import { resolveChannel } from "./utils"

const arg = process.argv[2]
const channel = arg === "dev" || arg === "beta" || arg === "prod" ? arg : resolveChannel()

const appId = channel === "prod" ? "ai.coderrupee.desktop" : `ai.coderrupee.desktop.${channel}`
const productName = channel === "prod" ? "CoderRupee" : `CoderRupee ${channel.charAt(0).toUpperCase() + channel.slice(1)}`
const summary = `AI coding agent by Opraiz Technology${channel !== "prod" ? ` (${channel})` : ""}`

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<component type="desktop-application">
  <id>${appId}</id>

  <metadata_license>CC0-1.0</metadata_license>
  <project_license>MIT</project_license>

  <name>${productName}</name>
  <summary>${summary}</summary>

  <developer id="ai.coderrupee">
    <name>CoderRupee</name>
  </developer>

  <description>
    <p>
      CoderRupee is an AI-powered coding agent for the terminal and desktop, built by Opraiz Technology Pvt Ltd. It
      plans, writes, reviews, and ships code with you - across your choice of 75+ models and providers, with durable
      sessions, permission-gated tools, and cost control built in.
    </p>
  </description>

  <launchable type="desktop-id">${appId}.desktop</launchable>

  <content_rating type="oars-1.1" />

  <url type="bugtracker">https://github.com/nareinnprs-create/coderrupee/issues</url>
  <url type="homepage">https://coderrupee.ai</url>
  <url type="vcs-browser">https://github.com/nareinnprs-create/coderrupee</url>

  <screenshots>
    <screenshot type="default">
      <image>https://raw.githubusercontent.com/nareinnprs-create/coderrupee/013ffc46acf1405666adfc8f6a8c832203180764/packages/web/src/assets/lander/screenshot.png</image>
    </screenshot>
  </screenshots>
</component>
`

await Bun.write(`resources/${appId}.metainfo.xml`, xml)
console.log(`Generated metainfo for ${channel} at resources/${appId}.metainfo.xml`)
