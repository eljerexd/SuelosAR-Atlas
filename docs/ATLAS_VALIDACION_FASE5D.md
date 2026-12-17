# SuelosAR Atlas — Validación Fase 5D: correcciones incorporadas en el repositorio original

**Fecha:** 2026-12-17. **Repositorio validado:** `<carpeta-de-suelosar>`, rama `beta`, HEAD `7388ea4`, `pubspec.yaml` `1.8.1+35`.

**Resultado:** las correcciones incorporadas en 5C se validan en el original. El caso PDF → mapa **sigue sin resolver**. No se modificó código ni pruebas durante la fase.

## 1. Estado inicial del repositorio

| Comprobación | Resultado |
|---|---|
| Rama | `beta` |
| HEAD | `7388ea4` (`fix(gis): permitir pinch-to-zoom sobre tags y carteles del mapa`) |
| Versión (`pubspec.yaml`) | `1.8.1+35` |
| `git status --porcelain` | 28 entradas |
| Cambios preexistentes (21) | Presentes, sin cambios respecto de la base de 5C |
| Incorporados en 5C (7 pruebas) | Presentes, idénticos a la copia autorizada |
| Parche PDF y `chooseSeriesPdf` | `lib/screens/pdf_viewer_screen.dart`: parche en líneas 120-121; `chooseSeriesPdf` en línea 595 |

Archivo de estado: `scratchpad\fase5d_status_now.txt`.

## 2. Preservación de los 28 cambios

Al cierre de la fase, `git status` vuelve a dar exactamente las mismas 28 entradas (`scratchpad\fase5d_status_final.txt`, sin diferencias respecto del estado inicial). Además:

- Rama `beta`, HEAD `7388ea4`, cero commits nuevos.
- Versión `1.8.1+35` sin cambios.
- Stash: 12 entradas, todas de agosto a noviembre de 2026. Etiqueta `v1.8.1+35` creada el 15/12/2026. Ambas son anteriores a la sesión y no se tocaron.
- Ninguna operación de `reset`, `clean`, `checkout` ni `stash`.
- Artefactos de build: `flutter test` generó `build/` y `.dart_tool/` dentro del original. Son carpetas ignoradas por Git y no forman parte de los cambios.

## 3. Pruebas en Windows (7 de la fase 5C)

Comando: `flutter test --no-pub -d windows integration_test/<test>.dart --reporter expanded`. Logs en `scratchpad\fase5d_win_<test>.log`. El código de salida no quedó registrado en el lote, así que el resultado se toma del texto del log.

| Test | Resultado | Evidencia |
|---|---|---|
| `gis_tool_modes_profile_test` | **PASS** | `All tests passed!` (00:37) |
| `maplibre_locality_zoom_recovery_test` | **PASS** | `All tests passed!` (01:25) |
| `maplibre_gg12_selection_smoke_test` | **PASS** | `All tests passed!` (00:03) |
| `pmtiles_delivery_debug_mode_test` | **PASS** | `All tests passed!` (00:00) |
| `map_navigation_smoke_test` | **PASS** | `All tests passed!` (00:01) |
| `maplibre_android_selection_smoke_test` | **SKIP previsto** | `All tests skipped.` Condición `skip: !Platform.isAndroid` |
| `gis_layer_isolation_profile_test` | **PASS** | `All tests passed!` (00:45) |

Resumen Windows: **6 PASS, 0 FAIL, 1 SKIP previsto**.

## 4. Pruebas en Android (emulador `emulator-5554`, flavor `beta`)

Comando equivalente con `--flavor beta -d emulator-5554`. Logs en `scratchpad\fase5d_android_<test>.log`. Ejecución secuencial, sin paralelo con Windows.

