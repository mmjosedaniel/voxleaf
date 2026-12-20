!include "FileFunc.nsh"
!include "LogicLib.nsh"

; The generated Tauri confirmation checkbox is deliberately repurposed to the
; bounded preferences, recovery and library data. Never allow its broad template cleanup.
Var RemovePreferencesAndRecovery

; $R0 is a literal directory. A missing path and every reparse point fail
; closed. Callers validate each literal ancestor before recursive removal.
Function un.IsSafeOwnedDirectory
  System::Call 'kernel32::GetFileAttributesW(w R0) i .R1'
  StrCmp $R1 -1 unsafe_owned_directory
  IntOp $R2 $R1 & 0x10
  StrCmp $R2 0 unsafe_owned_directory
  IntOp $R2 $R1 & 0x400
  StrCmp $R2 0 safe_owned_directory
  unsafe_owned_directory:
    StrCpy $R0 "0"
    Return
  safe_owned_directory:
    StrCpy $R0 "1"
FunctionEnd

; Recursively reject every nested file or directory reparse point before the
; exact owned root is passed to RMDir /r. The same-user race after this scan is
; outside the accepted MVP threat model; every observed unsafe tree is retained.
Function un.IsSafeOwnedTree
  Push $R3
  Push $R4
  Push $R5
  StrCpy $R3 $R0
  Call un.IsSafeOwnedDirectory
  StrCmp $R0 "1" 0 safe_tree_root_failed
  ClearErrors
  FindFirst $R4 $R5 "$R3\*.*"
  IfErrors safe_tree_root_failed
  safe_tree_loop:
    StrCmp $R5 "." safe_tree_next
    StrCmp $R5 ".." safe_tree_next
    StrCpy $R0 "$R3\$R5"
    System::Call 'kernel32::GetFileAttributesW(w R0) i .R1'
    StrCmp $R1 -1 safe_tree_close_failed
    IntOp $R2 $R1 & 0x400
    StrCmp $R2 0 0 safe_tree_close_failed
    IntOp $R2 $R1 & 0x10
    StrCmp $R2 0 safe_tree_next
    Call un.IsSafeOwnedTree
    StrCmp $R0 "1" 0 safe_tree_close_failed
  safe_tree_next:
    ClearErrors
    FindNext $R4 $R5
    IfErrors safe_tree_close_passed
    Goto safe_tree_loop
  safe_tree_close_failed:
    FindClose $R4
  safe_tree_root_failed:
    StrCpy $R0 "0"
    Goto safe_tree_done
  safe_tree_close_passed:
    FindClose $R4
    StrCpy $R0 "1"
  safe_tree_done:
    Pop $R5
    Pop $R4
    Pop $R3
FunctionEnd

!macro NSIS_HOOK_PREUNINSTALL
  StrCpy $RemovePreferencesAndRecovery "0"
  ${GetParameters} $R0
  StrCpy $R1 ""
  ${GetOptions} $R0 "/REMOVE_PREFERENCES_AND_RECOVERY=" $R1
  StrCmp $R1 "1" 0 +2
    StrCpy $RemovePreferencesAndRecovery "1"

  ; Repair/replacement uninstall never removes retained data, even if an
  ; unrelated caller appends a removal option to the update command.
  StrCpy $R1 ""
  ${GetOptions} $R0 "/UPDATE" $R1
  IfErrors uninstall_data_mode_selected
    StrCpy $RemovePreferencesAndRecovery "0"
    Goto suppress_tauri_broad_cleanup
  uninstall_data_mode_selected:

  ; Only the explicit option applies when no confirmation page was shown.
  IfSilent suppress_tauri_broad_cleanup
  StrCmp $PassiveMode "1" suppress_tauri_broad_cleanup

  ; On the confirmation page the reader's final choice always takes
  ; precedence, including when they leave the checkbox unchecked.
  StrCpy $RemovePreferencesAndRecovery $DeleteAppDataCheckboxState

  suppress_tauri_broad_cleanup:
  StrCpy $DeleteAppDataCheckboxState "0"
!macroend

