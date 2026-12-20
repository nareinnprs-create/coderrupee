import { expect, test } from "bun:test"

const windows = process.platform === "win32"
// Windows terminates the process on process.kill instead of delivering catchable signals;
// exercise the installed SIGINT handler through the process event emitter instead.
const signal = windows ? "SIGINT" : "SIGUSR2"
const deliver = windows ? `process.emit(${JSON.stringify(signal)})` : `process.kill(process.pid, ${JSON.stringify(signal)})`

test(
  "an installed signal survives absent and removed subscribers",
  async () => {
    const child = Bun.spawn(
      [
        process.execPath,
        "-e",
        `
    import { ProcessSignal } from ${JSON.stringify(new URL("./process-signal.ts", import.meta.url).href)};
    const deadline = setTimeout(() => process.exit(2), 10000);
    let ignored = 0;
    ProcessSignal.install(${JSON.stringify(signal)}, () => {
      console.log("ignored");
      if (++ignored === 2) {
        clearTimeout(deadline);
        process.exit(0);
      }
      const remove = ProcessSignal.subscribe(${JSON.stringify(signal)}, () => {
        console.log("captured");
        remove();
        ${deliver};
      });
      ${deliver};
    });
    ${deliver};
  `,
      ],
      { stdout: "pipe", stderr: "pipe" },
    )
    expect(await new Response(child.stderr).text()).toBe("")
    expect(await child.exited).toBe(0)
    expect((await new Response(child.stdout).text()).trim().split("\n")).toEqual(["ignored", "captured", "ignored"])
  },
  15000,
)
