import type { Argv } from "yargs"
import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { Database } from "@coderrupee/core/database/database"
import { effectCmd } from "../effect-cmd"

type Row = {
  session_id: string
  title: string
  directory: string | null
  time_created: number
  type: string
  text: string
}

export function snippet(text: string, query: string, before = 60, width = 160) {
  const index = text.toLowerCase().indexOf(query.toLowerCase())
  if (index < 0) return
  const start = Math.max(0, index - before)
  return `…${text.slice(start, Math.min(text.length, start + width)).replaceAll("\n", " ")}…`
}

export const SearchSessionsCommand = effectCmd({  command: "search-sessions <query>",
  describe: "search the text of all past sessions",
  instance: false,
  builder: (yargs: Argv) =>
    yargs
      .positional("query", { type: "string", describe: "text to search for", demandOption: true })
      .option("limit", { type: "number", default: 40, describe: "maximum results to print" }),
  handler: Effect.fn("Cli.searchSessions")(function* (args) {
    const query = args.query.trim()
    if (query.length === 0) return
    const { db } = yield* Database.Service
    const rows = yield* db
      .all<Row>(
        sql`
          select p.session_id, s.title, s.directory, p.time_created, json_extract(p.data, '$.type') as type,
                 json_extract(p.data, '$.text') as text
          from part p
          join message m on m.id = p.message_id
          join session s on s.id = p.session_id
          where p.data like ${"%" + query.replace(/[%_]/g, "!") + "%"} escape "!"
          order by p.time_created desc
          limit ${args.limit * 4}
        `,
      )
      .pipe(Effect.orDie)
    const hits = rows
      .filter((row) => row.type === "text" && row.text && row.text.toLowerCase().includes(query.toLowerCase()))
      .slice(0, args.limit)
    if (hits.length === 0) {
      console.log(`No sessions match "${query}".`)
      return
    }
    for (const row of hits) {
      console.log(`${row.session_id}  ${new Date(row.time_created).toISOString()}  ${row.title}`)
      console.log(`  ${row.directory ?? ""}`)
      console.log(`  ${snippet(row.text, query)}`)
      console.log()
    }
  }),
})

export * as SearchSessions from "./search-sessions"
