# SuelosAR Atlas — Fase 5C: auditoría de incorporación al repositorio original

**Estado: auditoría completa e incorporación parcial autorizada y realizada.** Se incorporaron al repositorio original la corrección de aplicación del visor PDF y siete pruebas de corrección de expectativas (ver §8). No se incorporaron `maplibre_measurement_sync`, `maplibre_lifecycle_camera_profile`, el engine, la prueba de evidencia ni los archivos de Fase 4. No hubo commits ni cambios de rama.

**Caso PDF → mapa: abierto.** No se determinó la causa. No se propone ninguna corrección especulativa.

## 1. Comparación de los dos repositorios

- **Original:** `<carpeta-de-suelosar>`, rama `beta`, HEAD `7388ea4`, 21 cambios preexistentes (`git status --porcelain`). Se confirmó que siguen ahí al cierre de esta fase.
- **Copia:** `scratchpad\suelosar_limpia`, creada con robocopy excluyendo build, cachés, claves y secretos, y con `flutter pub get` después.

Los 21 cambios preexistentes están **idénticos** en ambas copias. No aparecen en la comparación, así que los cambios de 5/5B son solo las diferencias siguientes:

| Ruta | Tipo | Ámbito |
|---|---|---|
| `lib/screens/pdf_viewer_screen.dart` | Modificado (+5 líneas) | Aplicación |
| `lib/gis/engine/maplibre_engine.dart` | Modificado (solo diagnóstico) | Diagnóstico |
| `integration_test/gis_layer_isolation_profile_test.dart` | Modificado | Pruebas |
| `integration_test/gis_tool_modes_profile_test.dart` | Modificado | Pruebas |
| `integration_test/map_navigation_smoke_test.dart` | Modificado | Pruebas |
| `integration_test/maplibre_android_selection_smoke_test.dart` | Modificado | Pruebas |
| `integration_test/maplibre_gg12_selection_smoke_test.dart` | Modificado | Pruebas |
| `integration_test/maplibre_lifecycle_camera_profile_test.dart` | Modificado | Pruebas |
| `integration_test/maplibre_locality_zoom_recovery_test.dart` | Modificado | Pruebas |
| `integration_test/maplibre_measurement_sync_smoke_test.dart` | Modificado | Pruebas |
| `integration_test/pmtiles_delivery_debug_mode_test.dart` | Modificado | Pruebas |
| `integration_test/santa_fe_page493_evidence_test.dart` | Nuevo | Pruebas (evidencia) |
| `test/services/pmtiles_integrity_test.dart` | Nuevo (Fase 4) | Pruebas |
| `test/gis/soil_engine_parity_contract_test.dart` | Nuevo (Fase 4) | Pruebas |
| `test/accessibility/pdf_viewer_controls_a11y_test.dart` | Nuevo (Fase 4) | Pruebas |
| `tool/native_tests/rollback_harness.cpp` | Nuevo (Fase 4) | Herramienta nativa |
| `android/key.properties` | Diferente (en la copia es un marcador de posición de 289 bytes; el original tiene un archivo real de 93 bytes) | **Configuración sensible** |

No hay diferencias en `windows/`. En `android/` solo difiere `key.properties`, que no se leyó. `.vscode/launch.json` es idéntico en ambas.

**Cruce con los 21 cambios preexistentes:** `lib/screens/pdf_viewer_screen.dart` ya está modificado en el original. Ese cambio tuyo agrega un diálogo `chooseSeriesPdf` (41 líneas). El archivo de la copia no contiene ese cambio, así que **no puede copiarse completo**: el parche de 5 líneas debe aplicarse a mano sobre tu versión. El resto de archivos tocados no aparece entre los 21.

## 2. Clasificación

- **Grupo A (correcciones de pruebas):** expectativas, selectores, títulos, diferencias por plataforma, tipos y capturas.
- **Grupo B (correcciones reales de SuelosAR):** cambios en `lib/`, `android/` o `windows/`.
- **Grupo C (infraestructura y temporales):** diagnósticos, marcadores de posición, rutas de este equipo, configuración.
- **Grupo D (no concluyentes o fuera de alcance):** cambios sin demostración suficiente o que no pertenecen a 5/5B.

