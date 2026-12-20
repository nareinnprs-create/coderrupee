# Desktop code signing

Status: signing inputs are wired and locally validatable; no trusted signing certificate or Apple credentials exist in this environment. `CODERRUPEE_UNSIGNED=1` remains the explicit unsigned path (`bun run package:internal:*`), and `.github/workflows/release-unsigned-mac.yml` packages unsigned macOS builds.

## Windows (`packages/desktop/electron-builder.config.ts`)

`win.signtoolOptions` is selected from env when `CODERRUPEE_UNSIGNED` is not `1`:

- Azure Trusted Signing (CI default): `AZURE_TRUSTED_SIGNING_ENDPOINT`, `AZURE_TRUSTED_SIGNING_ACCOUNT_NAME`, `AZURE_TRUSTED_SIGNING_CERTIFICATE_PROFILE`, plus Azure CLI login (`AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` via `publish.yml`). Runs `script/sign-windows.ps1` as the custom `sign` hook with `signingHashAlgorithms: ["sha256"]`.
- PFX: `WIN_CSC_LINK` or `CSC_LINK` (path, base64, or https URL) and `WIN_CSC_KEY_PASSWORD` or `CSC_KEY_PASSWORD`, handled by electron-builder's built-in signtool path.
- Certificate store: `WINDOWS_CERTIFICATE_SUBJECT_NAME` and/or `WINDOWS_CERTIFICATE_SHA1` in `Cert:\CurrentUser\My` or `Cert:\LocalMachine\My`, handled by electron-builder's built-in signtool path.

With none of these set, Windows signing is skipped while rcedit still stamps icon/name/version metadata. `script/sign-windows.ps1` now fails loudly when Azure variables are missing instead of silently skipping.

## macOS

- Signing identity: `CSC_LINK` + `CSC_KEY_PASSWORD`, `CSC_NAME`, or a keychain identity (CI imports `APPLE_CERTIFICATE` + `APPLE_CERTIFICATE_PASSWORD` into `build.keychain` and sets `CSC_KEYCHAIN=build.keychain`).
- Notarization (`mac.notarize: true` when signed), one of:
  - `APPLE_API_KEY` (path to `.p8`) + `APPLE_API_KEY_ID` + `APPLE_API_ISSUER` (CI writes the `APPLE_API_KEY_PATH` secret to `$RUNNER_TEMP/apple-api-key.p8`, uses `APPLE_API_KEY` as the key id, and `APPLE_API_ISSUER` as issuer)
  - `APPLE_ID` + `APPLE_APP_SPECIFIC_PASSWORD` + `APPLE_TEAM_ID`
  - `APPLE_KEYCHAIN_PROFILE` (+ optional `APPLE_KEYCHAIN`)
- Unsigned builds set `identity: null`, `notarize: false`, and `dmg.sign: false`.

## Local validation

```sh
cd packages/desktop
bun run signing:check                 # current platform
bun run signing:check --platform win  # or mac
```

`scripts/validate-signing.ts` is a dry-run check: it exits non-zero with missing env names, verifies a Windows store certificate (matching subject/SHA1, private key, not expired) or PFX file/base64 contents, and checks macOS identity/notarization credential completeness. `scripts/validate-signing.test.ts` covers missing env failure, complete macOS env, and a temporary self-signed certificate in `Cert:\CurrentUser\My` that is removed after the test. Do not ship a self-signed signed installer as production.

## Remaining external requirements

- Windows: a real trusted code-signing certificate and private key (PFX + password, EV/store certificate installed on the build host, or an Azure Trusted Signing account + certificate profile + Azure service principal), supplied as GitHub repository secrets/env.
- macOS: an Apple Developer ID Application certificate + password (`APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`) and App Store Connect API key (`APPLE_API_KEY_PATH` contents, `APPLE_API_KEY` key id, `APPLE_API_ISSUER`) or Apple ID app-specific password trio.

No real signing can be verified locally until those credentials are supplied; with them, the existing `publish.yml` matrix performs signing and verifies `Get-AuthenticodeSignature` on Windows.
