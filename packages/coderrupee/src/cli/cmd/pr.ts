import { Effect } from "effect"
import { UI } from "../ui"
import { effectCmd, fail } from "../effect-cmd"
import { Git } from "@/git"
import { InstanceRef } from "@/effect/instance-ref"
import { Process } from "@/util/process"
import { Session } from "@/session/session"
import { SessionID } from "@/session/schema"
import { PrPlan } from "./pr/plan"

export const PrCommand = effectCmd({
  command: "pr [number]",
  describe: "open a PR from this session's work, or fetch and check out PR <number>",
  builder: (yargs) =>
    yargs
      .positional("number", {
        type: "number",
        describe: "PR number to fetch and check out instead of creating a PR",
      })
      .option("session", {
        alias: ["s"],
        type: "string",
        describe: "session whose work to open a PR for (defaults to the latest session)",
      })
      .option("title", {
        type: "string",
        describe: "PR and commit title (defaults to the session title)",
      })
      .option("base", {
        type: "string",
        describe: "base branch (defaults to the repository default branch)",
      })
      .option("draft", {
        type: "boolean",
        describe: "open the PR as a draft",
        default: false,
      })
      .option("watch", {
        type: "boolean",
        describe: "watch PR checks after opening and report failures",
        default: false,
      }),
  handler: Effect.fn("Cli.pr")(function* (args) {
    const ctx = yield* InstanceRef
    if (!ctx) return yield* fail("Could not load instance context")
    if (ctx.project.vcs !== "git") {
      return yield* fail("Could not find git repository. Please run this command from a git repository.")
    }

    if (args.number !== undefined) return yield* checkout(args.number, ctx.worktree)
    return yield* open(args, ctx.worktree)
  }),
})

const checkout = Effect.fnUntraced(function* (prNumber: number, worktree: string) {
  const git = yield* Git.Service
  const localBranchName = `pr/${prNumber}`
  UI.println(`Fetching and checking out PR #${prNumber}...`)

  const result = yield* Effect.promise(() =>
    Process.run(["gh", "pr", "checkout", `${prNumber}`, "--branch", localBranchName, "--force"], { nothrow: true }),
  )
  if (result.code !== 0) {
    return yield* fail(`Failed to checkout PR #${prNumber}. Make sure you have gh CLI installed and authenticated.`)
  }

  const prInfoResult = yield* Effect.promise(() =>
    Process.text(
      [
        "gh",
        "pr",
        "view",
        `${prNumber}`,
        "--json",
        "headRepository,headRepositoryOwner,isCrossRepository,headRefName,body",
      ],
      { nothrow: true },
    ),
  )

  let sessionId: string | undefined

  if (prInfoResult.code === 0 && prInfoResult.text.trim()) {
    const prInfo = JSON.parse(prInfoResult.text)

    if (prInfo?.isCrossRepository && prInfo.headRepository && prInfo.headRepositoryOwner) {
      const forkOwner = prInfo.headRepositoryOwner.login
      const forkName = prInfo.headRepository.name
      const remoteName = forkOwner

      const remotes = (yield* git.run(["remote"], { cwd: worktree })).text().trim()
      if (!remotes.split("\n").includes(remoteName)) {
        yield* git.run(["remote", "add", remoteName, `https://github.com/${forkOwner}/${forkName}.git`], {
          cwd: worktree,
        })
        UI.println(`Added fork remote: ${remoteName}`)
      }

      yield* git.run(["branch", `--set-upstream-to=${remoteName}/${prInfo.headRefName}`, localBranchName], {
        cwd: worktree,
      })
    }

    if (prInfo?.body) {
      const sessionMatch = prInfo.body.match(/https?:\/\/[^\s)]+\/(?:s|share)\/([a-zA-Z0-9_-]+)/)
      if (sessionMatch) {
        const sessionUrl = sessionMatch[0]
        UI.println(`Found coderrupee session: ${sessionUrl}`)
        UI.println(`Importing session...`)

        const importResult = yield* Effect.promise(() =>
          Process.text(["coderrupee", "import", sessionUrl], { nothrow: true }),
        )
        if (importResult.code === 0) {
          const sessionIdMatch = importResult.text.trim().match(/Imported session: ([a-zA-Z0-9_-]+)/)
          if (sessionIdMatch) {
            sessionId = sessionIdMatch[1]
            UI.println(`Session imported: ${sessionId}`)
          }
        }
      }
    }
  }

  UI.println(`Successfully checked out PR #${prNumber} as branch '${localBranchName}'`)
  UI.println()
  UI.println("Starting coderrupee...")
  UI.println()

  const coderrupeeArgs = sessionId ? ["-s", sessionId] : []
  const code = yield* Effect.promise(
    () =>
      Process.spawn(["coderrupee", ...coderrupeeArgs], {
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
        cwd: process.cwd(),
      }).exited,
  )
  // Match legacy throw semantics — propagate as a defect so the top-level
  // index.ts catch handles it identically (exit 1, "Unexpected error" banner).
  if (code !== 0) return yield* Effect.die(new Error(`coderrupee exited with code ${code}`))
})

