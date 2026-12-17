# SuelosAR Atlas — Fase 5: validación funcional de Android y Windows

Fecha: 2026-12-17. Estado: **ejecutada con resultados parciales; no cerrada**. Ninguna funcionalidad queda marcada como validada en esta fase: las pruebas de integración son evidencia, no validación de producto. Los estados del catálogo no cambiaron.

## 1. Versión y referencia probadas

| Dato | Valor |
|---|---|
| Repositorio original | `<carpeta-de-suelosar>` (no modificado; 21 entradas en `git status`, igual a la línea base) |
| Rama | `beta` |
| HEAD | `7388ea4` |
| `pubspec` | `suelosar` `1.8.1+35` |
| Copia usada para las pruebas | `<carpeta-temporal-de-sesion>\suelosar_limpia` (copia limpia, sin artefactos generados) |
| Verificación de la copia | Los 21 archivos modificados coinciden por hash con el original (0 diferencias). Se agregaron los 4 archivos de prueba de Fase 4 y `.vscode/launch.json`. |
| Build Windows | `Debug` (`suelosar.exe`), `flutter test … -d windows` |
| Build Android | flavor `beta` (`ar.com.suelosar.beta`), `assembleBetaDebug`, firmado con clave de depuración |

## 2. Entorno

| Elemento | Estado |
|---|---|
| Windows 11 Pro | Escritorio de prueba. Modo desarrollador activo. |
| Flutter 3.47.2 | OK. Chrome no encontrado (no afecta). |
| Android SDK | Licencias aceptadas el 2026-12-17 (autorizado por el usuario). |
| Emulador | `Pixel_10_Pro` (`sdk_gphone16k_x86_64`), `emulator-5554`. Se cayó una vez a mitad de una batería y se relanzó. |
| `CUENTAS_DE_FATI` | No usado (nombre sugiere cuentas personales). |
| Entorno QA de Supabase | **No disponible**. Ningún resultado usa servicios externos. |
| Máquina virtual limpia | No preparada. |

## 3. Hallazgos de infraestructura (causa del bloqueo de Windows)

**Causa del error `Cannot create link … .plugin_symlinks\maplibre_native (errno 183)`:** la copia aislada anterior se creó con robocopy, que no conservó los enlaces simbólicos de `windows/flutter/ephemeral/.plugin_symlinks` ni de `linux/flutter/ephemeral/.plugin_symlinks` del original. Los dejó como directorios reales (copias de los paquetes del caché de pub). Flutter intenta crear un enlace donde ya hay un directorio y falla. No hubo procesos Flutter concurrentes que lo generaran. El caché de pub quedó íntegro (verificado: 1714 archivos en `maplibre_native`).

**Resolución:** copia limpia nueva, sin carpetas `ephemeral` ni `.plugin_symlinks`, creada con robocopy excluyendo artefactos generados y secretos. `flutter pub get` regenera los enlaces correctamente. Con esa copia el build de Windows compila y las pruebas se ejecutan.

**Bloqueo de Android resuelto con dos configuraciones de marcador, solo en la copia:**
- `android/key.properties` con valores de texto falsos (`placeholder-not-real`). El bloque de firma `release` de `build.gradle.kts` los lee aunque se compile un debug. Los builds debug firman con la clave de depuración; no se usó ninguna credencial real.
- `google-services.json` no se creó. El flavor `beta` deshabilita las tareas de Google Services y Crashlytics por configuración del propio proyecto, así que no lo necesita.

## 4. Resultados de Windows (copia limpia)

Pruebas de `integration_test/` ejecutadas una por archivo con `flutter test … -d windows`. Plataforma: Windows 11, build Debug.

| Archivo | Resultado | Evidencia / causa |
|---|---|---|
| `map_navigation_smoke_test` | **PASS** | Log `fase5_win_limpia_map_nav.log` |
| `gis_interactive_profile_test` | **PASS** | Log `fase5_win_gis_interactive_profile_test.log` |
| `gis_layer_isolation_profile_test` | **PASS** | Log `fase5_win_gis_layer_isolation_profile_test.log` |
| `maplibre_annotations_smoke_test` | **PASS** | Log del lote |
| `maplibre_locality_zoom_recovery_headless_test` | **PASS** | Log del lote |
| `maplibre_reference_visibility_profile_test` | **PASS** | Log del lote |
| `soil_maps_catalog_scroll_profile_test` | **PASS** | Log del lote |
| `gis_tool_modes_profile_test` | FAIL | `Bad state: No element` (error de búsqueda de widget en la prueba). Revisar si la app cambió o si la prueba busca un widget que no existe en Windows. |
| `maplibre_android_selection_smoke_test` | FAIL (no aplica) | Prueba diseñada para Android. |
| `maplibre_gg12_selection_smoke_test` | FAIL | Error en la expectativa: compara `939` (entero) con `'939'` (texto) en la consulta de `OBJECTID`. Revisar la prueba. |
| `maplibre_lifecycle_camera_profile_test` | FAIL | Esperaba 12 capas y encontró otro conjunto (incluye `suelosar-city-dots`). Revisar la lista esperada. |
| `maplibre_locality_zoom_recovery_test` | FAIL | `MissingPluginException` en `captureScreenshot`: el plugin de integración no soporta captura en escritorio. Limitación de la prueba, no de la app. |
| `maplibre_measurement_sync_smoke_test` | FAIL | `Bad state: No element`. Revisar igual que `gis_tool_modes`. |
| `pmtiles_delivery_debug_mode_test` | FAIL (no aplica) | Espera el estado de entrega Play (`notInstalled`). En Windows los PMTiles están disponibles desde `data/`. |
| `santa_fe_pdf_viewer_test` | FAIL | No se llega a la página física 493 de Rafaela (`PdfViewerScreen never reported reaching physical page 493`). **Prioritario: puede ser un fallo real del visor.** |
| `supabase_sync_e2e_test` | No ejecutado | Requiere entorno QA de Supabase. Bloqueado. |

