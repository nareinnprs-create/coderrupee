; Stop running CoderRupee processes so files are not locked during install or
; uninstall. Failures are ignored on purpose: a missing process makes taskkill
; exit non-zero, and the install must not abort because of that.
!macro coderrupeeKillProcesses
  DetailPrint "Stopping running CoderRupee processes"
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /F /IM coderrupee.exe /T'
  Pop $0
  nsExec::ExecToLog '"$SYSDIR\taskkill.exe" /F /IM coderrupee-cli.exe /T'
  Pop $0
!macroend

!ifndef CODERRUPEE_INSTALL_CHANNEL
  !if "${APP_ID}" == "ai.coderrupee.desktop"
    !define CODERRUPEE_INSTALL_CHANNEL "stable"
  !else
    !if "${APP_ID}" == "ai.coderrupee.desktop.beta"
      !define CODERRUPEE_INSTALL_CHANNEL "beta"
    !else
      !define CODERRUPEE_INSTALL_CHANNEL "dev"
    !endif
  !endif
!endif

; Resolve the helper path while this include is parsed; inside an inserted macro
; ${__FILEDIR__} points at the generated installer script instead.
!define CODERRUPEE_INSTALLER_HELPER "${__FILEDIR__}\installer-helper.ps1"

; Runs a small PowerShell helper shipped with the installer resources. It writes
; install.json with the real install root and cleans the HKCU PATH shim entry.
!macro coderrupeeRunHelper ARGUMENTS
  File /oname=$TEMP\coderrupee-installer-helper.ps1 "${CODERRUPEE_INSTALLER_HELPER}"
  nsExec::ExecToLog 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "$TEMP\coderrupee-installer-helper.ps1" ${ARGUMENTS}'
  Pop $0
  Delete "$TEMP\coderrupee-installer-helper.ps1"
!macroend

!macro customInit
  !insertmacro coderrupeeKillProcesses
!macroend

; install.json lives beside the executable in the install root (upstream shape).
; electron-builder only writes InstallLocation to its own Software\<APP_GUID> key;
; mirror it into the ARP uninstall entry so Windows and inventory tools see the install root.
!macro customInstall
  WriteRegStr SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" InstallLocation "$INSTDIR"
  !insertmacro coderrupeeRunHelper '-Action manifest -Root "$INSTDIR" -AppId "${APP_ID}" -Channel "${CODERRUPEE_INSTALL_CHANNEL}"'
!macroend

!macro customUnInit
  !insertmacro coderrupeeKillProcesses
!macroend

; Runs for real uninstalls only (never for the silent uninstall-before-update).
; Removes the Electron profile/updater cache and the userData\bin PATH entry;
; ~/.config/coderrupee and ~/.local/share/coderrupee session/config data stay.
!macro customUnInstall
  !insertmacro coderrupeeKillProcesses
  ${ifNot} ${isUpdated}
    RMDir /r "$APPDATA\${APP_ID}"
    !if "${APP_ID}" == "ai.coderrupee.desktop"
      ; The broken 2.0.0 build wrote a dev profile; clear that leftover with prod.
      RMDir /r "$APPDATA\ai.coderrupee.desktop.dev"
    !endif
    RMDir /r "$LOCALAPPDATA\@coderrupeedesktop-updater"
    !insertmacro coderrupeeRunHelper '-Action cleanup -BinDir "$APPDATA\${APP_ID}\bin" -DevBinDir "$APPDATA\ai.coderrupee.desktop.dev\bin"'
  ${endIf}
!macroend
