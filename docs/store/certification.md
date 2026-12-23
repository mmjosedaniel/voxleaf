# Certification instructions for the private Windows beta

**Draft.** Release owner, prepare the [synthetic bilingual EPUB](../portfolio/try-voxleaf.md#generate-only-the-sample-epub)
with `pnpm.cmd demo:sample`. Supply the resulting `voxleaf-sample.epub`
and its [license](../../LICENSE) through an approved reviewer channel.
Verify access before sending these notes. Keep the book outside the
app and Git. Include the approved support, policy and corresponding-source
locations, the submission identity and both expected versions. The local
example pairs product 0.1.0 with package 1.1.0.0 under
[ADR-0094](../architecture/decisions/ADR-0094-windows-version-and-test-package.md).
Use the final pair for certification. No reviewer needs
developer tools, a personal book, a separate Python installation or a
VoxLeaf account. Do not send the unsigned test MSIX.

## English

1. Use the submitted Windows x64 app as a standard user. Have WebView2
   Evergreen Runtime, audio output and the supplied sample on a local
   drive. For both voices allow four logical processors, 8,192 MiB RAM,
   2,460 MiB available RAM and 2,215 MiB free on the Local App Data
   drive after installation. The app includes both voices. It has no
   WebView2 installer. Test offline use after provisioning.
2. On first launch choose English. Before choosing a book, open **Privacy
   policy**, scroll with the keyboard and press Escape. Choose **Open a
   book** and select the supplied EPUB. Confirm **A Quiet Morning**.
3. Compare **Settings → About** with the supplied three-part product
   version. Check the separate four-part MSIX version in the package
   manifest. Expand **Privacy policy**. In **Narration** select
   **English · Joe**. Close Settings,
   go to **A Quiet Morning** in **Contents**, wait for **Ready** and press
   **Play**. Expect English audio and a moving passage highlight. Pause,
   resume and press **Stop**. If unavailable, inspect the voice message
   in Settings and retry after addressing the indicated requirement.
4. Open **Contents → Una mañana tranquila**. Choose Spanish in the
   player and press **Play**. Expect Spanish speech from Davefx. Press
   **Stop**. Change the interface language in Settings and confirm that
   the book and selected voice remain unchanged.
5. Select **Library**. Reopen the sample, locating the same file if asked.
   Confirm the saved chapter. Removing the entry should leave the EPUB
   and saved position available for manual reopening. Report unexpected
   speech privately with an invented example, version and voice. Do not
   attach a real book, a recording, a path or a raw log.

**Restricted capability.** This is a Win32 desktop reader hosted in WebView2.
It needs `runFullTrust` to run the desktop executable, open a user-selected
local EPUB through Windows, protect its reference for that user and manage
a private bundled Python process for CPU speech synthesis. The process
receives selected passages over local pipes and returns audio to memory.
It runs as the signed-in user, without an administrator prompt, a system
service or a cloud speech endpoint. Stop cancels playback. A process may
stay ready for another passage. Close the app to end the session.

## Español

1. Usa la aplicación enviada para Windows x64 con una cuenta de usuario
   estándar. Prepara WebView2 Evergreen Runtime, una salida de audio y el
   EPUB de muestra en una unidad local. Para probar las dos voces se
   necesitan cuatro procesadores lógicos, 8.192 MiB de RAM con 2.460 MiB
   disponibles y 2.215 MiB libres en la unidad de datos locales de
   aplicaciones tras la instalación. La aplicación incluye ambas voces.
   WebView2 se instala por separado. Comprueba el uso sin conexión cuando
   esté todo preparado.
2. Elige español en la bienvenida. Abre **Política de privacidad**, recorre
   el texto con el teclado y pulsa Escape. Elige **Abrir un libro** y
   selecciona el EPUB suministrado. Confirma el título **A Quiet Morning**.
3. En **Ajustes → Acerca de**, comprueba la versión del producto de tres
   números indicada para la prueba. Consulta la versión de cuatro números
   del MSIX en el manifiesto del paquete. Despliega **Política de
   privacidad**. En **Narración**, elige **Inglés · Joe**.
   Cierra los ajustes, elige **A Quiet Morning** en **Índice** y espera a
   que aparezca **Todo listo**. Pulsa **Reproducir**. Debes oír la lectura
   en inglés y ver cómo avanza el resaltado. Pausa, reanuda y pulsa
   **Detener**. Si la voz no está disponible, revisa el aviso en Ajustes
   y vuelve a intentarlo tras resolver el requisito indicado.
4. Abre **Índice → Una mañana tranquila**. Selecciona español en el
   reproductor y pulsa **Reproducir**. Comprueba que oyes a Davefx en
   español. Pulsa **Detener**. Cambia el idioma de la interfaz en Ajustes
   y comprueba que se mantienen el libro y la voz elegida.
5. Elige **Biblioteca** y vuelve a abrir la muestra. Si se solicita, localiza
   el mismo archivo. Comprueba el capítulo guardado. Al quitar la entrada,
   el EPUB y la posición guardada deben seguir disponibles al abrirlo
   manualmente. Si la narración es inapropiada, informa en privado con un
   ejemplo inventado, la versión y la voz. No adjuntes libros personales,
   grabaciones, rutas ni registros sin revisar.

**Capacidad restringida.** Este lector de escritorio Win32 usa WebView2.
Necesita `runFullTrust` para ejecutar la aplicación, abrir el EPUB local que
elijas con el selector de Windows, proteger la referencia para ese usuario
y gestionar un proceso de Python incluido que sintetiza voz con la CPU.
Ese proceso recibe pasajes por canales locales y devuelve el audio a la
memoria. Funciona con los permisos del usuario actual, sin pedir elevación,
instalar un servicio del sistema ni usar síntesis en la nube. Detener
cancela la reproducción. El proceso puede seguir preparado para otro
pasaje. Cierra la aplicación para terminar la sesión.
