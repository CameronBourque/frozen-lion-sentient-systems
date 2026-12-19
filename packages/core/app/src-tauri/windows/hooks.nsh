; Console shortcut: docs/design/core/bridge-window/build.md

!macro NSIS_HOOK_POSTINSTALL
	CreateShortcut "$SMPROGRAMS\${PRODUCTNAME} console.lnk" "$SYSDIR\cmd.exe" '/c title ${PRODUCTNAME} console & "$INSTDIR\sentient-systems-bridge.exe" --config "$APPDATA\${BUNDLEID}\sentient-systems.yaml" || pause' "$INSTDIR\${MAINBINARYNAME}.exe" 0
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
	${If} $UpdateMode <> 1
		Delete "$SMPROGRAMS\${PRODUCTNAME} console.lnk"
	${EndIf}
!macroend
