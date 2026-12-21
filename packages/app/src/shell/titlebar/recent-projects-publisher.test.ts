import { describe, expect, test } from "bun:test"
import { createRecentProjectsPublisher } from "./recent-projects-publisher"

describe("recent projects publisher", () => {
  test("merges servers, dedupes paths, caps entries, and clears removed servers", () => {
    const published: { name: string; path: string }[][] = []
    const publisher = createRecentProjectsPublisher({
      setRecentProjects: (entries) => {
        published.push(entries)
      },
    })

    publisher.set("a", [
      { name: "one", path: "/repo/one" },
      { name: "two", path: "/repo/two" },
    ])
    publisher.set("b", [
      { name: "two again", path: "/repo/two" },
      { name: "three", path: "/repo/three" },
    ])
    publisher.clear("a")

    expect(published.at(-1)).toEqual([
      { name: "two again", path: "/repo/two" },
      { name: "three", path: "/repo/three" },
    ])
  })

  test("caps at ten recent projects", () => {
    const published: { name: string; path: string }[][] = []
    const publisher = createRecentProjectsPublisher({
      setRecentProjects: (entries) => {
        published.push(entries)
      },
    })
    const entries = Array.from({ length: 15 }, (_, index) => ({ name: `p${index}`, path: `/repo/${index}` }))

    publisher.set("a", entries)
    expect(published.at(-1)).toHaveLength(10)
  })
})