| Test | Resultado | Evidencia |
|---|---|---|
| `gis_tool_modes_profile_test` | **SKIP previsto** | `All tests skipped.` Condición `skip: Platform.isAndroid` |
| `maplibre_locality_zoom_recovery_test` | **PASS** | `All tests passed!` (01:34) |
| `maplibre_gg12_selection_smoke_test` | **SKIP previsto** | `All tests skipped.` Solo Windows (`!Platform.isWindows`) |
| `pmtiles_delivery_debug_mode_test` | **PASS** | `All tests passed!` (00:02) |
| `map_navigation_smoke_test` | **PASS** | `All tests passed!` (00:03) |
| `maplibre_android_selection_smoke_test` | **PASS** | `All tests passed!` (00:06) |
| `gis_layer_isolation_profile_test` | **SKIP previsto** | `All tests skipped.` Condición `skip: Platform.isAndroid` |

Resumen Android: **4 PASS, 0 FAIL, 3 SKIP previstos**. Ningún SKIP se interpreta como éxito; son condiciones de plataforma escritas en cada test.

## 5. Visor PDF: Rafaela (página física 493)

Prueba: `integration_test/santa_fe_pdf_viewer_test.dart`, caso «Rafaela (RAF) opens at its audited physical start page». Abre el PDF real con el decodificador nativo y exige que `onPageChanged` reporte la página de inicio de la serie. El índice (`assets/data/santa_fe_series_index.json`) fija `RAF.startPage = 493`.

| Plataforma | Resultado | Evidencia |
|---|---|---|
| Windows | **PASS** (5/5 casos) | `scratchpad\fase5d_win_santa_fe_pdf_viewer_test.log`: `All tests passed!` (00:06) |
| Android | **PASS** (5/5 casos) | `scratchpad\fase5d_android_santa_fe_pdf_viewer_test.log`: `All tests passed!` (00:07) |

**Antes y después del parche.** En la fase 5 esta misma prueba falló en ambas plataformas con `PdfViewerScreen never reported reaching physical page 493` (`docs/ATLAS_VALIDACION_FASE5.md`, líneas 60 y 82). Con el parche de 5C pasa en ambas. Esto prueba que el registro de la página inicial funciona.

**`chooseSeriesPdf`.** `test/series_pdf_ambiguity_test.dart` lo cubre con widget tests que pasan dentro de las 36 unitarias: «chooseSeriesPdf returns the document the user picks» y «chooseSeriesPdf returns null when cancelled». No hay una prueba de integración en dispositivo que abra el diálogo y elija un documento, así que la interacción en dispositivo queda como **validación pendiente**.

## 6. `flutter analyze`

- Repositorio completo: `No issues found! (ran in 139.4s)`. Log: `scratchpad\fase5d_flutter_analyze_full.log`.
- En 5C el análisis cubría solo 8 archivos. Esta vez cubre todo el proyecto. Cero issues.

## 7. Pruebas unitarias relacionadas

Ejecutadas en el original, sin modificar nada:

- Visor PDF y series: `pdf_viewer_screen_test`, `pdf_series_name_resolution_test`, `series_pdf_ambiguity_test`, `santa_fe_pdf_resolution_order_test`, `unit_display_symbol_test`.
- PMTiles: `santa_fe_pmtiles_delivery_test`, `buenos_aires_pmtiles_delivery_test`, `pmtiles_delivery_channel_test`, `pmtiles_delivery_launch_config_test`, `pmtiles_delivery_status_check_test`.

Resultado: `All tests passed!`, **36 de 36**. Log: `scratchpad\fase5d_unit_pdf_pmtiles.log`.

**Integridad SHA-256 de PMTiles.** Los archivos del original (`assets/maps/`) se recalcularon con `sha256sum` y coinciden con sus `.sha256`:

| Archivo | Resultado |
|---|---|
| `soil_polygons.pmtiles` | Coincide |
| `cordoba_soil_polygons.pmtiles` | Coincide |
| `santa_fe_soil_polygons.pmtiles` | Coincide |

Esto valida los archivos, no la app. La prueba automatizada `test/services/pmtiles_integrity_test.dart` existe solo en la copia (Fase 4, no incorporada); en el original **no puede ejecutarse** sin copiarla, y no se copió.

