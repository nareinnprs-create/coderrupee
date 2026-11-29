/** A server-rendered view of the stats the CLI aggregates, for `coderrupee stats --serve`. */

type Tokens = { input: number; output: number; cache: { read: number; write: number } }

export type DashboardStats = {
  totalSessions: number
  totalMessages: number
  totalCost: number
  cacheSavings: number
  days: number
  costPerDay: number
  totalTokens: Tokens
  modelUsage: Record<string, { messages: number; cost: number; cacheSavings: number; tokens: Tokens }>
  projectUsage: Record<string, { sessions: number; cost: number; tokens: Tokens }>
}

const money = (value: number) => `$${(Number.isFinite(value) ? value : 0).toFixed(2)}`

const count = (value: number) =>
  value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1_000 ? `${(value / 1_000).toFixed(1)}K` : `${value}`

function escape(value: string) {
  return value.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]!)
}

export function renderDashboard(stats: DashboardStats) {
  const models = Object.entries(stats.modelUsage).sort(([, a], [, b]) => b.cost - a.cost)
  const projects = Object.entries(stats.projectUsage).sort(([, a], [, b]) => b.cost - a.cost)

  const rows = (entries: string[][]) =>
    entries.map((cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join("")}</tr>`).join("")

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>CoderRupee spend</title>
<style>
body{font:14px/1.5 system-ui,sans-serif;margin:0;padding:32px;background:#0e0f13;color:#e8e9ee}
h1{font-size:18px;margin:0 0 4px}
p.muted{color:#8b8f9a;margin:0 0 24px}
section{margin:0 0 28px;max-width:760px}
h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#8b8f9a;margin:0 0 8px}
table{width:100%;border-collapse:collapse}
td,th{padding:6px 8px;border-bottom:1px solid #23252c;text-align:left;font-variant-numeric:tabular-nums}
td:not(:first-child),th:not(:first-child){text-align:right}
th{color:#8b8f9a;font-weight:500}
</style>
</head>
<body>
<h1>CoderRupee spend</h1>
<p class="muted">${stats.totalSessions} sessions over ${stats.days} day(s) &middot; ${money(stats.costPerDay)} per day &middot; cache saved ${money(stats.cacheSavings)}</p>
<section>
<h2>Totals</h2>
<table>
${rows([
  ["Cost", money(stats.totalCost)],
  ["Messages", count(stats.totalMessages)],
  ["Input tokens", count(stats.totalTokens.input)],
  ["Output tokens", count(stats.totalTokens.output)],
  ["Cache read", count(stats.totalTokens.cache.read)],
  ["Cache write", count(stats.totalTokens.cache.write)],
])}
</table>
</section>
<section>
<h2>Models</h2>
<table>
<tr><th>Model</th><th>Messages</th><th>Input</th><th>Output</th><th>Cache saved</th><th>Cost</th></tr>
${rows(
  models.map(([model, usage]) => [
    escape(model),
    count(usage.messages),
    count(usage.tokens.input),
    count(usage.tokens.output),
    money(usage.cacheSavings),
    money(usage.cost),
  ]),
)}
</table>
</section>
<section>
<h2>Projects</h2>
<table>
<tr><th>Project</th><th>Sessions</th><th>Input</th><th>Output</th><th>Cost</th></tr>
${rows(
  projects.map(([project, usage]) => [
    escape(project),
    count(usage.sessions),
    count(usage.tokens.input),
    count(usage.tokens.output),
    money(usage.cost),
  ]),
)}
</table>
</section>
</body>
</html>`
}
