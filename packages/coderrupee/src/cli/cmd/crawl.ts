import type { Argv } from "yargs"
import { EOL } from "os"
import { cmd, type WithDoubleDash } from "./cmd"
import { UI } from "../ui"
import { errorMessage } from "@coderrupee/tui/util/error"
import { convertHTMLToMarkdown } from "@/tool/webfetch"

type CrawlArgs = { url?: string | undefined; out?: string | undefined }

const builder = (yargs: Argv) =>
  yargs
    .positional("url", { describe: "URL of the page to crawl", type: "string" })
    .option("out", { describe: "write the markdown to this file instead of stdout", type: "string" })

export const CrawlCommand = cmd<{}, CrawlArgs>({
  command: "crawl <url>",
  describe: "fetch a web page and print it as clean markdown",
  builder,
  async handler(rawArgs) {
    const args = rawArgs as unknown as WithDoubleDash<CrawlArgs>
    if (!args.url || !/^https?:\/\//i.test(args.url)) {
      UI.error("URL must start with http:// or https://")
      process.exitCode = 1
      return
    }

    let response: Response
    try {
      response = await fetch(args.url, {
        headers: { "User-Agent": "coderrupee", Accept: "text/html;q=1.0, text/plain;q=0.8, */*;q=0.1" },
      })
    } catch (error) {
      UI.error(`Could not fetch ${args.url}: ${errorMessage(error)}`)
      process.exitCode = 1
      return
    }
    if (!response.ok) {
      UI.error(`Fetch failed: HTTP ${response.status} from ${args.url}`)
      process.exitCode = 1
      return
    }

    const body = await response.text()
    const markdown = (response.headers.get("content-type") ?? "").includes("text/html")
      ? convertHTMLToMarkdown(body)
      : body
    if (args.out) {
      await Bun.write(args.out, markdown + EOL)
      return
    }
    process.stdout.write(markdown + EOL)
  },
})