**Totales Windows:** 7 PASS, 8 FAIL (de ellos, 2 no aplican a Windows y 1 es limitación del plugin), 1 bloqueado.

## 5. Resultados de Android (emulador Pixel_10_Pro, flavor beta)

| Archivo | Resultado | Evidencia / causa |
|---|---|---|
| `maplibre_android_selection_smoke_test` | **PASS** | Batería 1 |
| `maplibre_annotations_smoke_test` | **PASS** | Batería 1 |
| `maplibre_locality_zoom_recovery_headless_test` | **PASS** | Batería 2 |
| `maplibre_measurement_sync_smoke_test` | **PASS** | Batería 2 |
| `maplibre_reference_visibility_profile_test` | **PASS** | Batería 2 |
| `pmtiles_delivery_debug_mode_test` | **PASS** | Batería 2. Confirma el estado de entrega en Android. |
| `soil_maps_catalog_scroll_profile_test` | **PASS** | Batería 2 |
| `map_navigation_smoke_test` | FAIL | Espera `FlutterMap` y el texto "Mapa de suelos". En Android el motor por defecto es MapLibre y la captura de pantalla muestra el mapa abierto correctamente ("Mapa", píldora "Buenos Aires 156.4 MB", zoom 7). **Fallo de expectativa de la prueba, no de navegación.** |
| `gis_interactive_profile_test` | FAIL | `SocketException: Connection refused 127.0.0.1` en la repetición. Causa no determinada: revisar si la prueba necesita un servicio local. |
| `gis_layer_isolation_profile_test` | FAIL | No encuentra el `SwitchListTile` con texto "Suelos". Probablemente el motor MapLibre en Android. Revisar. |
| `gis_tool_modes_profile_test` | FAIL | `Bad state: No element`, mismo error que en Windows. |
| `maplibre_lifecycle_camera_profile_test` | FAIL | Esperaba 12 capas, encontró otro conjunto. Igual que en Windows. |
| `maplibre_locality_zoom_recovery_test` | FAIL | `ValueNotifier<int> used after being disposed`. **Posible fallo real de ciclo de vida; revisar.** |
| `santa_fe_pdf_viewer_test` | FAIL | No se llega a la página 493 de Rafaela. Mismo fallo que en Windows. **Prioritario.** |
| `maplibre_gg12_selection_smoke_test` | No aplica | Solo Windows (`skip` si no es Windows). |
| `supabase_sync_e2e_test` | No ejecutado | Requiere entorno QA de Supabase. Bloqueado. |

**Totales Android:** 7 PASS, 7 FAIL, 2 no aplican o bloqueados.

**Incidencia:** en la primera batería de Android el emulador se cayó. Esos resultados (incluido `gis_interactive_profile` con `Connection refused`) se descartaron y se repitieron tras relanzar el emulador.

## 6. Verificaciones de funcionalidad (comprobación manual en emulador)

- Mapa Android: se abre la pantalla GIS con MapLibre, con la provincia "Buenos Aires" y el zoom visible (captura `fase5_android_pantalla_actual.png`). No hay prueba de selección de polígonos ni de consultas de suelo en ese paso.

## 7. Pendiente (no ejecutado o bloqueado)

| Comprobación | Plataforma | Estado |
|---|---|---|
| Revisar los fallos que pueden ser reales: `santa_fe_pdf_viewer` (página 493, ambas plataformas), `maplibre_locality_zoom_recovery` (ciclo de vida en Android), `gis_interactive_profile` (conexión en Android) | Ambas | Pendiente de análisis |
| Revisar expectativas de prueba: `gis_tool_modes`, `maplibre_measurement_sync`, `maplibre_lifecycle_camera`, `gis_layer_isolation`, `map_navigation` (motor), `maplibre_gg12` (tipo `int`/`String`) | Ambas | Pendiente de análisis |
| Carga de PMTiles y selección de polígonos en la app (no solo pruebas) | Ambas | No ejecutado manualmente |
| Consultas de suelo, PDFs desde la app, favoritos, historial, mediciones y exportaciones | Ambas | Manual, no ejecutado |
| Funcionamiento offline | Ambas | Manual, no ejecutado |
| Sincronización | Ambas | Bloqueado: sin entorno QA de Supabase |
| Instalación y actualizador en Windows, rollback en VM | Windows | Bloqueado: requiere máquina virtual limpia |
| Paridad MapLibre vs flutter_map con los mismos datos | Ambas | Bloqueado por los fallos de la sección 4 y 5 |
| Accesibilidad (teclado, lector de pantalla TalkBack/Narrador) | Ambas | Manual, no ejecutado |
| Pruebas de tacto reales | Android | Bloqueado: sin dispositivo físico |

## 8. Limitaciones

- Emulador Android, no dispositivo físico. Sin GPU de hardware real ni tacto real.
- Flavor `beta` en Android y build Debug en Windows. No se probó una build de producción ni un instalador.
- Las pruebas de integración son automatizadas: confirman comportamiento, pero no reemplazan la validación funcional manual.
- Sin servicios externos: sincronización no probada. Los tiles básicos del mapa sí pueden consultar red pública de lectura.
- Copia de prueba con marcadores de firma: los resultados son de un build debug, no de un build firmado para distribución.
