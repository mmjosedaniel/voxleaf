# Microsoft Store copy and artwork

Draft for [VoxLeaf Alpha on Windows x64](README.md). Use English (United States)
and Spanish (Spain) for the candidate's two resource languages. The working
name **VoxLeaf** needs reservation evidence. Keep the labels and review notes
out of the public fields. Use plain text and separate feature and keyword
entries. [Microsoft's field guidance](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/add-and-edit-store-listing-info)
calls for an empty **What's new** field on first submission. Keep the release
notes below for private testers or a matching update.

## English (en-US)

### Short description

Open an EPUB, pick a voice and follow the highlighted passage. VoxLeaf reads aloud in English or Spanish on your Windows PC, even when you’re offline.

### Description

Requires Windows x64 and Microsoft Edge WebView2 Runtime. The runtime is installed separately.

Read a chapter at your own pace. When you want to listen, press Play or choose the leaf beside a passage. You can look back through the book while the voice keeps reading, then jump back to the words you’re hearing.

Choose a comfortable font, adjust the spacing and switch between light and dark themes. Use the table of contents to move between chapters. Your local library helps you reopen a book and return to your saved place.

The menus are available in English and Spanish. Books stay in their original language. You choose the voice for each passage, even in a bilingual book. VoxLeaf uses a built-in generative AI model to turn the selected text into synthetic speech on your PC. It does not translate the book or save audio recordings.

This Alpha reads local, reflowable EPUB 2 and EPUB 3 files up to 100 MiB without DRM. Fixed layouts and books that rely on scripts or online resources are unsupported. Some books with unusual navigation or complex content may not open.

Once the app and runtime are installed, you can read and listen offline with both included voices on a compatible PC. No VoxLeaf account is needed. Anyone sharing your Windows profile may see the library and open linked books.

### Features

- Navigate by chapter or return to a saved passage
- Choose English (US) with Joe or Spanish (Spain) with Davefx
- Follow the highlight, pause, change speed or return to narration
- Adjust the font, text size, line spacing, column width and theme
- Read the privacy policy before opening a book or from Settings

### Keywords

EPUB reader · read aloud · text to speech · offline reading · bilingual books · local library · adjustable font

### Requirements

- Windows desktop x64, Windows 10 build 19041 or later. Microsoft Edge WebView2 Evergreen Runtime must be present before offline use.
- English speech needs 4 logical processors, 8,192 MiB of RAM with 2,460 MiB available and 2,215 MiB free on the Local App Data drive after installation.
- Spanish speech needs 1 logical processor, 6,537 MiB of RAM with 2,441 MiB available and 2,214 MiB free on the Local App Data drive after installation.
- Listening requires audio output. You can read without enabling speech.

### Accessibility

Use the keyboard to navigate the reader and settings. Enlarge text, adjust line spacing or try Atkinson Hyperlegible Next. The active passage is highlighted during narration.

### Release notes

This Alpha adds an offline privacy policy in English and Spanish. Read it from the welcome screen, Library or Settings. Removing a book from Library keeps your EPUB and saved place.

### Support for private testing

For help or to report inappropriate speech, contact the person who provided the build privately. Include the version in Settings → About, the voice and an invented example. Keep books, paths, recordings and raw logs private.

## Español (es-ES)

### Descripción breve

Abre un EPUB, elige una voz y sigue el pasaje resaltado. VoxLeaf lee en voz alta en español o en inglés en tu PC con Windows, incluso sin conexión.

### Descripción

Requiere Windows x64 y Microsoft Edge WebView2 Runtime. El entorno de ejecución se instala por separado.

Lee un capítulo a tu ritmo. Cuando quieras escucharlo, pulsa Reproducir o elige la hoja junto a un pasaje. Puedes volver a una página anterior mientras la voz sigue leyendo y regresar al texto que estás escuchando.

Elige una fuente cómoda, ajusta el interlineado y cambia entre el tema claro y el oscuro. Usa el índice para ir de un capítulo a otro. La biblioteca local te ayuda a volver a abrir un libro y recuperar tu posición.

Los menús están disponibles en español e inglés. Cada libro conserva su idioma original. Tú eliges la voz para cada pasaje, incluso en libros bilingües. VoxLeaf usa un modelo de IA generativa integrado para convertir el texto elegido en voz sintética en tu PC. No traduce el libro ni guarda grabaciones de audio.

Esta versión Alfa admite archivos EPUB 2 y EPUB 3 locales de hasta 100 MiB, con texto reajustable y sin DRM. No admite diseños fijos ni libros que dependan de scripts o recursos en línea. Es posible que algunos libros con navegación poco común o contenido complejo no se abran.

Una vez instalados la aplicación y el entorno de ejecución, puedes leer y escuchar sin conexión con las dos voces incluidas en un PC compatible. No necesitas una cuenta de VoxLeaf. Quien comparta tu perfil de Windows podría ver la biblioteca y abrir libros vinculados.

### Funciones

- Navega por capítulos o recupera tu posición de lectura
- Elige español de España con Davefx o inglés de Estados Unidos con Joe
- Sigue el resaltado, pausa la lectura, cambia la velocidad o vuelve a la narración
- Ajusta la fuente, el tamaño del texto, el interlineado, el ancho de columna y el tema
- Consulta la política de privacidad antes de abrir un libro o desde Ajustes

### Palabras clave

lector EPUB · lectura en voz alta · texto a voz · lectura sin conexión · libros bilingües · biblioteca local · fuente ajustable

### Requisitos

- Windows de escritorio x64, Windows 10 compilación 19041 o posterior. Instala Microsoft Edge WebView2 Evergreen Runtime antes de usar la aplicación sin conexión.
- Para la voz en inglés se necesitan 4 procesadores lógicos, 8.192 MiB de RAM con 2.460 MiB disponibles y 2.215 MiB libres tras la instalación en la unidad de datos locales de aplicaciones.
- Para la voz en español se necesita 1 procesador lógico, 6.537 MiB de RAM con 2.441 MiB disponibles y 2.214 MiB libres tras la instalación en la unidad de datos locales de aplicaciones.
- Para escuchar necesitas una salida de audio. Puedes leer sin activar la narración.

### Accesibilidad

Usa el teclado para recorrer el lector y los ajustes. Amplía el texto, ajusta el interlineado o prueba la fuente Atkinson Hyperlegible Next. Durante la narración se resalta el pasaje activo.

### Notas de la versión

Esta versión Alfa incorpora una política de privacidad en español e inglés que puedes leer sin conexión desde la bienvenida, Biblioteca o Ajustes. Al quitar un libro de la biblioteca se conservan el EPUB y la posición guardada.

### Ayuda durante la prueba privada

Si necesitas ayuda o quieres informar de una narración inapropiada, contacta en privado con quien te entregó la aplicación. Indica la versión que aparece en Ajustes → Acerca de, la voz y un ejemplo inventado. Mantén en privado los libros, las rutas, las grabaciones y los registros sin revisar.

## Desktop images and localized captions

| Order | en-US | es-ES |
| --- | --- | --- |
| 1 | [Library](assets/en-library.png) · Find a book in your local library and locate the original EPUB when needed. | [Biblioteca](assets/es-library.png) · Busca un libro en tu biblioteca local y localiza el EPUB original cuando sea necesario. |
| 2 | [Reading](assets/en-reading.png) · Read the English chapter of A Quiet Morning. | [Lectura](assets/es-reading.png) · Lee el capítulo en español de Una mañana tranquila. |
| 3 | [Narration](assets/en-narration.png) · Follow the highlighted passage while Joe reads in English. | [Narración](assets/es-narration.png) · Sigue el pasaje resaltado mientras Davefx lee en español. |
| 4 | [Settings](assets/en-settings.png) · Change the reading layout, select a voice or open the privacy policy. | [Ajustes](assets/es-settings.png) · Ajusta la presentación del texto, elige una voz o consulta la política de privacidad. |

Use the [300 × 300 tile](assets/app-tile-300.png) and optional
[1920 × 1080 hero](assets/hero.png) for either locale. The hero is a
[text-free vector composition](assets/hero.svg). The tile is a transparent
render of the [project icon](../../apps/desktop/src-tauri/icons/icon.svg).
The [packager](../../scripts/windows_msix.py) supplies the manifest's 44,
50 and 150 pixel square logos. Keep them with the package.

[Microsoft's image specifications](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/screenshots-and-images)
allow up to ten desktop PNGs, at least 1366 × 768 and up to 3840 × 2160,
at most 50 MB each. One screenshot is required. Supply four per locale
with captions up to 200 characters. The app needs no game box or poster art.
Use the 300 pixel app tile separately from the screenshots.

The eight 1440 × 900 captures are provisional, unretouched WebView2 views
from the [extracted test build](../plans/EXP-0037-store-privacy-and-listing.md#execution-record).
They show the [original demo](../portfolio/try-voxleaf.md#generate-only-the-sample-epub)
in a fresh profile. File input automation explains **Locate EPUB**. A normal
Windows picker can save a protected reference instead. Confirm the final
identity, UI, picker state, media rights and readability before upload.
Refresh affected views on the approved build.

## Before entering the fields

Keep [keywords](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/add-additional-information)
separate at each middle dot. Paste features individually. The Windows floor
is from the test manifest. Confirm the supported range and [voice
requirements](../user/windows-release.md#piper-requirements) on the final
candidate. The AI wording uses the conservative [declaration proposal](README.md#product-declarations).
The two private support notes are interim instructions. Leave the public
support and privacy URL fields unset until [approval and signed-out checks](README.md#policy-and-contact)
are complete. Do not paste repository links into those fields.
