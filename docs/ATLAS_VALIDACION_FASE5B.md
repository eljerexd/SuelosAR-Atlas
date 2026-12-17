# SuelosAR Atlas — Fase 5B: investigación y corrección de fallos funcionales

**Estado: PARCIAL.** Fase 5B queda con un caso abierto: `maplibre_lifecycle_camera_profile_test` sigue en FAIL en ambas plataformas, con causa no aislada. El análisis estático queda limpio. El resto de los casos está clasificado en la tabla.

## Alcance y restricciones respetadas

- Trabajo solo en la copia aislada `scratchpad\suelosar_limpia`.
- El repositorio original `<carpeta-de-suelosar>` no se modificó. El `lib/gis/engine/maplibre_engine.dart` de la copia difiere del original solo por diagnóstico (marcadores de etapa y getters de depuración), sin cambio de comportamiento.
- No se cambiaron `versionName` ni `versionCode`, ramas, PMTiles, PDFs ni configuración Supabase. No hubo commits, pushes ni releases.
- No se usaron credenciales reales. `android/key.properties` es un marcador de posición solo en la copia.
- No se tocaron los estados del catálogo de Atlas.
- No se debilitó ni borró ninguna expectativa. La página 493 de Rafaela no se redujo.

## Motor GIS por defecto (corrección de una nota anterior)

El motor por defecto es **FlutterMap en todas las plataformas**. MapLibre solo se usa con `--dart-define SUelosAR_MAPLIBRE_NATIVE=true` (ver `lib/gis/engine/gis_renderer_selection.dart`). Una versión anterior de este informe decía que en Android el motor por defecto era MapLibre; eso era incorrecto. Las pruebas que usan `MapLibreEngine` lo inyectan explícitamente.

## Clasificación de resultados (estado actual)

| Caso | Windows | Android | Causa raíz | Tipo |
|---|---|---|---|---|
| `santa_fe_pdf_viewer_test` (Rafaela, prioridad 1) | PASS 5/5 | PASS 5/5 | pdfrx no notifica la página inicial asignada directamente | **Defecto de la app** (corregido) |
| `maplibre_locality_zoom_recovery_test` (prioridad 2) | PASS (sin captura; checkpoints registrados como sin evidencia visual) | PASS (tras quitar `dispose` duplicado) | Doble `dispose` en la prueba | **Defecto de la prueba** (corregido) |
| `gis_tool_modes_profile_test` (prioridad 3) | PASS | NOT_APPLICABLE (paneles de escritorio y FlutterMap) | «Mi ubicación» es un icono con tooltip, la prueba buscaba texto | **Defecto de la prueba** (corregido); Android separado por diseño |
| `maplibre_measurement_sync_smoke_test` (prioridad 5) | PASS (resaltado de provincia = NOT_APPLICABLE) | PASS (incluye resaltado) | `setProvinceBoundaryHighlight` solo aplica en Android por código, sin documentación | Restricción del motor sin justificar; la prueba la separa |
| `maplibre_lifecycle_camera_profile_test` (prioridad 4) | **FAIL** | **FAIL** | Tras reanudar desde el PDF, la cuenta de símbolos cae a 0 (Windows: 73 → 0; Android: umbral 36) | **Defecto de la app probable, causa no aislada** |
| `maplibre_gg12_selection_smoke_test` | PASS (tras corregir tap y expectativa) | NOT_APPLICABLE (solo Windows por `skip`) | (1) Punto de tap cerca del borde → caía en polígono vecino «Che»; (2) expectativa de filtro `$id` de una versión anterior, el selector usa `OBJECTID` | **Defecto de la prueba** (corregido) |
| `pmtiles_delivery_debug_mode_test` | PASS (rama de escritorio: `available`, `download()` no-op) | PASS (flujo Play) | La prueba solo describía el flujo Play | **Defecto de la prueba** (corregido con rama por plataforma) |
| `map_navigation_smoke_test` | PASS (FlutterMap, «Mapa de suelos») | PASS (FlutterMap, «Mapa» en vertical) | Expectativa de MapLibre incorrecta; el motor por defecto es FlutterMap | **Defecto de la prueba** (corregido) |
| `maplibre_android_selection_smoke_test` | NOT_APPLICABLE (skip fuera de Android) | PASS | Específico de Android | Clasificación por plataforma |
| `gis_layer_isolation_profile_test` | PASS (en lote anterior) | NOT_APPLICABLE (panel de escritorio `SwitchListTile`) | En móvil el toggle es `_LayerVisibilityMenuItem` (InkWell) | Clasificación por plataforma. **Brecha:** el toggle móvil no tiene perfilado |
| `gis_interactive_profile_test` | PASS (lote anterior) | TEST_ERROR | El perfilado depende de conectarse al propio servicio de VM; el emulador rechaza la conexión (`Connection refused`). El pan y zoom sí cargaron tiles antes del fallo | Arnés de perfilado, no la app. No corregido |
| `supabase_sync_e2e` | — | BLOCKED | Requiere entorno QA | Pendiente de entorno |