## 8. Investigación PDF → mapa

**Síntoma.** Tras volver del visor PDF, el mapa renderiza menos de 73 símbolos de ciudades y localidades. Antes del PDF había 73 en Windows.

**Reproducción en esta fase.**

- Original, `maplibre_lifecycle_camera_profile_test` (versión sin diagnóstico, como está en el repositorio):
  - Windows: falla en la línea 141 por la expectativa de 12 capas; la prueba recibe 16. Se detiene **antes** de medir símbolos.
  - Android: falla en `_waitUntil` durante el arranque (tiempo de espera de 10 s). Se detiene antes de medir símbolos.
  - Conclusión: el original no puede evaluar el síntoma porque sus expectativas están desactualizadas. Son defectos de la prueba, no de la app.
- Copia aislada, versión con diagnóstico (`scratchpad\suelosar_limpia`), Windows: se reproduce el síntoma. Log: `scratchpad\fase5d_investigacion_copia_lifecycle_win.log`.
  - `MapLibre rendered fewer than 73 locality or administrative symbols after resume.`
  - `MAPLIBRE_SOURCE_WRITES` muestra una sola escritura de la fuente de ciudades (1333 features, zoom 7), `stage=layers-done`, `inFlight=false`.

**Hipótesis descartadas** (con evidencia de las fases 5B y 5C):

| Hipótesis | Estado | Evidencia |
|---|---|---|
| A. Estado de la aplicación (se pierde el estado del mapa) | Descartada | Zoom y centro idénticos antes y después (zoom 8.0) |
| Carga de datos de la fuente | Descartada | La fuente se reescribe y completa; llegan 1333 features al lado nativo |
| Reescritura forzada de la fuente al reanudar | Descartada como solución | Se completó (secuencia 2, zoom 8, 1333 features) y la cuenta **siguió en 0** |
| Sprites de etiqueta | Descartada | 1746 registrados, sin registro pendiente |
| Visibilidad de capas | Descartada | `visible=true` en las capas de etiqueta |
| Sincronización colgada | Descartada | Termina en `layers-done`, sin sincronización en vuelo |
| Recarga del estilo (ciclo de vida del controlador) | Descartada | `styleLoads=1`, `renderResumes=1` |

**Candidatas no resueltas.**

- **C. Renderizado o colocación de símbolos** tras reanudar. Coherente con los datos: la fuente llega completa, pero no se dibujan los símbolos. No demostrado.
- **D. Arnés de pruebas.** La cuenta se obtiene con `featuresInRect` sobre las capas, y la prueba puede leerla antes de que el render se estabilice. Se esperó hasta 8 s y la cuenta siguió en 0, así que no lo confirma ni lo descarta. No demostrado.

**Clasificación: E (causa indeterminada).** Hay evidencia suficiente para descartar A y la carga de datos, pero no para atribuir el síntoma a C o a D. **No se aplicó ninguna corrección**: no hay evidencia que demuestre la causa. Queda **no resuelto**.

**Qué falta para cerrarlo.** Ver en un mapa nativo si los símbolos se dibujan tras reanudar (captura de pantalla con la cuenta `featuresInRect` y la opacidad o el filtro de cada capa). Eso requiere una sesión manual en el dispositivo o un arnés que capture imágenes en Android. En Windows, `takeScreenshot` no está soportado (`MissingPluginException`), así que la evidencia visual en escritorio no está disponible con este arnés.

## 9. Pruebas separadas (fuera de la validación principal)

Se ejecutaron por separado, sin integrarlas en la validación de las siete pruebas:

| Test | Windows | Android |
|---|---|---|
| `maplibre_measurement_sync_smoke_test` | **FAIL**: `Bad state: No element` en línea 115 (resaltado de provincia) | **PASS** |
| `maplibre_lifecycle_camera_profile_test` | **FAIL**: expectativa de 12 capas, recibe 16 (línea 141) | **FAIL**: tiempo de espera en `_waitUntil` durante el arranque |