| Archivo | Cambio | Clasificación | Evidencia | Recomendación |
|---|---|---|---|---|
| `lib/screens/pdf_viewer_screen.dart` | `_handleViewerReady` registra la página inicial que pdfrx asigna sin notificar | **B** | Santa Fe Windows 5/5 (`fase5b_santa_fe_win_r1.log`); Android 5/5 (`fase5b_android_santa_fe_r1.log`); a11y del visor PASS en host; evidencia de página 493 (`evidencia_pagina_493.png`) | **Incorporar a mano** (ver §5), sin sobrescribir el cambio preexistente |
| `lib/gis/engine/maplibre_engine.dart` | Marcador `_debugNativeSyncStage` y getters de depuración | **C** | Sin cambio de comportamiento | **No incorporar** |
| `integration_test/gis_tool_modes_profile_test.dart` | «Mi ubicación» por `byTooltip`; skip en Android | **A** | Windows PASS (`fase5b_win_gis_tool_modes_r1.log`); Android falla por FlutterMap/panel de escritorio (`fase5b_android_gis_tool_modes_profile_test_r1.log`) | **Incorporar** |
| `integration_test/maplibre_measurement_sync_smoke_test.dart` | Resaltado de provincia solo en Android, con NOT_APPLICABLE explícito fuera de Android | **A** | Windows PASS (`fase5b_win_measurement_r1.log`); Android PASS (`fase5b_android_maplibre_measurement_sync_smoke_test_r1.log`) | **Revisar**: confirmar que el resaltado solo Android es intencional del motor |
| `integration_test/maplibre_locality_zoom_recovery_test.dart` | Se quita `dispose` doble; en escritorio los checkpoints no capturan imagen | **A** | Android PASS (`fase5b_android_locality_r2.log`); Windows PASS (`fase5b_windows_maplibre_locality_zoom_recovery_test_r3.log`) | **Incorporar** |
| `integration_test/maplibre_gg12_selection_smoke_test.dart` | (a) `_interiorPoint` elige el punto más alejado del borde; (b) filtro esperado `OBJECTID` '939' en vez de `$id` 406; (c) `isA<String>` | **A** | Windows PASS (`fase5b_windows_gg12_r6.log`). El origen del fallo fue (a): el punto estaba cerca del borde y el tap caía en «Che» | **Incorporar (a) y (b)**. Ver (d) |
| Mismo archivo | (d) helper `_waitForNativeCamera` y espera de 300 ms | **D** | No demostrado: el PASS llegó con (a) sin esta espera; el log de la ejecución con la espera sigue fallando por el borde | **Descartar** antes de incorporar, o demostrar su necesidad |
| `integration_test/pmtiles_delivery_debug_mode_test.dart` | Rama de escritorio (`available`, `download()` no-op) | **A** | Windows PASS (lote de Fase 5B); Android PASS con flujo Play | **Incorporar** |
| `integration_test/map_navigation_smoke_test.dart` | FlutterMap en ambas plataformas; título «Mapa» en Android vertical | **A** | Android PASS (`fase5b_emulator5554_map_navigation_smoke_test_r4.log`); Windows PASS (`fase5b_windows_map_navigation_smoke_test_r4.log`) | **Incorporar** |
| `integration_test/maplibre_android_selection_smoke_test.dart` | `skip` fuera de Android | **A** | Android PASS (`fase5b_android_maplibre_android_selection_smoke_test_r2.log`) | **Incorporar** |
| `integration_test/gis_layer_isolation_profile_test.dart` | `skip` en Android (panel de escritorio) | **A** | Windows PASS (`fase5_win_gis_layer_isolation_profile_test.log`) | **Incorporar**, con la brecha documentada (el toggle móvil no tiene perfilado) |
| `integration_test/maplibre_lifecycle_camera_profile_test.dart` | (a) conjunto exacto de 16 capas; (b) espera de arranque de 60 s; (c) diagnósticos de zoom, centro y escrituras; (d) `_waitUntil(attempts)` | **A** (a, b, d) y **C** (c) | Caso sigue en FAIL en ambas plataformas; (a) y (b) confirmados en logs | **Pendiente**: la prueba no pasa, no conviene incorporarla hasta cerrar el caso. Los diagnósticos (c) no se incorporan |
| `integration_test/santa_fe_page493_evidence_test.dart` | Prueba nueva de evidencia | **C** | Escribe en una ruta fija de este equipo (`<ruta-fija-de-este-equipo>`) | **No incorporar** tal cual; si se quiere, parametrizar la salida |
| `android/key.properties` (copia) | Marcador de posición | **C** | Dice `placeholder-not-real` | **Nunca incorporar**. El del original no se toca |
| `test/services/pmtiles_integrity_test.dart` | Nueva (Fase 4) | **D** | Host PASS (lote de 17 PASS con a11y) | **Revisar** en una fase aparte |
| `test/gis/soil_engine_parity_contract_test.dart` | Nueva (Fase 4); se quitó un import redundante | **D** | Host 3/3 PASS | **Revisar** en una fase aparte |
| `test/accessibility/pdf_viewer_controls_a11y_test.dart` | Nueva (Fase 4) | **D** | Host PASS; una prueba omitida (botones en móvil) | **Revisar**. Relacionada con el visor, pero no es parte de la corrección |
| `tool/native_tests/rollback_harness.cpp` | Nuevo (Fase 4) | **D** | No ejecutado en esta fase | **Pendiente**, fuera de alcance |

