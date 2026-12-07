; Zusatzseite im Installer (electron-builder, nsis.include): Port, unter dem TT
; im Netz erreichbar ist. Der Wert geht über $INSTDIR\port.txt an die App
; (desktop/main.js übernimmt ihn in config.json) und in die Registry, damit eine
; Neuinstallation ihn wieder vorschlägt.

!include nsDialogs.nsh
!include LogicLib.nsh
!include MUI2.nsh

; electron-builder übersetzt dieselbe Datei auch fürs Deinstallationsprogramm:
; dort gibt es die Seite nicht.
!ifndef BUILD_UNINSTALLER
Var TTPortField
Var TTPort

!macro customPageAfterChangeDir
  Page custom TTPortPageCreate TTPortPageLeave
!macroend

Function TTPortPageCreate
  !insertmacro MUI_HEADER_TEXT "Port" "Unter welchem Port soll TT - Teaching Tools erreichbar sein?"
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 0 100% 48u "Schülerinnen und Schüler öffnen TT im selben Netz unter http://<IP dieses Rechners>:<Port>. Die genaue Adresse steht später im Fenstertitel.$\r$\n$\r$\nIst der Port beim Start belegt, nimmt TT automatisch den nächsten freien."
  Pop $0
  ReadRegStr $TTPort HKCU "Software\TT - Teaching Tools" "Port"
  ${If} $TTPort == ""
    StrCpy $TTPort "1339"
  ${EndIf}
  ${NSD_CreateNumber} 0 56u 60u 13u "$TTPort"
  Pop $TTPortField
  nsDialogs::Show
FunctionEnd

Function TTPortPageLeave
  ${NSD_GetText} $TTPortField $TTPort
  ${If} $TTPort == ""
  ${OrIf} $TTPort < 1
  ${OrIf} $TTPort > 65535
    MessageBox MB_ICONEXCLAMATION "Bitte einen Port zwischen 1 und 65535 eingeben."
    Abort
  ${EndIf}
FunctionEnd
!endif

!macro customInstall
!ifndef BUILD_UNINSTALLER
  ; Bei stillen Updates (ohne Seite) bleibt $TTPort leer: dann gilt der bisherige Port.
  ${If} $TTPort != ""
    FileOpen $0 "$INSTDIR\port.txt" w
    FileWrite $0 "$TTPort"
    FileClose $0
    WriteRegStr HKCU "Software\TT - Teaching Tools" "Port" "$TTPort"
  ${EndIf}
!endif
!macroend