Clasificación:

- **Measurement, Windows**: el resaltado de provincia solo existe en Android (`setProvinceBoundaryHighlight` retorna temprano fuera de Android, sin justificación en el código). Es una expectativa de plataforma (clasificada como test en 5B). Falta confirmar con el autor si el comportamiento es intencional. No se corrigió.
- **Lifecycle, ambas plataformas**: fallos de expectativa del propio test (conteo de capas y tiempo de espera). La versión corregida de la copia no es aplicable al original en esta fase. Y el síntoma de símbolos no se evalúa en el original (ver sección 8).

## 10. Validación por funcionalidad, según evidencia real

Clasificación con las categorías del documento: **Implementación comprobada** (código presente, ejecuta en el entorno), **Prueba automatizada aprobada** (test ejecutado y aprobado), **Validación funcional comprobada** (interacción real), **Validación pendiente**, **Fallo confirmado**.

| Funcionalidad | Windows | Android | Clasificación |
|---|---|---|---|
| Visor PDF: registro de página inicial (Rafaela 493) | PASS | PASS | Prueba automatizada aprobada en dispositivo |
| Visor PDF: `chooseSeriesPdf` (elegir documento) | Widget tests PASS (36/36, host) | No ejecutadas en Android | Prueba automatizada aprobada (widget, host). **Validación pendiente** en dispositivo |
| Visor PDF → mapa (símbolos de ciudades) | Fallo reproducido (copia) | Fallo reproducido en 5B | **Fallo confirmado**, causa indeterminada |
| Cámara y ciclo de vida del mapa | Expectativa desactualizada en original | Expectativa desactualizada en original | Fallo de prueba en original. Síntoma: ver fila anterior |
| Medición: sincronización de geometría | Expectativa de plataforma (FAIL en original) | PASS | Prueba aprobada en Android. Windows: **validación pendiente** de intención |
| Herramientas de mapa (ubicación, modos) | PASS | NOT_APPLICABLE | Prueba automatizada aprobada (Windows) |
| Selección de polígonos GG12 | PASS | NOT_APPLICABLE | Prueba automatizada aprobada (Windows) |
| Selección MapLibre en Android | NOT_APPLICABLE | PASS | Prueba automatizada aprobada (Android) |
| Recuperación de zoom por localidad | PASS | PASS | Prueba automatizada aprobada en ambas |
| Entrega PMTiles (modo depuración y flujo) | PASS | PASS | Prueba automatizada aprobada en ambas |
| Navegación del mapa (FlutterMap) | PASS | PASS | Prueba automatizada aprobada en ambas |
| Aislamiento de capas (perfilado) | PASS | NOT_APPLICABLE | Prueba automatizada aprobada (Windows) |
| Integridad de archivos PMTiles | Hash coincide (3/3) | Hash coincide (3/3) | Verificación de archivos, no de la app |
| Análisis estático completo | 0 issues (host) | No aplica (análisis de código) | Implementación comprobada |
| Unitarias PDF y PMTiles | 36/36 (host) | No ejecutadas | Prueba automatizada aprobada |
| Lector local de Atlas (carpeta real) | — | — | **Validación pendiente** (requiere un clic del usuario en el selector nativo) |
| Supabase E2E | — | — | **Bloqueado**: requiere entorno QA no disponible |

Nota: ninguna de estas filas se declara «validación funcional comprobada» a partir de una prueba unitaria. Las pruebas de integración corren sobre dispositivo, pero no simulan interacción manual del usuario.

## 11. Comparación con las fases 5 y 5C