## 3. Evidencia de cada corrección de aplicación (Grupo B)

**Rafaela, `pdf_viewer_screen.dart`**

- **Defecto original:** al abrir el visor, la página inicial no se registraba. pdfrx 2.6.1 asigna `_pageNumber` directamente y no dispara `onPageChanged`. Por eso `_handlePageChanged` nunca recibía la página 493.
- **Causa raíz:** comportamiento de pdfrx, sin notificación de la página inicial.
- **Corrección:** tras `_handleControllerChanged()`, leer `_pdfController.pageNumber` y llamar a `_handlePageChanged`.
- **Prueba que la demuestra:** `santa_fe_pdf_viewer_test`, 5/5 en Windows y 5/5 en Android. Evidencia visual: `evidencia_pagina_493.png`, con el texto «Serie: Rafaela (RAF)» en la página impresa 481.
- **Regresiones comprobadas:** `pdf_viewer_controls_a11y_test` en host sin fallos. No hay una suite completa de regresión de la app.

## 4. Investigación PDF → mapa

**Síntoma:** tras volver del visor PDF, la cuenta de símbolos de localidad y administrativos cae a 0. Antes del PDF era 73 en Windows.

**Qué se verificó (todo con pruebas en Windows y Android):**

| Hipótesis | Resultado |
|---|---|
| La prueba consulta antes de terminar la carga | **Descartada.** La espera es de hasta 8 s, con pumps; la cuenta se mantiene en 0 |
| Se destruye y reconstruye el controlador o el estilo | **Descartada.** `styleLoads=1` y `renderResumes=1`: el estilo no se recarga |
| Se pierde el estado del mapa (cámara) | **Descartada.** Zoom y centro idénticos antes y después |
| Faltan los sprites de etiqueta | **Descartada.** 1746 registrados, sin registro pendiente |
| Las capas no están visibles en el lado nativo | **Descartada.** `visible=true` en las capas de etiqueta |
| La sincronización nativa queda colgada | **Descartada.** Termina en `layers-done`, sin sincronización en vuelo |
| Los datos de la fuente de ciudades se pierden en el lado nativo | **Descartada.** Al forzar la reescritura tras reanudar, la escritura se completa (secuencia 2, zoom 8, 1333 features) y la cuenta **sigue en 0** |

**Conclusión:** los datos llegan al lado nativo y las capas existen, pero los símbolos no se renderizan ni se cuentan después de reanudar. Eso apunta a la colocación o el render de los símbolos dentro del motor nativo, no a la fuente de datos. **No está demostrado.** No se encontró una corrección verificada.

**No se hizo:** la reproducción manual del flujo en la aplicación. Mis herramientas no permiten recorrer la app de escritorio ni el emulador de forma fiable, así que esta parte queda pendiente.

**Estado:** abierto. No se incorpora ninguna corrección especulativa. La fuente de ciudades y otros datos no se modificaron para ocultar el síntoma.

## 5. Lista recomendada para incorporar (solo tras autorización)

**Aplicación (B):**
1. `lib/screens/pdf_viewer_screen.dart`: aplicar a mano, después de la línea `_handleControllerChanged();` dentro de `_handleViewerReady()`, las 5 líneas del parche. No copiar el archivo completo, porque contiene tu cambio preexistente `chooseSeriesPdf`.

**Pruebas (A), sin dependencias de la aplicación:**
2. `integration_test/gis_tool_modes_profile_test.dart`
3. `integration_test/maplibre_locality_zoom_recovery_test.dart`
4. `integration_test/maplibre_gg12_selection_smoke_test.dart`, sin el helper `_waitForNativeCamera` ni la espera de 300 ms (grupo D).
5. `integration_test/pmtiles_delivery_debug_mode_test.dart`
6. `integration_test/map_navigation_smoke_test.dart`
7. `integration_test/maplibre_android_selection_smoke_test.dart`
8. `integration_test/gis_layer_isolation_profile_test.dart`

