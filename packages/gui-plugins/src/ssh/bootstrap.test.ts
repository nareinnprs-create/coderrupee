import { expect, test } from "bun:test"
import { binaryPath, discoverScript, parseRegistration, startScript } from "./bootstrap"
import { RemoteCli } from "./remote-cli"

test("ignores stopped services and registrations that do not match the healthy endpoint", () => {
  const registration = { url: "http://127.0.0.1:1234", password: "secret", version: "2.0.0", pid: 42 }
  const frame = `OPENCODE_SSH_REGISTRATION_BEGIN\n${JSON.stringify(registration)}\nOPENCODE_SSH_REGISTRATION_END\n`
  expect(parseRegistration(`OPENCODE_SSH_STATUS=stopped\n${frame}`)).toBeUndefined()
  expect(parseRegistration(`OPENCODE_SSH_STATUS=http://127.0.0.1:9999\n${frame}`)).toBeUndefined()
  expect(
    parseRegistration(
      `OPENCODE_SSH_STATUS=${registration.url}\nOPENCODE_SSH_REGISTRATION_BEGIN\ninvalid\nOPENCODE_SSH_REGISTRATION_END\n`,
    ),
  ).toBeUndefined()
})

test("reads the current CoderRupee service registration and separate password", () => {
  const registration = { id: "abc", url: "http://127.0.0.1:1234", version: "2.0.0", pid: 42 }
  const output = [
    `OPENCODE_SSH_STATUS=${registration.url}`,
    "OPENCODE_SSH_REGISTRATION_BEGIN",
    JSON.stringify(registration),
    "OPENCODE_SSH_REGISTRATION_END",
    "OPENCODE_SSH_PASSWORD_BEGIN",
    "secret",
    "OPENCODE_SSH_PASSWORD_END",
    "",
  ].join("\n")

  expect(parseRegistration(output)).toEqual({
    url: registration.url,
    password: "secret",
    version: registration.version,
    pid: registration.pid,
  })
  expect(parseRegistration(output.replace(registration.url, "running http://127.0.0.1:1234"))?.password).toBe("secret")
  expect(
    parseRegistration(
      `OPENCODE_SSH_STATUS=${registration.url}\nOPENCODE_SSH_REGISTRATION_BEGIN\n${JSON.stringify(registration)}\nOPENCODE_SSH_REGISTRATION_END\n`,
    ),
  ).toBeUndefined()
})

test("uses CoderRupee remote CLI paths and keeps legacy OpenCode discovery as a fallback", () => {
  expect(binaryPath("2.0.0")).toBe("$HOME/.coderrupee/desktop-ssh/2.0.0/coderrupee")
  expect(discoverScript).toContain(".coderrupee/desktop-ssh")
  expect(discoverScript).toContain("*/coderrupee")
  expect(discoverScript).toContain('"$HOME/.coderrupee/bin/coderrupee"')
  expect(discoverScript).toContain(".opencode/desktop-ssh")
  expect(discoverScript).toContain('"$HOME/.opencode/bin/opencode"')
  expect(discoverScript).toContain('"$state/coderrupee"/service*.json')
  expect(discoverScript).toContain('"$state/coderrupee/server.json"')
  expect(discoverScript).toContain('"$state/coderrupee/password"')
  expect(startScript("2.0.0")).toContain('cli="$HOME/.coderrupee/desktop-ssh/2.0.0/coderrupee"')
  expect(startScript("2.0.0", true)).toContain('"$cli" service restart')
})

test("rejects unsafe versions and platforms in remote installation paths", () => {
  expect(() => binaryPath('2.0.0"; whoami')).toThrow()
  expect(RemoteCli.archiveUrl("linux-x64-baseline-musl", "2.0.0-beta.1")).toBe(
    "https://registry.npmjs.org/@coderrupee/coderrupee-linux-x64-baseline-musl/-/coderrupee-linux-x64-baseline-musl-2.0.0-beta.1.tgz",
  )
  expect(() => RemoteCli.installScript({ version: '2.0.0"; whoami', source: { type: "installer" } })).toThrow()
  expect(() => RemoteCli.archiveUrl("linux-x64;whoami", "2.0.0")).toThrow()
})

test("extracts the CoderRupee archive binary into the CoderRupee cache path", () => {
  const script = RemoteCli.installScript({
    version: "2.0.0-beta.1",
    directory: ".coderrupee/desktop-ssh/2.0.0-beta.1",
    source: { type: "download", url: RemoteCli.archiveUrl("linux-x64-baseline", "2.0.0-beta.1") },
  })

  expect(script).toContain(`destination="$HOME"/'.coderrupee/desktop-ssh/2.0.0-beta.1/coderrupee'`)
  expect(script).toContain('chmod 755 "$stage/package/bin/coderrupee"')
  expect(script).toContain('mv "$stage/package/bin/coderrupee" "$destination"')
  expect(script).not.toContain("package/bin/opencode")
  expect(script).not.toContain(".opencode/")
})

test("uses the hosted CoderRupee installer and beta metadata package", () => {
  const script = RemoteCli.installScript({ version: "2.0.0", source: { type: "installer" } })

  expect(script).toContain("https://coderrupee.opraiz.com/install")
  expect(script).toContain(`"$HOME/.coderrupee/bin/coderrupee" --version`)
  expect(RemoteCli.betaMetadataUrl).toBe("https://registry.npmjs.org/coderrupee-ai/beta")
})