## Lifecycle camera (FAIL, causa no aislada)

- **Recuento de capas (corregido en la prueba):** la prueba esperaba 12; la implementación registra 16 (8 ciudades, 4 departamentos, 2 ubicación actual, 2 marcadores personales). La aserción ahora compara el conjunto exacto. Mismo conjunto en ambas plataformas.
- **Arranque en frío (corregido en la prueba, Android):** la espera inicial de 10 s expiraba en el emulador. Se amplió a 60 s para el arranque; las aserciones no cambiaron.
- **Síntoma:** tras reanudar desde el PDF, la cuenta de símbolos de localidad/administrativos cae a 0 en Windows (antes 73) y por debajo del umbral en Android (antes 36). Zoom y centro se conservan.
- **Verificado en el último diagnóstico (Windows):** la sincronización nativa termina (`stage=layers-done`, `inFlight=false`), no queda colgada. La fuente de ciudades se escribió una sola vez (secuencia 1) y no se vuelve a escribir al reanudar porque los datos no cambian.
- **Hipótesis descartadas:**
  1. Sprites no registrados: 1746 registrados, `pendingSpriteRegistration=false`.
  2. Visibilidad nativa de capas: `visible=true` en las capas de etiquetas.
  3. Cámara distinta: zoom y centro idénticos.
  4. Alternar `visible` en las capas de etiquetas: sube a 20, no llega al umbral.
  5. Sincronización colgada: descartada por la etapa `layers-done`.
- **No verificado:** si forzar la reescritura de la fuente de ciudades al reanudar recupera los símbolos. Se intentó, pero no hay un resultado concluyente. El cambio experimental se retiró del engine.
- **Estado:** FAIL, causa no aislada, en ambas plataformas. Se dejó así por instrucción explícita; no está validado ni como defecto de la app ni como defecto de la prueba.

## Verificaciones generales

- `flutter analyze` sobre la copia: **sin issues** (tras corregir un import sin uso en `santa_fe_page493_evidence_test.dart` y uno redundante en `test/gis/soil_engine_parity_contract_test.dart`).
- `test/gis/soil_engine_parity_contract_test.dart` (Fase 4): **3/3 PASS** tras el cambio de import.
- Regresión de integración: los casos tocados se ejecutaron en Windows y/o Android en las tandas descritas arriba. No hubo una tanda completa única de toda la suite de integración.
- Repetición de los casos de lifecycle: **no se hizo** (el caso sigue en FAIL).

## Archivos modificados (solo en la copia)

- `lib/screens/pdf_viewer_screen.dart`: `_handleViewerReady` (Rafaela).
- `lib/gis/engine/maplibre_engine.dart`: solo diagnóstico (marcadores de etapa y getters de depuración). Sin cambio de comportamiento.
- `integration_test/maplibre_locality_zoom_recovery_test.dart`: `dispose` redundante eliminado; en escritorio, checkpoints sin captura.
- `integration_test/gis_tool_modes_profile_test.dart`: `find.byTooltip`; skip en Android.
- `integration_test/maplibre_measurement_sync_smoke_test.dart`: resaltado solo Android con NOT_APPLICABLE explícito fuera de Android.
- `integration_test/maplibre_lifecycle_camera_profile_test.dart`: conjunto exacto de 16 capas; espera de arranque de 60 s; diagnósticos de zoom, centro y escrituras.
- `integration_test/maplibre_gg12_selection_smoke_test.dart`: punto de tap más alejado del borde; espera de cámara nativa; expectativa de filtro `OBJECTID`.
- `integration_test/pmtiles_delivery_debug_mode_test.dart`: rama de escritorio.
- `integration_test/map_navigation_smoke_test.dart`: FlutterMap en ambas plataformas; título según plataforma.
- `integration_test/maplibre_android_selection_smoke_test.dart`: skip fuera de Android.
- `integration_test/gis_layer_isolation_profile_test.dart`: skip en Android.
- `integration_test/santa_fe_page493_evidence_test.dart`: nueva prueba de evidencia (solo copia).

## Limitaciones

- Verificado en Windows y en el emulador Android (flavor `beta`). No hay dispositivo físico.
- Ninguna pantalla de MapLibre se verificó visualmente. No hay imágenes reales de MapLibre.
- Edge no se probó directamente.
- Las correcciones están solo en la copia. No están en `<carpeta-de-suelosar>`; copiarlas requiere autorización explícita.