**Pendientes antes de incorporar:**
- `integration_test/maplibre_measurement_sync_smoke_test.dart`: confirmar la intención del motor.
- `integration_test/maplibre_lifecycle_camera_profile_test.dart`: sigue en FAIL.

**No incorporar:** `lib/gis/engine/maplibre_engine.dart` (diagnóstico), `integration_test/santa_fe_page493_evidence_test.dart` (ruta fija), `android/key.properties` (copia), cualquier diagnóstico.

## 6. Riesgos y regresiones pendientes

- **Visor PDF:** el parche depende del comportamiento interno de pdfrx 2.6.1. Si se actualiza pdfrx, puede cambiar la notificación de la página inicial y el parche podría dejar de hacer falta o duplicar un evento.
- **Cobertura reducida en Android:** `gis_tool_modes` y `gis_layer_isolation` quedan como NOT_APPLICABLE en Android. El toggle de capas de móvil no tiene perfilado.
- **Lifecycle PDF → mapa:** sin resolver en ambas plataformas. Es un defecto probable de la aplicación, con causa no aislada. Riesgo de regresión visible para el usuario si se usa el visor y se vuelve al mapa.
- **Sin captura visual de MapLibre:** no hay imágenes reales de MapLibre. Ningún caso se declara validado visualmente.
- **Sin suite completa de regresión:** se ejecutaron los casos tocados, no la suite de integración entera.
- **gis_interactive en Android:** TEST_ERROR por el arnés (conexión al servicio de VM rechazada). No corregido.
- **supabase_sync_e2e:** BLOCKED, requiere entorno QA.
- **Motor por defecto:** FlutterMap en todas las plataformas. MapLibre solo con `SUelosAR_MAPLIBRE_NATIVE`. Las pruebas que inyectan `MapLibreEngine` no dependen de esa bandera, pero conviene tenerlo presente al leer resultados.
- **Conflicto de archivo:** `pdf_viewer_screen.dart` tiene cambios tuyos sin confirmar. Cualquier copia del archivo completo los pisaría.
- **Rutas de este equipo:** la prueba de evidencia contiene una ruta fija. No debe llegar al repositorio.

## 7. Verificación final de esta fase

- `flutter analyze` sobre la copia: sin issues.
- Pruebas de host (`pdf_viewer_controls_a11y_test`, `pmtiles_integrity_test`): PASS, 17 y 1 omitida.
- Repositorio original: sin modificaciones por esta fase.

## 8. Incorporación realizada (autorizada)

Archivos cambiados en `<carpeta-de-suelosar>` (sin commit, sin cambio de rama, sin tocar versionName ni versionCode):

- `lib/screens/pdf_viewer_screen.dart`: parche de 5 líneas en `_handleViewerReady`, aplicado a mano sobre el cambio preexistente `chooseSeriesPdf`. El resto del archivo no se tocó.
- `integration_test/gis_tool_modes_profile_test.dart`
- `integration_test/maplibre_locality_zoom_recovery_test.dart`
- `integration_test/maplibre_gg12_selection_smoke_test.dart`: sin el helper de espera de cámara nativa y con la espera original de 500 ms. Validado en Windows tras quitarlo: PASS.
- `integration_test/pmtiles_delivery_debug_mode_test.dart`
- `integration_test/map_navigation_smoke_test.dart`
- `integration_test/maplibre_android_selection_smoke_test.dart`
- `integration_test/gis_layer_isolation_profile_test.dart`

Verificación posterior:

- Los siete tests son idénticos a los de la copia aislada.
- `git status` pasó de 21 a 28 entradas. Las 7 nuevas son los tests anteriores; `pdf_viewer_screen.dart` ya estaba en la lista y conserva tu cambio.
- `flutter analyze` sobre los 8 archivos en el original: sin issues.

No se incorporaron, a propósito: `maplibre_measurement_sync` (pendiente de confirmar la intención del motor), `maplibre_lifecycle_camera_profile` (sigue en FAIL), `lib/gis/engine/maplibre_engine.dart` (solo diagnóstico), `santa_fe_page493_evidence_test.dart` (ruta fija), `android/key.properties` (placeholder de la copia) y los archivos de Fase 4.

Pendiente: no se volvieron a ejecutar los siete tests en Windows y Android desde el repositorio original (se validaron desde la copia, con contenido idéntico). El caso PDF → mapa sigue abierto.
