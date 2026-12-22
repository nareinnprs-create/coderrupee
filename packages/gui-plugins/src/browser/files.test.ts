import { expect, test } from "bun:test"
import { rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { Browser } from "@coderrupee/plugin-browser/rpc"
import { createBrowserFiles } from "./files"

test("files distinguish pending, failed, unknown and missing desktop copies", async () => {
  const files = createBrowserFiles(() => ["https://example.com"])
  await files.ready

  // Per-tab downloads live in a private folder under the desktop temp directory, matching the reference layout.
  expect(path.dirname(files.directory)).toBe(tmpdir())
  expect(path.basename(files.directory)).toMatch(/^opencode-browser-client-[0-9a-f-]{36}$/)

  try {
    const pending = files.add("download.txt", "text/plain")
    expect(() => files.get(pending.id)).toThrow("do not start a duplicate download")
    pending.state = "failed"
    expect(() => files.get(pending.id)).toThrow("Inspect browser.console")
    expect(() => files.get(Browser.FileID.make(`file_${crypto.randomUUID()}`))).toThrow(
      "not a server path or request ID",
    )
    const id = await files.save("capture.json", "application/json", new TextEncoder().encode("{}"))
    await rm(files.get(id).path)
    // oxlint-disable-next-line typescript-eslint/await-thenable -- bun's expect().rejects is thenable at runtime.
    await expect(files.transfer(id)).rejects.toThrow("on the desktop")
    // oxlint-disable-next-line typescript-eslint/await-thenable -- bun's expect().rejects is thenable at runtime.
    await expect(
      files.save("large.bin", "application/octet-stream", new Uint8Array(Browser.MAX_FILE_BYTES + 1)),
    ).rejects.toThrow("Do not retry an identical capture")
    // The page sees the temp basename as File.name: spaces and non-ASCII stay, only characters no
    // filesystem accepts change, and a bare dot or separator cannot leave the per-file directory.
    expect(path.basename(files.add("Quarter 1 \u00e9\u00e8\u00ea\u00eb\u00e0\u00e7\u00fc\u00f1\u00f8.csv", "text/csv").path)).toBe(
      "Quarter 1 \u00e9\u00e8\u00ea\u00eb\u00e0\u00e7\u00fc\u00f1\u00f8.csv",
    )
    expect(path.basename(files.add("a/b:c?.txt", "text/plain").path)).toBe("a_b_c_.txt")
    expect(path.basename(files.add("..", "text/plain").path)).toBe("file")
    expect(path.dirname(files.add(".", "text/plain").path).startsWith(files.directory)).toBe(true)
  } finally {
    await files.dispose()
  }
})
