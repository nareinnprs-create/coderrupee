import { expect, test } from "bun:test"
import { remoteAddress } from "./remote"

test.each([
  [
    "the tunnel among the server's own addresses",
    [
      "http://127.0.0.1:49374",
      "http://192.168.10.248:49374",
      "http://100.87.251.43:49374",
      "https://cbf8424f2044b16d.vcybm3xt4hhu.opentunnel.xyz",
    ],
    "https://cbf8424f2044b16d.vcybm3xt4hhu.opentunnel.xyz",
  ],
  [
    "the LAN address when there is no tunnel",
    ["http://127.0.0.1:49374", "http://192.168.10.248:49374"],
    "http://192.168.10.248:49374",
  ],
  ["the loopback address when that is all the server listens on", ["http://127.0.0.1:49374"], "http://127.0.0.1:49374"],
  ["nothing from a malformed address", ["not a url"], undefined],
])("remote address: %s", (_, urls, expected) => {
  expect(remoteAddress(urls)).toEqual(expected)
})
