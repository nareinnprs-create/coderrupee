import type { Hooks, Plugin } from "@coderrupee/plugin"

// CoderRupee builtin plugin surface. Behavior plugins that exist as core services/tools
// (tools, prompts, config loaders, provider adapters, websearch adapters) are listed here
// under the coderrupee.* namespace so the plugin inventory reports the same builtin
// capabilities. A few hooks carry real behavior; the rest are declarative.
const suffixes = [
  "tool.input.repair",
  "config.worktree",
  "config.mcp",
  "mcp.codemode.defaults",
  "wellknown",
  "vcs.git",
  "agent",
  "fork-notice",
  "home-memory",
  "plan",
  "command",
  "goal",
  "skill",
  "vcs.hg",
  "models.dev",
  "provider.amazon.bedrock",
  "provider.azure",
  "provider.bifrost",
  "provider.cerebras",
  "provider.chatgpt",
  "provider.cloudflare.ai.gateway",
  "provider.cloudflare.workers.ai",
  "provider.databricks",
  "provider.digitalocean",
  "provider.github.copilot",
  "provider.gitlab",
  "provider.google-ai-plan",
  "provider.google.vertex",
  "provider.kilo",
  "provider.kong",
  "provider.litellm",
  "provider.llmgateway",
  "provider.lmstudio",
  "provider.modal",
  "provider.neon",
  "provider.nvidia",
  "provider.ollama",
  "provider.opencode",
  "provider.snowflake.cortex",
  "provider.openai",
  "provider.openai.persistent-reminders",
  "provider.openai-context-caps",
  "provider.openrouter",
  "provider.poe",
  "provider.portkey",
  "provider.prompt-cache-key",
  "provider.sap.ai.core",
  "provider.vllm",
  "provider.xai",
  "provider.zenmux",
  "provider.claude-context-caps",
  "provider.claude-agent",
  "websearch.exa",
  "websearch.firecrawl",
  "websearch.parallel",
  "websearch.perplexity",
  "websearch.tavily",
  "websearch.tinyfish",
  "tool.patch",
  "prompt.openai",
  "prompt.anthropic",
  "prompt.arcee",
  "prompt.meta",
  "prompt.kimi",
  "prompt.verbosity",
  "prompt.identity",
  "tool.edit",
  "tool.env-secret",
  "tool.glob",
  "tool.grep",
  "tool.image-generate",
  "tool.video-generate",
  "tool.classify",
  "tools",
  "tools.mcp-events",
  "tools.mcp-resources",
  "tool.question",
  "tool.read",
  "tool.artifact",
  "tool.automation",
  "tool.cancel",
  "tool.wait",
  "tool.cd",
  "tool.machine",
  "tool.cross-session",
  "tool.session-interrupt",
  "tool.session-search",
  "tool.shell",
  "tool.skill",
  "tool.subagent",
  "tool.codemode-agents",
  "tool.todo",
  "tool.webfetch",
  "tool.websearch",
  "tool.write",
  "warming",
  "config.instruction",
  "config.reference",
  "config.agent",
  "browser",
  "config.command",
  "config.compaction",
  "config.formatter",
  "config.image",
  "config.location-watcher",
  "config.shell",
  "config.session-search",
  "config.snapshot",
  "config.tool-output",
  "config.compatibility",
  "config.skill",
  "mcp.skill",
  "config.identity",
  "config.provider",
  "provider.discovery",
  "provider.dynamic",
  "config.websearch",
  "config.policy",
] as const

const noop: Plugin = async () => ({})

const hooksFor = (suffix: (typeof suffixes)[number]): Plugin => {
  if (suffix === "tool.input.repair") {
    return async () => ({
      "tool.execute.before": async (_input, output) => {
        if (typeof output.args === "string") {
          try {
            output.args = JSON.parse(output.args)
          } catch {
            // Leave malformed input untouched so the tool reports its normal validation error.
          }
        } else if (output.args && typeof output.args === "object" && !Array.isArray(output.args)) {
          for (const [key, value] of Object.entries(output.args)) {
            if (value === undefined) delete (output.args as Record<string, unknown>)[key]
          }
        }
      },
    } satisfies Hooks)
  }
  if (suffix === "mcp.codemode.defaults") {
    return async () => ({
      config: async (config) => {
        const mcp = (config as { mcp?: Record<string, unknown> }).mcp
        if (!mcp || typeof mcp !== "object") return
        for (const entry of Object.values(mcp)) {
          if (entry && typeof entry === "object" && !("codemode" in entry)) {
            ;(entry as Record<string, unknown>).codemode = true
          }
        }
      },
    } satisfies Hooks)
  }
  return noop
}

export const builtinPlugins: Array<{ id: string; plugin: Plugin }> = suffixes.map((suffix) => ({
  id: `coderrupee.${suffix}`,
  plugin: hooksFor(suffix),
}))
