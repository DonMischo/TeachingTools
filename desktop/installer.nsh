; Zusatzseite im Installer (electron-builder, nsis.include): Port, unter dem TT
; im Netz erreichbar ist, und der Beamer-Modus (nur dieser Rechner, ohne
; Anmeldung). Die Werte gehen über $INSTDIR\port.txt und beamer.txt an die App
; (desktop/main.js übernimmt sie in config.json) und in die Registry, damit eine
; Neuinstallation sie wieder vorschlägt.

!include nsDialogs.nsh
!include LogicLib.nsh
!include MUI2.nsh

; electron-builder übersetzt dieselbe Datei auch fürs Deinstallationsprogramm:
; dort gibt es die Seite nicht.
!ifndef BUILD_UNINSTALLER
Var TTPortField
Var TTPort
Var TTBeamerBox
Var TTBeamer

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
  ${NSD_CreateCheckbox} 0 84u 100% 12u "Nur dieser Rechner (Beamer/Smartboard): ohne Anmeldung"
  Pop $TTBeamerBox
  ${NSD_CreateLabel} 12u 98u 88% 30u "TT meldet dich automatisch an und ist im Netz nicht erreichbar. Schülerinnen und Schüler können dann nicht über Code oder QR beitreten."
  Pop $0
  ReadRegStr $TTBeamer HKCU "Software\TT - Teaching Tools" "Beamer"
  ${If} $TTBeamer == "1"
    ${NSD_Check} $TTBeamerBox
  ${EndIf}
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
  ${NSD_GetState} $TTBeamerBox $0
  ${If} $0 == ${BST_CHECKED}
    StrCpy $TTBeamer "1"
  ${Else}
    StrCpy $TTBeamer "0"
  ${EndIf}
FunctionEnd
!endif

!macro customInstall
!ifndef BUILD_UNINSTALLER
  ; Bei stillen Updates (ohne Seite) bleibt $TTPort leer: dann gelten Port und Beamer-Modus wie bisher.
  ${If} $TTPort != ""
    FileOpen $0 "$INSTDIR\port.txt" w
    FileWrite $0 "$TTPort"
    FileClose $0
    WriteRegStr HKCU "Software\TT - Teaching Tools" "Port" "$TTPort"
    FileOpen $0 "$INSTDIR\beamer.txt" w
    FileWrite $0 "$TTBeamer"
    FileClose $0
    WriteRegStr HKCU "Software\TT - Teaching Tools" "Beamer" "$TTBeamer"
  ${EndIf}
!endif
!macroend