| Punto | Fase 5 | Fase 5C | Fase 5D |
|---|---|---|---|
| Visor PDF Rafaela | FAIL en ambas plataformas | Parche aplicado en la copia; PASS 5/5 en la copia | **PASS 5/5 en ambas plataformas en el original** |
| Siete pruebas incorporadas | No aplicable (en la copia) | Pendiente de ejecutar en el original | **Ejecutadas en ambas plataformas**: Windows 6 PASS + 1 SKIP; Android 4 PASS + 3 SKIP |
| PDF → mapa | Abierto | Abierto, sin causa | **Abierto**, reproducido de nuevo; clase E |
| Lifecycle | FAIL en ambas | FAIL en ambas (copia) | **FAIL en original por expectativas**; síntoma no evaluable en el original |
| Medición | Pendiente | Pendiente | Android PASS; Windows FAIL de expectativa de plataforma |
| `flutter analyze` | Copia | 8 archivos, 0 issues | **Repositorio completo, 0 issues** |

## 12. Defectos reales confirmados

1. **PDF → mapa: símbolos de ciudades no se renderizan tras reanudar** (ambas plataformas, reproducido en la copia en 5B, 5C y 5D). Causa aún indeterminada; ver sección 8.

No hay otro defecto de la aplicación confirmado en esta fase. El parche del visor PDF corrige un defecto real (la página inicial no se registraba) y está validado.

## 13. Fallos atribuibles a pruebas o infraestructura

- `maplibre_lifecycle_camera_profile_test` (original): expectativa de 12 capas, valor real 16 (desactualizada). Tiempo de espera de 10 s en el arranque de Android (insuficiente en emulador frío). Corregido en la copia, no incorporado.
- `maplibre_measurement_sync_smoke_test` en Windows: exige un resaltado de provincia que solo existe en Android. Expectativa de plataforma, no incorporada.
- `gis_interactive` en Android (fase 5B): conexión al servicio de VM rechazada por el arnés. TEST_ERROR, sin corregir.
- Arnés: `takeScreenshot` no está soportado en escritorio, así que no hay evidencia visual de MapLibre en Windows.

## 14. Problemas no resueltos

- PDF → mapa: símbolos no vuelven tras reanudar (causa indeterminada, clase E).
- Lector local de Atlas: requiere validación manual con carpeta real en Edge o Chrome de escritorio.
- Supabase E2E: bloqueado por falta de entorno QA.
- Medición en Windows: confirmar con el autor si el resaltado solo en Android es intencional.
- Test de integridad SHA-256 de PMTiles: solo en la copia (Fase 4), no incorporado.
- Un test de Android de la fase 5B (`gis_interactive`) sigue en TEST_ERROR.

## 15. Evidencias y logs (rutas exactas)