; Only missing-file/path errors establish absence. Existing files, unsafe roots
; and failed inspection all signal incomplete cleanup.
!macro CheckPreferencesAbsent RELATIVE LABEL
  System::Call 'kernel32::GetFileAttributesW(w "$LOCALAPPDATA\com.voxleaf.desktop\${RELATIVE}") i .R1 ?e'
  Pop $R2
  StrCmp $R1 -1 ${LABEL}_missing ${LABEL}_retained
  ${LABEL}_missing:
    StrCmp $R2 2 ${LABEL}_checked
    StrCmp $R2 3 ${LABEL}_checked
  ${LABEL}_retained:
    StrCpy $R3 "1"
  ${LABEL}_checked:
!macroend

!macro CheckPreferencesAncestor PATH LABEL MISSING
  System::Call 'kernel32::GetFileAttributesW(w "${PATH}") i .R1 ?e'
  Pop $R2
  StrCmp $R1 -1 ${LABEL}_missing
  IntOp $R2 $R1 & 0x400
  StrCmp $R2 0 0 preferences_cleanup_failed
  IntOp $R2 $R1 & 0x10
  StrCmp $R2 0 preferences_cleanup_failed ${LABEL}_checked
  ${LABEL}_missing:
    StrCmp $R2 2 ${MISSING}
    StrCmp $R2 3 ${MISSING} preferences_cleanup_failed
  ${LABEL}_checked:
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  StrCmp $RemovePreferencesAndRecovery "1" 0 preferences_cleanup_checked
  !insertmacro CheckPreferencesAncestor "$LOCALAPPDATA\com.voxleaf.desktop" preferences_product preferences_cleanup_checked
  !insertmacro CheckPreferencesAncestor "$LOCALAPPDATA\com.voxleaf.desktop\EBWebView" preferences_webview preferences_cleanup_checked
  !insertmacro CheckPreferencesAncestor "$LOCALAPPDATA\com.voxleaf.desktop\EBWebView\Default" preferences_default preferences_cleanup_checked

  ; Verify both targets independently. A missing or locked Local Storage
  ; directory must not skip cleanup of the packaged origin's library.
  StrCpy $R3 "0"
  StrCpy $R0 "$LOCALAPPDATA\com.voxleaf.desktop\EBWebView\Default\Local Storage"
  Call un.IsSafeOwnedTree
  StrCmp $R0 "1" 0 preferences_verify_storage
  RMDir /r "$LOCALAPPDATA\com.voxleaf.desktop\EBWebView\Default\Local Storage"
  preferences_verify_storage:
  !insertmacro CheckPreferencesAbsent "EBWebView\Default\Local Storage" preferences_storage

  ; The packaged origin is http://tauri.localhost. Never remove IndexedDB
  ; itself, other origins, or a different WebView2 profile.
  !insertmacro CheckPreferencesAncestor "$LOCALAPPDATA\com.voxleaf.desktop\EBWebView\Default\IndexedDB" library_parent preferences_verify
  StrCpy $R0 "$LOCALAPPDATA\com.voxleaf.desktop\EBWebView\Default\IndexedDB\http_tauri.localhost_0.indexeddb.leveldb"
  Call un.IsSafeOwnedTree
  StrCmp $R0 "1" 0 preferences_verify_library
  RMDir /r "$LOCALAPPDATA\com.voxleaf.desktop\EBWebView\Default\IndexedDB\http_tauri.localhost_0.indexeddb.leveldb"
  preferences_verify_library:
  !insertmacro CheckPreferencesAbsent "EBWebView\Default\IndexedDB\http_tauri.localhost_0.indexeddb.leveldb" preferences_library

  preferences_verify:
  StrCmp $R3 "0" preferences_cleanup_checked
  preferences_cleanup_failed:
    SetErrorLevel 1
    DetailPrint "$(voxleafCleanupIncomplete)"
    IfSilent preferences_cleanup_checked
    StrCmp $PassiveMode "1" preferences_cleanup_checked
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(voxleafCleanupIncomplete)"
  preferences_cleanup_checked:
!macroend