const open = Effect.fnUntraced(function* (
  args: { session?: string; title?: string; base?: string; draft?: boolean; watch?: boolean },
  worktree: string,
) {
  const git = yield* Git.Service
  const session = yield* Session.Service

  const info = args.session
    ? yield* session.get(SessionID.make(args.session)).pipe(Effect.catch(() => fail(`Session not found: ${args.session}`)))
    : (yield* session.list({ roots: true, limit: 1 }))[0]
  if (!info) return yield* fail("No session found. Run `coderrupee pr --session <id>` after a session.")

  const changes = yield* git.status(worktree)
  if (changes.length === 0) return yield* fail("Nothing to commit: the working tree is clean.")

  const title = (args.title ?? info.title ?? "Session changes").trim()
  const base = args.base ?? (yield* git.defaultBranch(worktree))?.name ?? "main"
  const current = yield* git.branch(worktree)
  const taken = new Set((yield* git.run(["branch", "--format=%(refname:short)"], { cwd: worktree })).text().split("\n"))
  const branch = current && current !== base ? current : unique(PrPlan.branchName(title), taken)
  if (!current || current === base) {
    const created = yield* git.run(["checkout", "-b", branch], { cwd: worktree })
    if (created.exitCode !== 0) return yield* fail(`Could not create branch ${branch}: ${created.stderr.toString().trim()}`)
  }

  const added = yield* git.run(["add", "-A"], { cwd: worktree })
  if (added.exitCode !== 0) return yield* fail(`Could not stage changes: ${added.stderr.toString().trim()}`)

  const stats = yield* git.stats(worktree, "--cached")
  const diffstat = {
    files: stats.length,
    additions: stats.reduce((total, item) => total + item.additions, 0),
    deletions: stats.reduce((total, item) => total + item.deletions, 0),
  }

  const committed = yield* git.run(["commit", "-m", PrPlan.commitMessage(title, diffstat)], { cwd: worktree })
  if (committed.exitCode !== 0) return yield* fail(`Commit failed: ${committed.stderr.toString().trim()}`)
  UI.println(`Committed ${diffstat.files} file(s) on ${branch}`)

  const remotes = (yield* git.run(["remote"], { cwd: worktree })).text().split(/\r?\n/).filter(Boolean)
  const remote = remotes.includes("origin") ? "origin" : remotes[0]
  if (!remote) return yield* fail("No git remote configured; add one with `git remote add origin <url>`.")

  const pushed = yield* git.run(["push", "-u", remote, branch], { cwd: worktree })
  if (pushed.exitCode !== 0) return yield* fail(`Push failed: ${pushed.stderr.toString().trim()}`)
  UI.println(`Pushed ${branch} to ${remote}`)

  const gh = yield* Effect.promise(() => Process.run(["gh", "--version"], { nothrow: true }))
  if (gh.code !== 0) {
    UI.println("gh CLI not found. The branch is pushed; open the PR from your git host.")
    return
  }

  const created = yield* Effect.promise(() =>
    Process.run(
      [
        "gh",
        "pr",
        "create",
        "--title",
        title,
        "--body",
        PrPlan.prBody({ title, stats: diffstat, session: { id: info.id, url: info.share?.url } }),
        "--base",
        base,
        ...(args.draft ? ["--draft"] : []),
      ],
      { cwd: worktree, nothrow: true },
    ),
  )
  if (created.code !== 0) {
    return yield* fail(`Could not open a PR: ${created.stderr.toString().trim() || created.stdout.toString().trim()}`)
  }
  UI.println(created.stdout.toString().trim())

  if (!args.watch) return
  UI.println("Watching PR checks...")
  const checks = yield* Effect.promise(
    () =>
      Process.spawn(["gh", "pr", "checks", "--watch"], {
        stdin: "inherit",
        stdout: "inherit",
        stderr: "inherit",
        cwd: worktree,
      }).exited,
  )
  // v1 reports failures and stops; fixing them is left to the user or a new session.
  if (checks !== 0) return yield* fail("PR checks failed. See the output above.")
})

function unique(base: string, taken: Set<string>, suffix = 2): string {
  if (!taken.has(base)) return base
  return unique(`${base}-${suffix}`, taken, suffix + 1)
}
