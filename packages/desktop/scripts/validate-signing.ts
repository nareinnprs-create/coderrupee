#!/usr/bin/env bun
// Dry-run validation of desktop code-signing inputs. Does not build or sign anything.
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

type Platform = "win" | "mac"

const args = process.argv.slice(2)
const platformArg = args.includes("--platform") ? args[args.indexOf("--platform") + 1] : undefined
if (platformArg !== undefined && platformArg !== "win" && platformArg !== "mac") {
  console.error("Usage: bun ./scripts/validate-signing.ts [--platform win|mac]")
  process.exit(2)
}
const platform: Platform = platformArg ?? (process.platform === "darwin" ? "mac" : "win")
const projectDir = path.resolve(import.meta.dir, "..")

const env = (...names: string[]) =>
  names.map((name) => process.env[name]?.trim()).find((value): value is string => Boolean(value))

const failures: string[] = []
const notes: string[] = []
const fail = (message: string) => failures.push(message)
const note = (message: string) => notes.push(message)

function powershell(script: string, extraEnv: Record<string, string> = {}) {
  const result = Bun.spawnSync(["pwsh", "-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], {
    env: { ...process.env, ...extraEnv },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  return {
    ok: result.exitCode === 0,
    stdout: result.stdout.toString().trim(),
    stderr: result.stderr.toString().trim(),
  }
}

function checkWindowsStoreCertificate(subject: string | undefined, sha1: string | undefined) {
  if (process.platform !== "win32") {
    fail("Windows store certificate validation requires Windows (cannot query Cert:\\CurrentUser\\My here).")
    return
  }
  const result = powershell(
    `
$subject = $env:VALIDATE_SIGNING_SUBJECT
$sha1 = $env:VALIDATE_SIGNING_SHA1
$certs = @()
foreach ($store in @('Cert:\\CurrentUser\\My', 'Cert:\\LocalMachine\\My')) {
  $certs += Get-ChildItem $store -CodeSigningCert -ErrorAction SilentlyContinue
}
$match = @($certs | Where-Object {
  (-not $subject -or $_.Subject -like "*$subject*") -and
  (-not $sha1 -or $_.Thumbprint -eq $sha1.ToUpper())
})
if ($match.Count -eq 0) {
  Write-Output "NO_MATCH"
  exit 2
}
$valid = @($match | Where-Object { $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date) })
if ($valid.Count -eq 0) {
  Write-Output "NO_VALID_PRIVATE_KEY_OR_EXPIRED"
  exit 3
}
$cert = $valid[0]
Write-Output ("{0}|{1}|{2}" -f $cert.Subject, $cert.Thumbprint, $cert.NotAfter.ToString("o"))
`,
    {
      VALIDATE_SIGNING_SUBJECT: subject ?? "",
      VALIDATE_SIGNING_SHA1: sha1 ?? "",
    },
  )
  if (!result.ok) {
    const reason =
      result.stdout === "NO_MATCH"
        ? "no code-signing certificate in CurrentUser\\My or LocalMachine\\My matches"
        : result.stdout === "NO_VALID_PRIVATE_KEY_OR_EXPIRED"
          ? "matching certificate lacks a private key or is expired"
          : result.stderr || result.stdout || "PowerShell certificate lookup failed"
    fail(`Windows certificate store check failed: ${reason}.`)
    return
  }
  note(`Windows certificate store: ${result.stdout}`)
}

function inspectPfx(file: string, password: string | undefined) {
  if (process.platform !== "win32") {
    note("Windows PFX: certificate contents not inspected on non-Windows host.")
    return
  }
  const result = powershell(
    `
$flags = [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet
$cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($env:VALIDATE_SIGNING_PFX, $env:VALIDATE_SIGNING_PASSWORD, $flags)
if (-not $cert.HasPrivateKey) { Write-Output "NO_PRIVATE_KEY"; exit 2 }
if ($cert.NotAfter -le (Get-Date)) { Write-Output "EXPIRED"; exit 3 }
Write-Output ("{0}|{1}|{2}" -f $cert.Subject, $cert.Thumbprint, $cert.NotAfter.ToString("o"))
`,
    {
      VALIDATE_SIGNING_PFX: file,
      VALIDATE_SIGNING_PASSWORD: password ?? "",
    },
  )
  if (!result.ok) {
    fail(`Windows PFX check failed: ${result.stdout || result.stderr || "could not open certificate"}.`)
    return
  }
  note(`Windows PFX: ${result.stdout}`)
}

function validateWindowsPfx(link: string, password: string | undefined) {
  if (/^https:\/\//.test(link)) {
    note("Windows PFX: WIN_CSC_LINK/CSC_LINK is a remote URL; contents are verified only when electron-builder downloads it.")
    return
  }
  const file = path.resolve(projectDir, link)
  if (existsSync(file)) {
    inspectPfx(file, password)
    return
  }
  const decoded = Buffer.from(link, "base64")
  if (decoded.length === 0 || decoded.toString("base64").replace(/=+$/, "") !== link.replace(/=+$/, "")) {
    fail(`Windows PFX not found: WIN_CSC_LINK/CSC_LINK is neither an existing file nor base64 (${link}).`)
    return
  }
  const dir = mkdtempSync(path.join(tmpdir(), "coderrupee-pfx-"))
  const tempFile = path.join(dir, "cert.pfx")
  try {
    writeFileSync(tempFile, decoded)
    inspectPfx(tempFile, password)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function validateWindows() {
  const azureEndpoint = env("AZURE_TRUSTED_SIGNING_ENDPOINT")
  const azureAccount = env("AZURE_TRUSTED_SIGNING_ACCOUNT_NAME")
  const azureProfile = env("AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE")
  if (azureEndpoint && azureAccount && azureProfile) {
    note(`Azure Trusted Signing: endpoint=${azureEndpoint} account=${azureAccount} profile=${azureProfile}`)
    if (!Bun.which("az")) note("Azure CLI (az) not on PATH; sign-windows.ps1 authenticates with Azure CLI credentials.")
  } else if (azureEndpoint || azureAccount || azureProfile) {
    fail(
      "Azure Trusted Signing is partially configured: set AZURE_TRUSTED_SIGNING_ENDPOINT, AZURE_TRUSTED_SIGNING_ACCOUNT_NAME, and AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE.",
    )
  }

  const subject = env("WINDOWS_CERTIFICATE_SUBJECT_NAME")
  const sha1 = env("WINDOWS_CERTIFICATE_SHA1")
  const link = env("WIN_CSC_LINK", "CSC_LINK")
  const password = env("WIN_CSC_KEY_PASSWORD", "CSC_KEY_PASSWORD")

  if (subject || sha1) {
    checkWindowsStoreCertificate(subject, sha1)
  } else if (link) {
    validateWindowsPfx(link, password)
  } else if (!(azureEndpoint && azureAccount && azureProfile)) {
    fail(
      "Windows signing is not configured: set WIN_CSC_LINK/CSC_LINK (+ WIN_CSC_KEY_PASSWORD/CSC_KEY_PASSWORD), WINDOWS_CERTIFICATE_SUBJECT_NAME, WINDOWS_CERTIFICATE_SHA1, or the AZURE_TRUSTED_SIGNING_* variables.",
    )
  }

  if (!Bun.which("signtool.exe") && !Bun.which("signtool")) {
    note("signtool.exe not on PATH; electron-builder supplies its own winCodeSign toolset.")
  }
}

function validateMac() {
  const link = env("CSC_LINK")
  const password = env("CSC_KEY_PASSWORD")
  const name = env("CSC_NAME", "MAC_CERTIFICATE_IDENTITY")
  const keychain = env("CSC_KEYCHAIN")
  if (link) {
    if (!password) note("CSC_KEY_PASSWORD is not set; electron-builder will try an empty PFX password.")
    if (/^https:\/\//.test(link) || existsSync(path.resolve(projectDir, link))) {
      note(
        `macOS signing identity: CSC_LINK (${/^https:\/\//.test(link) ? "remote URL" : path.resolve(projectDir, link)})`,
      )
    } else {
      note("macOS signing identity: CSC_LINK (base64 PFX; verified when electron-builder imports it).")
    }
  } else if (name) {
    note(`macOS signing identity: ${name}`)
  } else if (keychain) {
    note(`macOS signing identity: keychain ${keychain}`)
  } else if (process.platform === "darwin") {
    const result = Bun.spawnSync(["security", "find-identity", "-v", "-p", "codesigning"], { stdout: "pipe", stderr: "pipe" })
    const identities = result.stdout
      .toString()
      .split("\n")
      .filter((line) => line.includes("Developer ID Application:") || line.includes("Apple Development:"))
    if (result.exitCode !== 0 || identities.length === 0) {
      fail("No macOS signing identity found: set CSC_LINK + CSC_KEY_PASSWORD or CSC_NAME, or import a Developer ID Application certificate.")
    } else {
      note(`macOS signing identity: ${identities[0]?.trim()}`)
    }
  } else {
    fail("macOS signing identity is not configured: set CSC_LINK + CSC_KEY_PASSWORD, CSC_NAME, or CSC_KEYCHAIN.")
  }

  const apiKey = env("APPLE_API_KEY")
  const apiKeyId = env("APPLE_API_KEY_ID")
  const apiIssuer = env("APPLE_API_ISSUER")
  const appleId = env("APPLE_ID")
  const appleIdPassword = env("APPLE_APP_SPECIFIC_PASSWORD")
  const teamId = env("APPLE_TEAM_ID")
  const keychainProfile = env("APPLE_KEYCHAIN_PROFILE")
  const appleKeychain = env("APPLE_KEYCHAIN")

  if (apiKey || apiKeyId || apiIssuer) {
    if (!apiKey || !apiKeyId || !apiIssuer) {
      fail("macOS notarization API key is partially configured: set APPLE_API_KEY, APPLE_API_KEY_ID, and APPLE_API_ISSUER.")
    } else if (!/^https?:\/\//.test(apiKey) && !existsSync(apiKey)) {
      fail(`APPLE_API_KEY points to a missing file: ${apiKey}`)
    } else {
      note("macOS notarization: App Store Connect API key")
    }
  } else if (appleId || appleIdPassword || teamId) {
    if (!appleId || !appleIdPassword || !teamId) {
      fail("macOS notarization Apple ID is partially configured: set APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, and APPLE_TEAM_ID.")
    } else {
      note("macOS notarization: Apple ID")
    }
  } else if (keychainProfile) {
    note(`macOS notarization: keychain profile${appleKeychain ? ` (${appleKeychain})` : ""}`)
  } else {
    fail(
      "macOS notarization credentials missing: set APPLE_API_KEY + APPLE_API_KEY_ID + APPLE_API_ISSUER, or APPLE_ID + APPLE_APP_SPECIFIC_PASSWORD + APPLE_TEAM_ID, or APPLE_KEYCHAIN_PROFILE (+ APPLE_KEYCHAIN).",
    )
  }
}

if (process.env.CODERRUPEE_UNSIGNED === "1") {
  fail("CODERRUPEE_UNSIGNED=1 disables signing; unset it to validate signed builds.")
}

if (platform === "win") validateWindows()
else validateMac()

if (failures.length > 0) {
  console.error(`Signing validation failed for ${platform}:`)
  for (const failure of failures) console.error(`- ${failure}`)
  for (const item of notes) console.error(`note: ${item}`)
  process.exit(1)
}

console.log(`Signing validation passed for ${platform}:`)
for (const item of notes) console.log(`- ${item}`)
