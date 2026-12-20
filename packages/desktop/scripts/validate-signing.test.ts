import { expect, test } from "bun:test"
import path from "node:path"

const script = path.join(import.meta.dir, "validate-signing.ts")
const signingEnvNames = [
  "CODERRUPEE_UNSIGNED",
  "WIN_CSC_LINK",
  "CSC_LINK",
  "WIN_CSC_KEY_PASSWORD",
  "CSC_KEY_PASSWORD",
  "WINDOWS_CERTIFICATE_SUBJECT_NAME",
  "WINDOWS_CERTIFICATE_SHA1",
  "AZURE_TRUSTED_SIGNING_ENDPOINT",
  "AZURE_TRUSTED_SIGNING_ACCOUNT_NAME",
  "AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE",
  "CSC_NAME",
  "MAC_CERTIFICATE_IDENTITY",
  "CSC_KEYCHAIN",
  "APPLE_API_KEY",
  "APPLE_API_KEY_ID",
  "APPLE_API_ISSUER",
  "APPLE_ID",
  "APPLE_APP_SPECIFIC_PASSWORD",
  "APPLE_TEAM_ID",
  "APPLE_KEYCHAIN_PROFILE",
  "APPLE_KEYCHAIN",
]

function cleanEnv(extra: Record<string, string> = {}) {
  const env: Record<string, string> = {}
  for (const [name, value] of Object.entries(process.env)) {
    if (value !== undefined && !signingEnvNames.includes(name)) env[name] = value
  }
  return { ...env, ...extra }
}

function run(platform: "win" | "mac", env: Record<string, string>) {
  return Bun.spawnSync(["bun", script, "--platform", platform], {
    env,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
}

test("fails clearly when Windows signing env is missing", () => {
  const result = run("win", cleanEnv())
  expect(result.exitCode).not.toBe(0)
  expect(result.stderr.toString()).toContain("Windows signing is not configured")
})

test("fails clearly when macOS signing env is missing", () => {
  const result = run("mac", cleanEnv())
  expect(result.exitCode).not.toBe(0)
  expect(result.stderr.toString()).toContain("macOS signing identity is not configured")
  expect(result.stderr.toString()).toContain("macOS notarization credentials missing")
})

test("accepts complete macOS signing and notarization env", () => {
  const result = run(
    "mac",
    cleanEnv({
      CSC_NAME: "Developer ID Application: Example Corp (TEAMID)",
      APPLE_ID: "release@example.com",
      APPLE_APP_SPECIFIC_PASSWORD: "app-password",
      APPLE_TEAM_ID: "TEAMID",
    }),
  )
  expect(result.exitCode).toBe(0)
  expect(result.stdout.toString()).toContain("Signing validation passed for mac")
})

test.skipIf(process.platform !== "win32")(
  "passes Windows validation with a temporary self-signed code-signing certificate",
  () => {
    const created = Bun.spawnSync(
      [
        "pwsh",
        "-NoLogo",
        "-NoProfile",
        "-Command",
        '$ErrorActionPreference = "Stop"; $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=CoderRupee Test Signing" -CertStoreLocation Cert:\\CurrentUser\\My -KeyExportPolicy Exportable -KeyUsage DigitalSignature; Write-Output $cert.Thumbprint',
      ],
      { stdin: "ignore", stdout: "pipe", stderr: "pipe" },
    )
    expect(created.exitCode).toBe(0)
    const thumbprint = created.stdout.toString().trim()
    try {
      const result = run(
        "win",
        cleanEnv({
          WINDOWS_CERTIFICATE_SHA1: thumbprint,
          WINDOWS_CERTIFICATE_SUBJECT_NAME: "CoderRupee Test Signing",
        }),
      )
      expect(result.exitCode).toBe(0)
      expect(result.stdout.toString()).toContain("Signing validation passed for win")
      expect(result.stdout.toString()).toContain(thumbprint)
    } finally {
      Bun.spawnSync(
        [
          "pwsh",
          "-NoLogo",
          "-NoProfile",
          "-Command",
          `Remove-Item "Cert:\\CurrentUser\\My\\${thumbprint}" -Force -ErrorAction SilentlyContinue`,
        ],
        { stdin: "ignore", stdout: "pipe", stderr: "pipe" },
      )
    }
  },
  120_000,
)
