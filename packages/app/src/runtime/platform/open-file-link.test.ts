import { describe, expect, test } from "bun:test"
import { fileHrefToPath, opensFileLinkInSystem } from "./open-file-link"

describe("open file link target", () => {
  test("maps file URLs to filesystem paths on POSIX and Windows", () => {
    expect(fileHrefToPath("file:///home/me/app.ts")).toBe("/home/me/app.ts")
    expect(fileHrefToPath("file:///C:/repo/src/app.ts?start=1#L2")).toBe("C:/repo/src/app.ts")
    expect(fileHrefToPath("file:///C:/repo/My%20File.ts")).toBe("C:/repo/My File.ts")
  })

  test("rejects non-file and remote file URLs", () => {
    expect(fileHrefToPath("https://example.com/app.ts")).toBeUndefined()
    expect(fileHrefToPath("file://server/share/app.ts")).toBeUndefined()
    expect(fileHrefToPath("not a url")).toBeUndefined()
  })

  test("only the browser target opens links in the system application", () => {
    expect(opensFileLinkInSystem("browser")).toBe(true)
    expect(opensFileLinkInSystem("side")).toBe(false)
  })
})
