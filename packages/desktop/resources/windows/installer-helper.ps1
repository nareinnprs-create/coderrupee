param(
  [Parameter(Mandatory = $true)][ValidateSet("manifest", "cleanup")][string]$Action,
  [string]$Root,
  [string]$AppId,
  [string]$Channel = "stable",
  [string]$BinDir,
  [string]$DevBinDir
)

$ErrorActionPreference = "SilentlyContinue"

if ($Action -eq "manifest") {
  if (-not $Root) { exit 1 }
  $manifest = [ordered]@{
    app      = "coderrupee"
    app_id   = $AppId
    artifact = "desktop"
    channel  = $Channel
    method   = "direct"
    root     = $Root
    scheme   = "coderrupee"
  }
  $json = $manifest | ConvertTo-Json -Compress
  [IO.File]::WriteAllText((Join-Path $Root "install.json"), $json, (New-Object Text.UTF8Encoding($false)))
  exit 0
}

# cleanup: remove CoderRupee CLI shim directories from the user PATH while leaving
# ~/.config/coderrupee and ~/.local/share/coderrupee user data untouched.
$targets = @($BinDir, $DevBinDir) |
  Where-Object { $_ } |
  ForEach-Object { $_.Trim().TrimEnd("\").ToLowerInvariant() }
if ($targets.Count -eq 0) { exit 0 }

$key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey("Environment", $true)
if ($null -eq $key) { exit 0 }
$raw = $key.GetValue("Path", $null, [Microsoft.Win32.RegistryValueOptions]::DoNotExpandEnvironmentNames)
if ($raw) {
  $parts = @($raw -split ";")
  $kept = @($parts | Where-Object {
      $_ -and ($targets -notcontains $_.Trim().TrimEnd("\").ToLowerInvariant())
    })
  if ($kept.Count -ne $parts.Count) {
    $key.SetValue("Path", ($kept -join ";"), [Microsoft.Win32.RegistryValueKind]::ExpandString)
  }
}
$key.Close()
exit 0