Carpeta: `<carpeta-temporal-de-sesion>\`

- Estado del repositorio: `fase5d_status_now.txt` (inicial), `fase5d_status_final.txt` (final).
- Windows: `fase5d_win_gis_tool_modes_profile_test.log`, `fase5d_win_maplibre_locality_zoom_recovery_test.log`, `fase5d_win_maplibre_gg12_selection_smoke_test.log`, `fase5d_win_pmtiles_delivery_debug_mode_test.log`, `fase5d_win_map_navigation_smoke_test.log`, `fase5d_win_maplibre_android_selection_smoke_test.log`, `fase5d_win_gis_layer_isolation_profile_test.log`. Resumen: `fase5d_win_summary.txt`.
- Android: `fase5d_android_gis_tool_modes_profile_test.log`, `fase5d_android_maplibre_locality_zoom_recovery_test.log`, `fase5d_android_maplibre_gg12_selection_smoke_test.log`, `fase5d_android_pmtiles_delivery_debug_mode_test.log`, `fase5d_android_map_navigation_smoke_test.log`, `fase5d_android_maplibre_android_selection_smoke_test.log`, `fase5d_android_gis_layer_isolation_profile_test.log`. Resumen: `fase5d_android_summary.txt`.
- Rafaela: `fase5d_win_santa_fe_pdf_viewer_test.log`, `fase5d_android_santa_fe_pdf_viewer_test.log`. Resumen: `fase5d_rafaela_summary.txt`.
- Análisis y unitarias: `fase5d_flutter_analyze_full.log`, `fase5d_unit_pdf_pmtiles.log`, `fase5d_unit_summary.txt`.
- Pruebas separadas: `fase5d_sep_win_measurement.log`, `fase5d_sep_win_lifecycle.log`, `fase5d_sep_android_measurement.log`, `fase5d_sep_android_lifecycle.log`. Resumen: `fase5d_sep_summary.txt`.
- Investigación PDF → mapa: `fase5d_investigacion_copia_lifecycle_win.log`. Evidencia previa: `fase5b_*`, `fase5_*` y `evidencia_pagina_493.png` en la misma carpeta.
- Los scripts de ejecución: `fase5d_run_windows.ps1`, `fase5d_run_android.ps1`, `fase5d_run_rafaela.ps1`, `fase5d_run_analyze_unit.ps1`, `fase5d_run_separate.ps1`.

## 16. Limitaciones de la validación

- El código de salida de Windows no quedó registrado en el lote; el PASS se determina por el texto `All tests passed!` del log.
- Las pruebas de integración corren en dispositivo pero sin interacción manual. No cuentan como validación funcional de la interfaz.
- No hay pruebas de MapLibre con captura visual en escritorio (`takeScreenshot` no soportado).
- Los builds de Flutter generan artefactos dentro del original (`build/`, `.dart_tool/`). Están ignorados por Git.
- El análisis de PMTiles es de integridad de archivos, no de la app.
- El caso PDF → mapa no se resolvió. No se aplicó ninguna corrección especulativa.

## 17. Actualización 2026-12-17: resultados tras corregir las expectativas

Esta sección no reemplaza las anteriores: registra la corrida posterior a la autorización «Sí, corregir» (solo expectativas de prueba, sin diagnósticos). Logs en la carpeta de trabajo: `fase5d_corr_win_measurement.log`, `fase5d_corr_win_lifecycle.log`, `fase5d_corr_android_measurement.log`, `fase5d_corr_android_lifecycle.log`.

| Prueba | Plataforma | Resultado | Lectura |
|---|---|---|---|
| `maplibre_measurement_sync_smoke_test` | Windows | PASS (`All tests passed`, 00:02) | El resaltado de provincia se registró como `NOT_APPLICABLE` (solo se aplica en Android). No es una validación de ese comportamiento en Windows. |
| `maplibre_measurement_sync_smoke_test` | Android (emulador-5554) | PASS (`All tests passed`, 00:08) | Incluye el bloque de resaltado de provincia. |
| `maplibre_lifecycle_camera_profile_test` | Windows | FAIL (00:43) | Ya no falla por la expectativa de capas (16 ids, verificados en `lib/gis`). Falla en la aserción del síntoma: «MapLibre rendered fewer than 73 locality or administrative symbols after resume». **Es un defecto de la aplicación (PDF → mapa), no de la prueba.** |
| `maplibre_lifecycle_camera_profile_test` | Android (emulador-5554) | FAIL (01:09) | Ya no falla por el arranque (1200 intentos). Falla en el mismo síntoma: «fewer than 36 ... after resume». Mismo defecto. |

Conclusiones:
- Las expectativas corregidas eran correctas: el test llega a la aserción de síntomas en ambas plataformas.
- El defecto PDF → mapa sigue **abierto**. No hay corrección demostrada; no se aplicó ningún parche especulativo.
- La línea `labelOpacities=[1.0, 1.0, 0.0, 0.0]` del diagnóstico coincide con el zoom: `suelosar-department-labels-zoom-77` visible y `-86`/`-94` ocultas. No es la causa.
- El resaltado de provincia solo en Android sigue sin justificación documentada en el código ni en `docs/ARQUITECTURA_GIS_MAPLIBRE_1_8_ES.md`. Ver la decisión pendiente en `docs/ATLAS_ESTADO_FINAL.md`.
