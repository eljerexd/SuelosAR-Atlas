# Fase 3 — Auditoría de cobertura y preparación de validación

Fecha de la auditoría: 2026-12-16.
Repositorio auditado: `<carpeta-de-suelosar>`, rama `beta`, HEAD `7388ea4`, versión `1.8.1+35` (pubspec).
Estado del árbol: **21 cambios sin commit** (línea base en `suelosar_status_baseline_sorted.txt`, sin cambios al cerrar la fase). Todas las pruebas de esta fase se ejecutaron sobre ese árbol de trabajo, **no sobre el commit `7388ea4`**.

Esta fase no modificó SuelosAR, no hizo commits ni pushes, no cambió ramas ni versiones y no cambió ningún estado de nodo de Atlas.

---

## 1. Resumen

- Se revisaron las **70 funcionalidades** del catálogo leyendo el contenido de las pruebas (imports, títulos de casos, aserciones y lecturas de archivos), no por coincidencia de nombres.
- Distribución por clase de cobertura:

| Clase | Funcionalidades |
|---|---|
| `SIN_PRUEBAS` | 4 |
| `PRUEBAS_EXISTENTES` | 3 |
| `COBERTURA_PARCIAL` | 33 |
| `COBERTURA_COMPLETA` | 6 |
| `REQUIERE_VALIDACION_MANUAL` | 11 |
| `REQUIERE_SERVICIO_EXTERNO` | 13 |

- **Ejecución real en esta fase:** la suite de host (103 archivos de `test/`) se ejecutó en una copia aislada. Resultado final: **667 casos pasados, 0 fallidos**. Ver sección 6.
- **Ningún resultado de dispositivo.** No se ejecutó ninguna prueba de emulador, de Android físico ni de Windows con GPU. Ninguna funcionalidad pasa a validada por esta fase.
- **Hallazgos principales de cobertura:**
  1. La **verificación de integridad SHA-256 de los PMTiles** no tiene prueba que compruebe un archivo alterado o corrupto (`infra-pmtiles`).
  2. **La resolución de conflictos** solo está probada en casos simples de "gana la versión más nueva". `SyncState.conflict` y `markAsConflicted` no tienen implementación ni prueba.
  3. **El rollback del actualizador de Windows** (`windows/runner/update_helper.cpp`: `CopyToRollback`, `RestoreJournal`) no tiene ninguna prueba automática en el repositorio.
  4. **No hay prueba de paridad** entre MapLibre y flutter_map. FlutterMap dibuja los polígonos desde `GisMapScreen`, sin prueba de salida.
  5. **La accesibilidad** no tiene pruebas de semántica (lector de pantalla, etiquetas). Solo hay pruebas de disposición con texto ampliado.
  6. Varias marcas del catálogo no coinciden con las pruebas existentes (sección 9.2).

---

## 2. Restricciones y procedimiento

| # | Restricción | Cómo se cumplió |
|---|---|---|
| 1 | No modificar SuelosAR | El estado de `git status` al cerrar es idéntico a la línea base (21 entradas). No se escribió nada en el original. |
| 2 | No cambiar `versionName` ni `versionCode` | No se tocó `pubspec.yaml` ni ningún archivo de versión. |
| 3 | No cambiar ramas | Rama `beta` sin cambios. |
| 4 | No commits ni pushes | Ninguno. |
| 5 | No publicar versiones | Ninguna. |
| 6 | No modificar servicios externos, bases de datos ni configuraciones | Ninguna prueba se ejecutó contra Supabase, GitHub ni Firebase. Las pruebas que requieren servicios se excluyeron (sección 6.2). |
| 7 | No usar credenciales reales ni exponer secretos | La copia aislada se creó **sin** `android/key.properties`, `android/app/upload-keystore.jks`, `android/app/google-services.json`, `.vscode/supabase.env.json`, `.env`, `keys/`, `secrets.properties`, `local.properties`, `*.p12` ni `*.pem`. Ver 2.1. |
| 8 | No cambiar estados de nodos de Atlas | El catálogo no se modificó en esta fase (sección 14). |
| 9 | Trabajar en solo lectura sobre el original | Lecturas con `git --no-optional-locks` y lectura de archivos. |
| 10 | Pruebas que escriben archivos, solo en copia aislada | `flutter pub get` y `flutter test` se ejecutaron solo en la copia. |

### 2.1 Copia aislada

- Ruta: `<carpeta-temporal-de-sesion>\suelosar_iso`. Está en la carpeta temporal de la sesión; puede borrarse con una limpieza del sistema.
- Creada con robocopy, excluyendo `build/` (67 GB en el original), `.dart_tool/` (2,9 GB), `keys/`, `.vscode/`, `.idea/`, `.gradle/` y los archivos sensibles listados en la restricción 7.
- Tamaño resultante: 11 344 archivos, 1,87 GB. Verificado: ningún archivo sensible presente.
- `flutter pub get` completó sin errores. Flutter 3.47.2 (canal stable).
- Excepción registrada: en la primera corrida faltó `.vscode/launch.json`, que una prueba lee. Se copió **solo ese archivo** (sin `supabase.env.json`) y las dos pruebas afectadas pasaron.
- Dependencia externa observada: al compilar, el paquete `maplibre_native` descarga `maplibre-native-c-windows-x64-vulkan.tar.gz` desde GitHub. Es una lectura de un release público, no una escritura, pero queda registrada como dependencia de red de la compilación Windows.

---

## 3. Estado del código probado

- El árbol de trabajo tiene 21 cambios sin commit. Afectan a pruebas y código de cobertura:
  - Modificados: `test/widget_test.dart` (3 líneas), `test/multi_coverage_repository_test.dart` (17 → 19 casos), `lib/gis/gis_map_screen.dart`, `lib/gis/series_resolver.dart`, `lib/repositories/pdf_series_repository.dart`, `lib/screens/soil_maps_screen.dart`, entre otros.
  - Nuevos, sin commit: `test/pdf_series_name_resolution_test.dart`, `test/series_pdf_ambiguity_test.dart`, `test/unit_display_symbol_test.dart`, `lib/gis/unit_display_symbol.dart`.
- **Consecuencia:** la cobertura de "series" y "símbolos de unidad" depende de archivos que no están en `7388ea4`. Para validar un commit exacto hace falta una decisión del usuario sobre esos cambios (commit, stash o descarte). Esta fase no la toma.

---

## 4. Inventario de pruebas

| Grupo | Archivos | Casos (estáticos) | Estado en esta fase |
|---|---|---|---|
| `test/` (unitarias y de widgets) | 106 | 644 | 103 ejecutados en host, 3 excluidos (sección 6.2) |
| `integration_test/` (dispositivo o emulador) | 16 | 20 | No ejecutados. Requieren emulador o equipo |
| Total | 122 | 664 | |

Los 664 casos estáticos son `test()` y `testWidgets()` contados en el código. La corrida de host reportó 667 porque algunos casos se generan en bucles.

Subgrupos relevantes:

- **Pruebas de lectura estática** (leen archivos del repositorio y comprueban su contenido; no ejecutan el comportamiento): `analytics_verification_test` (19 lecturas), `supabase_pairing_migration_contract_test` (8 lecturas de SQL), `android_distribution_flavor_test` (Gradle), `windows_build_configuration_test` (CMake). Verifican texto, no el resultado de compilar o ejecutar.
- **Pruebas con red o servicio externo:** `windows_update_tls_live_test` (1 caso, TLS en vivo, desactivada salvo con `--dart-define`), `hosted_supabase_qa_test` (3, sondeo de salud), `sync_pg_harness_http_test` (2, requiere PostgreSQL local y variables `SUPABASE_URL`/`SUPABASE_PUBLISHABLE_KEY`), `supabase_sync_e2e_test` (emulador, `SUelosAR_SYNC_E2E_TEST`).
- **Pruebas que dependen de la plataforma:** `desktop_window_service_test`, `pmtiles_delivery_channel_test`, `gis_renderer_selection_test`, `windows_vulkan_fallback_notice_test`, `synchronization_screen_test`.
- **Código nativo sin pruebas:** `windows/runner/update_helper.cpp` (lógica de rollback, validación de rutas, confirmación con token). No hay pruebas C++ en el repositorio.

---

## 5. Matriz de cobertura de las 70 funcionalidades

**Clases** (una por funcionalidad; si varias aplican, se elige la primera en este orden):

1. `SIN_PRUEBAS`: no hay ninguna prueba relacionada, o la funcionalidad no está implementada.
2. `REQUIERE_SERVICIO_EXTERNO`: la afirmación central solo se puede comprobar contra un servicio real (Supabase, GitHub, Firebase, Google Play), y ninguna prueba local la reproduce de punta a punta.
3. `REQUIERE_VALIDACION_MANUAL`: la afirmación central depende de dispositivo, de toque, de hardware o de la apariencia visual.
4. `PRUEBAS_EXISTENTES`: hay pruebas relacionadas, pero son genéricas, indirectas o cubren una fracción mínima.
5. `COBERTURA_PARCIAL`: hay pruebas específicas que cubren algunos comportamientos definidos; faltan otros importantes.
6. `COBERTURA_COMPLETA`: las pruebas específicas cubren los comportamientos definidos por el nodo. **Pendiente de ejecución** en esta fase, salvo las que aparecen en la corrida de host de la sección 6.

Ninguna clase implica que la funcionalidad funcione. Ver sección 9 sobre el alcance de cada prueba.

| ID · Funcionalidad | Clase | Pruebas relacionadas (leídas) | Qué verifican realmente | Qué no cubren | Plataforma y dependencias |
|---|---|---|---|---|---|
| `gis-motor` · Motor cartográfico | `REQUIERE_VALIDACION_MANUAL` | soil_map_engine_test (3), gis_renderer_selection_test (4), maplibre_* (≈15 archivos), integration maplibre_*_smoke | Zoom anclado a la rueda, límites y proyección vacía; selección de motor por plataforma y fallback por lógica; datos de geometría, estilo y resaltado de MapLibre. | Paridad visual MapLibre vs flutter_map: ninguna prueba la compara. Dibujo real de polígonos en FlutterMap (lo hace GisMapScreen, sin prueba de salida). Nada corre en dispositivo. | different. Windows (Vulkan real) y Android (emulador). Binario nativo maplibre-native descargado de GitHub durante la compilación. |
| `gis-pmtiles` · PMTiles | `COBERTURA_PARCIAL` | gis_repository (widget_test), santa_fe_province_config_test (12), pmtiles_delivery_channel_test (3), pmtiles_delivery_status_check_test (3) | Lectura de polígonos y atributos desde PMTiles, decodificación de teselas una sola vez, LRU; decodificación real de teselas de Santa Fe; sesiones de entrega serializadas y reintento. | Integridad SHA-256 del archivo (ver infra-pmtiles). Carga de PMTiles en el mapa de dispositivo. | different. Host (VM Windows) para decodificación; Play Feature Delivery para Android (mockeado en pruebas). |
| `gis-poligonos` · Polígonos de suelos | `REQUIERE_VALIDACION_MANUAL` | maplibre_polygon_geometry_test, maplibre_polygon_style_test (grosor Android/Windows), maplibre_feature_selection_test (5), soil_map_engine_test | Cierre de anillos y validez de MultiPolygon; estilo de contorno fino; identidad de feature seleccionada. | Toque real sobre el polígono en dispositivo (smoke tests existen, no ejecutados). FlutterMap no implementa selección (hitTest devuelve null). | shared con ramas por motor. Android (emulador) y Windows (MapLibre real). |
| `gis-metadatos` · Metadatos de unidades | `COBERTURA_PARCIAL` | buenos_aires_feature_metadata_repository_test (4), cordoba_feature_metadata_repository_test (3), unit_display_symbol_test (5) | Unión por OBJECTID y SIMBC (Buenos Aires); lectura de metadatos de Córdoba; símbolos de unidad. | Coherencia entre los JSON de metadatos y los PMTiles de origen. Santa Fe no tiene prueba de metadatos en la evidencia del catálogo. | shared. Host. |
| `gis-capas` · Capas cartográficas | `COBERTURA_PARCIAL` | offline_reference_map_layer_math_test (1), maplibre_reference_basemap_test (8), province_boundary_visibility_test (4) | Reproyección de la capa de referencia desde caché; datos del mapa base de MapLibre; visibilidad de límites provinciales. | Activación y desactivación de capas en dispositivo; comportamiento sin conexión real. El catálogo no lista maplibre_reference_basemap.dart entre sus rutas. | shared. Host, y dispositivo para visibilidad real. |
| `gis-busqueda` · Búsqueda de localidades, unidades y series | `COBERTURA_PARCIAL` | widget_test: 'GIS map search returns the selected feature internally', 'includes and ranks unit symbols', 'groups results and orders series units', 'recenters on consecutive selections' | Resultados internos de búsqueda, ranking, agrupación por serie y recentrado. | Búsqueda de localidades en los datos reales de cada provincia; búsqueda desde el teclado en dispositivo. | shared. Host. |
| `gis-gps` · GPS y ubicación | `REQUIERE_VALIDACION_MANUAL` | widget_test: 'GPS centers without selecting the visible polygon', 'follow location setting centers the map', 'GPS accuracy remains meter-based'; gis_tool_modes_profile_test (perfil, sin aserción) | Centrado con ubicación simulada; precisión en metros visible según zoom; ajuste de seguir ubicación. | Ubicación real del receptor GPS, permisos del sistema, comportamiento con batería y en movimiento. Ninguna prueba usa hardware GPS. | shared. Requiere dispositivo Android y equipo Windows con ubicación. |
| `gis-mediciones` · Mediciones de distancia y superficie | `REQUIERE_VALIDACION_MANUAL` | measurement_math_test (2), measurement_label_placement_test, measurement_tag_pinch_test (9), maplibre_measurement_data_test (8), widget_test (≈10 casos de medición) | Fórmulas de distancia, perímetro y área sin cambios; ubicación de etiquetas; persistencia de color, visibilidad y edición; deshacer y limpiar. | Interacción táctil real (colocar vértices con el dedo, pinch). Precisión frente a una referencia externa. | shared. Android y Windows con toque real o ratón. |
| `gis-marcadores` · Marcadores personales | `COBERTURA_PARCIAL` | widget_test: 'personal markers screen searches and deletes in memory', 'GIS creates, persists, and opens a personal marker'; initial_history_sync_test (250 marcadores); persistent_sync_queue_stress_test (10 000 operaciones) | Alta, búsqueda, borrado y persistencia local; carga inicial y cola de sincronización con simulación. | Sincronización real con Supabase (solo supabase_sync_e2e, emulador, no ejecutado). Conflictos de marcadores editados en dos dispositivos. | shared. Host para lógica local; emulador y Supabase para sincronización. |
| `gis-favoritos` · Favoritos de unidades del mapa | `COBERTURA_PARCIAL` | widget_test: 'GIS bottom sheet toggles and persists a favorite feature', 'reports a favorite whose feature is unavailable'; favorite_system_separation_test (3) | Alternar y persistir favorito; aviso si la unidad ya no existe; migración de favoritos mixtos; los favoritos de PDF no cambian la colección GIS. | Sincronización de favoritos de unidad en dispositivo real (initial_history_sync_test lo cubre con simulación). | shared. Host. |
| `gis-lotes` · Análisis de lotes | `PRUEBAS_EXISTENTES` | widget_test: 'GIS invalidates parcel analysis when its polygon changes' (1) | Solo la invalidación del análisis cuando cambia el polígono. | Cálculo del análisis, resultado mostrado, exportación. No hay prueba de los valores calculados. | shared. Host. |
| `gis-export` · Exportación de mediciones | `COBERTURA_PARCIAL` | measurement_export_test (2) | GeoJSON como polígono WGS84 cerrado; campos del CSV. | Guardado y compartir archivo en Android y Windows (diálogos del sistema). Abrir el archivo en otra aplicación. | shared. Dispositivo para guardado y compartir. |
| `gis-cache` · Caché y rendimiento | `COBERTURA_PARCIAL` | gis_repository_lifecycle_test (1), gis_render_metrics_test (2), gis_render_performance_test (4), widget_test: 'rendered tile cache evicts LRU tiles' | Desalojo LRU de teselas, decodificación única, ciclo de vida del repositorio, métricas de render. | Uso de memoria en dispositivo, rendimiento real en equipos de gama baja. Las pruebas de rendimiento miden conteos, no tiempos de dispositivo. | shared. Host para lógica; dispositivo para rendimiento real. |
| `cartas-biblioteca` · Biblioteca de PDF | `COBERTURA_PARCIAL` | pdf_series_repository (widget_test: 'PDF series repository indexes and normalizes bundled PDFs'), soil_maps_list_performance_test (1) | Indexado y normalización de PDF incluidos; solo las filas visibles se construyen. | Que cada PDF del catálogo exista y abra. Apertura real en dispositivo. | shared. Host. |
| `cartas-catalogo` · Catálogo de cartas | `COBERTURA_PARCIAL` | widget_test: 'soil maps catalog uses the complete domain schema', 'older catalog records remain compatible', 'SoilMapRepository decodes catalog records'; soil_maps_screen_santa_fe_test (16) | Esquema completo del catálogo, compatibilidad con registros antiguos, presencia de entradas de Santa Fe y Córdoba. | Que todos los registros de soil_maps.json apunten a PDF existentes. Las pruebas no recorren el catálogo completo contra los archivos. | shared. Host. Nota: el catálogo lo marca no_probado; hay pruebas, pero no de integridad completa. |
| `cartas-buscador` · Buscador | `COBERTURA_PARCIAL` | soil_maps_screen_santa_fe_test: 'search combined with province filter'; widget_test: 'favorites search normalizes text and ranks matches' | Búsqueda combinada con filtro de provincia; normalización de texto y orden de resultados en favoritos. | Búsqueda en todo el catálogo (no solo Santa Fe); tiempo de respuesta en dispositivo. Nota: el catálogo lo marca no_probado, pero hay pruebas de búsqueda. | shared. Host. |
| `cartas-filtros` · Filtros por provincia | `COBERTURA_PARCIAL` | soil_maps_screen_santa_fe_test (16), soil_maps_catalog_scroll_profile_test (perfil), ui_responsive_audit_test | Filtro por provincia y combinación con búsqueda. | Filtros de Córdoba y de otras provincias en el mismo listado. | shared. Host. |
| `cartas-visor` · Visor PDF | `REQUIERE_VALIDACION_MANUAL` | pdf_viewer_screen_test (9), santa_fe_pdf_viewer_test (5, integración), soil_maps_screen_santa_fe_test (página inicial y final) | Controles de zoom; página inicial; apertura de cartas de Santa Fe en la página auditada. | Apertura real de PDF en dispositivo, zoom táctil, rendimiento con el archivo completo. santa_fe_pdf_viewer_test requiere emulador o equipo. | different. Android y Windows. |
| `cartas-series` · Resolución de series | `COBERTURA_COMPLETA` | cordoba_series_repository_test (24), santa_fe_series_repository_test (13), series_pdf_ambiguity_test (5), pdf_series_name_resolution_test (4), santa_fe_pdf_resolution_order_test (2) | 409 series de Córdoba y 213 de Santa Fe; rangos de páginas en el PDF de 833 páginas; ambigüedad de nombres; orden de resolución. | Verificación de las páginas contra el PDF real en el dispositivo. Los dos archivos de prueba nuevos no están en el commit (árbol de trabajo). | shared. Host. Pendiente de ejecución en la copia aislada. |
| `cartas-vinculacion` · Vinculación unidades ↔ documentos | `COBERTURA_PARCIAL` | cordoba_series_repository_test, santa_fe_pdf_resolution_order_test, santa_fe_province_config_test, series_pdf_ambiguity_test, cordoba_alpha_registration_test (1) | Relación entre series y páginas de cada provincia; registro de Córdoba en el mapa multi-cobertura. | Vinculación para Buenos Aires y las demás provincias. Coherencia entre vínculo del mapa y página del PDF en dispositivo. | shared. Host. |
| `cartas-favoritos` · Favoritos de cartas | `COBERTURA_COMPLETA` | favorite_system_separation_test (3), widget_test: 'favorites screen lists, returns, and removes favorites', 'main menu favorites open the saved PDF directly' | Listado, regreso y borrado de favoritos; apertura directa del PDF guardado; separación de favoritos de unidades y de PDF. | Persistencia tras reinicio de la aplicación en dispositivo. | shared. Host. |
| `cartas-faltante` · Documentación faltante | `SIN_PRUEBAS` | Ninguna. La funcionalidad figura como PENDIENTE en el catálogo. | Nada: no hay implementación que probar. | Todo. No debe validarse hasta que exista la implementación. | No aplica. |
| `ba-villarino` · Villarino y Patagones | `PRUEBAS_EXISTENTES` | multi_coverage_repository_test (menciona la cobertura), unit_display_symbol_test (símbolos) | Registro de la cobertura en el mapa multi-cobertura y símbolos de unidad. | Cartografía, PMTiles y series de Villarino y Patagones: no hay implementación completa (PENDIENTE). | Provincia de Buenos Aires. Sin validación posible hasta implementar. |
| `prov-sf` · Santa Fe | `COBERTURA_PARCIAL` | santa_fe_province_config_test (12), santa_fe_series_repository_test (13), santa_fe_pmtiles_delivery_test (1), santa_fe_pdf_resolution_order_test (2), soil_maps_screen_santa_fe_test (16) | Configuración de la provincia; decodificación real de teselas; 213 series; orden de resolución de PDF; apertura de cartas. | Descarga real del PMTiles de Santa Fe en dispositivo; cobertura completa de las 213 series contra los PDF. | different. Android (Play) y Windows (archivo). |
| `prov-cba` · Córdoba | `COBERTURA_PARCIAL` | cordoba_series_repository_test (24), cordoba_feature_metadata_repository_test (3), cordoba_alpha_registration_test (1) | 409 series; metadatos; registro en el mapa multi-cobertura. | Descarga y visualización del PMTiles de Córdoba en dispositivo (no hay prueba de entrega específica). Estado alfa en el catálogo. | different. Host para datos; dispositivo para descarga. |
| `prov-lp` · La Pampa | `SIN_PRUEBAS` | Ninguna. | Nada: INVESTIGAR, sin implementación. | Todo. | No aplica. |
| `prov-otras` · Otras provincias | `SIN_PRUEBAS` | Ninguna. | Nada: INVESTIGAR, sin implementación. | Todo. | No aplica. |
| `sync-supabase` · Supabase (esquema y RPC) | `REQUIERE_SERVICIO_EXTERNO` | supabase_pairing_migration_contract_test (5, lee el SQL como texto), supabase_device_pairing_backend_test (7), two_identity_supabase_adapter_contract_test (2), sync_pg_harness_http_test (2, requiere PostgreSQL local y variables), hosted_supabase_qa_test (3, sondeo de salud), hosted_qa_sync_config_test (6) | Firmas de RPC coinciden con el adaptador Dart; políticas RLS presentes en el texto; el proyecto de QA se bloquea si es producción; sondeo de salud. | Que el esquema esté aplicado en un proyecto real. Que las políticas RLS se comporten como el texto indica (el contrato solo lee SQL). Sin proyecto hospedado de QA disponible en esta fase. | shared. Supabase (QA alojado o PostgreSQL local con variables de entorno). Sin credenciales en esta fase. |
| `sync-identidad` · Identidad de dispositivo | `REQUIERE_SERVICIO_EXTERNO` | sync_identity_continuity_guard_test (6), sync_architecture_test (4), supabase_sync_e2e_test (emulador) | Bloqueo ante sesión ausente o identidad distinta; huella del UUID sin guardarlo; primera identidad anónima permitida. | Recuperación de sesión tras reinstalar la aplicación en dispositivo real; sesión real de Supabase Auth. | shared. Supabase Auth y emulador Android. |
| `sync-grupos` · Grupos de sincronización | `REQUIERE_SERVICIO_EXTERNO` | sync_coordinator_authorization_test (1: el arranque no autorizado deja la cola intacta) | Solo que un arranque no autorizado no toca la cola. | Creación, pertenencia y salida de grupos contra el servicio real. | shared. Supabase. |
| `sync-vinculacion` · Vinculación por código | `REQUIERE_SERVICIO_EXTERNO` | device_pairing_service_test (9), device_registration_gate_test (6), two_device_sync_simulation_test (2), synchronization_screen_test (9), supabase_device_pairing_backend_test (7), home_sync_navigation_test (6) | Invitación de un solo uso (concurrencia simulada); dos identidades aisladas que se vinculan, sincronizan y borran; pantalla de vinculación. | Vinculación real entre dos dispositivos físicos contra el servicio. La QA del 26/11/2026 usó emuladores y un simulador local, no el proyecto alojado. | shared. Dos dispositivos (o emuladores) y Supabase. |
| `sync-dispositivos` · Dispositivos asociados | `REQUIERE_SERVICIO_EXTERNO` | synchronization_screen_test (9), home_sync_navigation_test ('Home derives linked state from the current peer list'), device_pairing_service_test | Lista de pares y estado vinculado según la lista actual; pantalla de dispositivos. | Desvinculación real de un dispositivo y su efecto en el otro, contra el servicio. | shared. Dos dispositivos y Supabase. |
| `sync-datos` · Marcadores, mediciones y favoritos de unidad | `REQUIERE_SERVICIO_EXTERNO` | initial_history_sync_test (5), device_local_sync_preferences_test (5), two_device_sync_simulation_test (2), sync_engine_test (3) | Carga inicial de 250 marcadores, 80 mediciones y 35 favoritos; la versión más nueva gana (remoto y local); tombstones; medición remota fusionada sin perder visibilidad local. | Transferencia real con el servicio (los tests usan backend simulado). Conflictos reales entre dos dispositivos. | shared. Supabase y dos dispositivos. |
| `sync-cola` · Cola persistente y sincronización incremental | `REQUIERE_SERVICIO_EXTERNO` | persistent_sync_queue_stress_test (3, 10 000 operaciones), sync_engine_test (3), sync_phase3_test (4), serial_async_queue_test (4) | Cola persistente bajo carga; reintento; sondeo que sube cambios pendientes y fusiona el registro más nuevo; cola asíncrona sin sobrescritura obsoleta. | Sincronización incremental real tras corte de red o cierre de la aplicación en dispositivo. | shared. Host para la cola; Supabase y dispositivo para incremental. |
| `sync-conflictos` · Resolución de conflictos | `COBERTURA_PARCIAL` | initial_history_sync_test ('newer remote entity wins', 'newer local entity wins'), sync_phase3_test ('merges the newest remote record'), supabase_device_pairing_backend_test ('identity conflicts explain the safe next step') | Resolución por fecha de actualización en casos simples; mensaje de conflicto de identidad. | Estado SyncState.conflict y markAsConflicted no tienen implementación ni prueba. Conflictos de borrado frente a edición no están cubiertos. El conflicto de identidad no es un conflicto de datos. | shared. Host para la fusión; dos dispositivos para el caso real. |
| `sync-diagnostico` · Diagnóstico | `COBERTURA_PARCIAL` | synchronization_screen_test (9), supabase_device_pairing_backend_test (7) | Estados de la pantalla de sincronización y mensajes de diagnóstico. | Exportación del diagnóstico y su contenido real en dispositivo. | shared. Host. |
| `sync-no-verificado` · Datos que no se sincronizan | `COBERTURA_PARCIAL` | device_local_sync_preferences_test ('legacy remote settings cannot change local preferences'; lista synchronizedEntityTypes), sync_architecture_test | Configuración no sincronizada; lista explícita de tipos sincronizados. | Favoritos de PDF que no suben (no hay prueba de payload). Confirmación de que no se envían datos privados en red. | shared. Host. |
| `sync-arranque` · Compuertas de arranque de sincronización | `COBERTURA_COMPLETA` | device_registration_gate_test (6), authenticated_session_gate_test (8), sync_coordinator_authorization_test (1) | Reglas de compuerta antes de sincronizar: registro del dispositivo y sesión autenticada. | Comportamiento con una sesión real expirada en dispositivo. | shared. Host (lógica con fakes). |
| `sync-migracion` · Migración de datos locales e historial inicial | `COBERTURA_PARCIAL` | initial_history_sync_test (5), sync_architecture_test (4), two_device_sync_simulation_test (2) | Solo sube lo que falta en el remoto; no sobrescribe la versión más nueva; migración de favoritos mixtos. | Migración desde una instalación 1.7.x real con datos reales. | shared. Host; dispositivo para migración real. |
| `app-inicio` · Inicio | `COBERTURA_PARCIAL` | home_personal_markers_navigation_test (1), home_sync_navigation_test (6), ui_responsive_audit_test, windows_update_status_indicator_test (17) | Navegación desde marcadores; estado de sincronización en Inicio; indicador de actualización de Windows. | Disposición real en dispositivo; toque; orden visual con otras pantallas. | different. Host para lógica y disposición simulada; dispositivo para el resto. |
| `app-navegacion` · Navegación | `COBERTURA_PARCIAL` | responsive_desktop_shell_test (3), home_sync_navigation_test (6), gis_render_performance_test | Puntos de quiebre responsivos; panel flotante de escritorio; navegación de sincronización. | Navegación real con botón Atrás de Android y gestos. | shared. Host y dispositivo. |
| `app-gis` · Pantalla GIS | `COBERTURA_PARCIAL` | widget_test (≈30 casos GIS), gis_*_profile_test (perfiles), maplibre_*_smoke_test (dispositivo) | Medición, marcadores, búsqueda, favoritos, caché y encuadre dentro de la pantalla GIS. | Flujo completo en dispositivo con datos reales de cada provincia; rendimiento de la pantalla con gama baja. | different. Host y dispositivo. |
| `app-config` · Configuración | `COBERTURA_PARCIAL` | widget_test: 'reduce animations setting persists and restores'; province_cartography_manager_test (6), app_rebuild_performance_test (1) | Persistencia de la preferencia de animaciones; estados de descarga por provincia; reconstrucción limitada. | Cambio de preferencias en dispositivo y su efecto tras reinicio. | shared. Host. |
| `app-almacenamiento` · Almacenamiento | `PRUEBAS_EXISTENTES` | province_cartography_manager_test (6): estado de módulos descargados y progreso | Estados de descarga y de módulos instalados. | Cálculo del espacio ocupado, borrado de datos y liberación de espacio. No hay pruebas de esas acciones. | shared. Host. |
| `app-descarga` · Descarga por provincia | `REQUIERE_SERVICIO_EXTERNO` | pmtiles_delivery_channel_test (3), pmtiles_delivery_debug_mode_test (integración), buenos_aires_pmtiles_delivery_test (2), santa_fe_pmtiles_delivery_test (1), province_download_map_overlay_test (35) | Entrega serializada; reintento; caída del servicio de Play; flujo de depuración; disponibilidad fuera de Android. | Descarga real desde Play Feature Delivery en dispositivo. Descarga real en Windows desde su origen. | android (Play) y Windows. Requiere Google Play y acceso de red. |
| `app-accesibilidad` · Accesibilidad | `REQUIERE_VALIDACION_MANUAL` | ui_responsive_audit_test (28, texto ampliado y teclado), app_rebuild_performance_test, widget_test | Disposición con texto ampliado en teléfono estrecho; teclado sin desbordes; ubicación de controles superiores. | Lector de pantalla (TalkBack, Narrador): no hay pruebas de semántica. Contraste medido. Tamaño real de los objetivos táctiles en dispositivo. | shared. Android con TalkBack y Windows con Narrador. |
| `app-notificaciones` · Avisos dentro de la app | `COBERTURA_COMPLETA` | app_notification_lifecycle_test (1), widgets/update_feedback_notification_test (6) | Aviso que termina al desmontar su superposición; mensajes de actualización. | Notificaciones del sistema (fuera de alcance del nodo, que es in-app). | shared. Host. |
| `app-reporte` · Reporte de problemas por correo | `REQUIERE_VALIDACION_MANUAL` | Ninguna específica. Menciones en province_cartography_manager_test y ui_responsive_audit_test sin validar el flujo. | Nada del flujo de envío. | Creación del correo, cliente de correo del sistema y contenido enviado. Requiere dispositivo y cuenta del usuario, que no se usa en pruebas. | unverified (Android y Windows). Requiere aplicación de correo. |
| `infra-prefs` · Preferencias locales (SharedPreferences) | `COBERTURA_PARCIAL` | device_local_sync_preferences_test (5), sync_phase3_test (4), province_download_map_overlay_test (35) | Lectura y escritura de preferencias locales y de sincronización. | Recuperación tras borrado o corrupción del almacén. | shared. Host. |
| `infra-metadatos` · Metadatos JSON | `COBERTURA_PARCIAL` | buenos_aires_feature_metadata_repository_test (4), cordoba_feature_metadata_repository_test (3), soil_maps_screen_santa_fe_test | Lectura de metadatos de Buenos Aires y Córdoba; catálogo de Santa Fe. | Validez de todos los JSON contra el origen. El catálogo lo marca no_probado sin evidencia de prueba enlazada. | shared. Host. |
| `infra-pmtiles` · Archivos PMTiles e integridad SHA-256 | `COBERTURA_PARCIAL` | pmtiles_delivery_channel_test (3), pmtiles_delivery_status_check_test (3), gis_repository_lifecycle_test (versión por hash) | Estado de entrega; versión asociada al hash en el repositorio de ciclo de vida. | Verificación del SHA-256 de un archivo descargado (corrupto o alterado). No hay prueba de ese caso. Esta es la brecha principal de integridad. | different. Host para la lógica; dispositivo y red para descarga real. |
| `infra-cache` · Cachés | `COBERTURA_PARCIAL` | 63 archivos que tocan caché (incluye pruebas de pmtiles, gis_render y listas) | Desalojo, reutilización y cálculo de rutas de caché de teselas. | Limpieza de caché desde la interfaz (no hay prueba). Consumo real en disco. | shared. Host. |
| `dist-android` · Android (APK/AAB) | `COBERTURA_PARCIAL` | android_distribution_flavor_test (2: flavors de Gradle y Play Feature Delivery, lectura estática) | Configuración de flavors y entrega dinámica en los archivos de Gradle. | Compilación de APK/AAB firmado (requiere key.properties y keystore, que no se copian). Instalación en dispositivo. | android. Requiere material de firma local del usuario. |
| `dist-play` · Google Play Feature Delivery | `REQUIERE_SERVICIO_EXTERNO` | android_distribution_flavor_test (2), pmtiles_delivery_launch_config_test (2) | Configuración de módulos y modo de depuración. | Entrega real de módulos desde Google Play. Requiere cuenta y pista de prueba. | android. Google Play. |
| `dist-inno` · Instalador Inno Setup | `REQUIERE_VALIDACION_MANUAL` | windows_build_configuration_test (1: Release con MapLibre y definiciones de Supabase) | Definiciones de compilación; no el instalador. | Generación del instalador, instalación, desinstalación y accesos. Ninguna prueba ejecuta Inno Setup. | windows. Requiere compilador Inno Setup y equipo Windows. |
| `dist-updater` · Actualizador de Windows | `REQUIERE_SERVICIO_EXTERNO` | windows_update_service_test (44, HTTP simulado), windows_update_staging_configuration_test (1), windows_update_tls_live_test (1, desactivada por defecto) | Comparación de versiones; selección del instalador; verificación SHA-256; rechazo de hosts no aprobados; cancelación; lanzamiento solo con instalador verificado. | Descarga real desde GitHub (solo la prueba TLS, desactivada). Instalación real en Windows. Rollback nativo (ver dist-rollback). | windows. GitHub Releases (red pública). |
| `dist-github` · GitHub Releases | `REQUIERE_SERVICIO_EXTERNO` | windows_update_service_test (44, HTTP simulado) | Metadatos de release, checksum sidecar, rechazo de hosts del repositorio de código. | Respuesta real de la API de GitHub en el momento de la prueba. | windows. GitHub (red pública). |
| `dist-diferenciales` · Paquetes diferenciales | `COBERTURA_PARCIAL` | windows_differential_update_test (9), windows_differential_zip_preflight_test (8): rutas, tamaños, zip bomb, enlaces simbólicos | Validación de rutas y tamaños; preflight del ZIP; preparación exacta de inventario; rechazo de hash incorrecto. | Herramienta tool/build_windows_differential_package.dart (no tiene prueba). Aplicación del paquete en la copia instalada (lo hace el asistente nativo, sin prueba). | windows. Host para Dart; el asistente nativo solo se verifica manualmente. |
| `dist-rollback` · Validación y rollback | `SIN_PRUEBAS` | Ninguna. No hay pruebas de update_helper.cpp (CopyToRollback, RestoreJournal) ni en test/ ni en integration_test/. | Nada automático. Los registros de rollback solo aparecen en un documento de QA de 16/11/2026, no en pruebas repetibles. | Restauración tras un fallo de instalación, diario de rollback, rutas rechazadas y registro de errores. | windows. Requiere equipo Windows y compilación del asistente C++ (CMake). |
| `dist-manifiesto` · Manifiesto de instalación de Windows | `COBERTURA_COMPLETA` | windows_installation_manifest_test (8): inventario con SHA-256, escritura atómica, esquema, migración a 1.8.1, recuperación de Setup | Inventario real, verificación de bytes instalados, rechazo de esquemas y rutas inseguras, migración y recuperación completa. | Instalación real del manifiesto en un equipo Windows con la versión anterior. | windows. Host. |
| `dist-indicador` · Indicador y avisos de actualización de Windows | `COBERTURA_COMPLETA` | windows_update_indicator_controller_test (25), windows_update_status_indicator_test (17), windows_update_success_dialog_test (6), install_popup_test (2), ui_text_test (2) | Estados del indicador, textos sin versiones ni build en los avisos, bloqueo de instalación automática hasta validar el ciclo de vida. | Apariencia real en pantalla de Windows (revisión visual manual recomendada). | windows. Host. |
| `an-firebase` · Firebase Analytics y Crashlytics | `REQUIERE_SERVICIO_EXTERNO` | analytics_verification_test (6, lectura de código: lista de privacidad, Firebase tras la frontera, manejadores fatales) | Lista de eventos permitidos y manejadores de errores configurados. Lectura estática del código. | Recepción real de eventos en la consola de Firebase. Crashlytics real con un fallo provocado. | android, iOS y macOS (Windows desactivado). Requiere google-services.json y proyecto de Firebase. |
| `an-windows` · Métricas de instalaciones Windows | `REQUIERE_SERVICIO_EXTERNO` | windows_install_analytics_service_test (6): ID aleatorio, una vez por día, reintento, tiempo de espera, peticiones concurrentes | Que las peticiones se emiten una vez por día, se reintentan y se cancelan por tiempo. | Recepción real en el endpoint de métricas. No se envían datos en pruebas. | windows. Endpoint de métricas (servicio externo). |
| `an-eventos` · Eventos | `COBERTURA_PARCIAL` | analytics_verification_test (6), windows_install_analytics_service_test (6) | Eventos permitidos; eventos de apertura de la aplicación. | Eventos reales de Android (Firebase) y su aparición en la consola. | different. Host y servicio externo. |
| `and-interfaz` · Interfaz y experiencia móvil | `REQUIERE_VALIDACION_MANUAL` | ui_responsive_audit_test (28), responsive_desktop_shell_test (3), home_sync_navigation_test (6), gis_render_performance_test | Diseños a 375 y 390 px, teclado de Android, posición de la lista de marcadores. | Toque real, gestos, rotación real y lectura de pantalla. Requisito del proyecto: no declarar probada la interacción táctil sin dispositivo. | android. Dispositivo o emulador. |
| `and-limites` · Limitaciones de la versión Android | `COBERTURA_PARCIAL` | pmtiles_delivery_debug_mode_test, android_distribution_flavor_test, buenos_aires_pmtiles_delivery_test, pmtiles_delivery_status_check_test, province_cartography_manager_test, province_download_map_overlay_test | Comportamientos diferenciados de Android en entrega y flavors. | Que cada limitación documentada se reproduce en dispositivo. | android. Host y dispositivo. |
| `win-interfaz` · Interfaz de escritorio | `COBERTURA_PARCIAL` | desktop_window_service_test (1: pantalla completa conserva el estado maximizado), responsive_desktop_shell_test (3), ui_responsive_audit_test | Estado de ventana maximizada; panel de escritorio; disposición. | Comportamiento real de ventana, arrastre y escalado en Windows. | windows. Host y equipo Windows. |
| `win-selector` · Selección del motor GIS | `REQUIERE_VALIDACION_MANUAL` | gis_renderer_selection_test (4): MapLibre con prueba Vulkan válida; FlutterMap sin contexto Vulkan; Android sin prueba de escritorio; FlutterMap si MapLibre está desactivado | Lógica de selección con sonda inyectada. | La sonda real de Vulkan en hardware real. El documento de 2026 registra un fallo en vkCreateInstance en una máquina virtual. | windows. Requiere GPU real con Vulkan. |
| `win-fallback` · Fallback gráfico a flutter_map | `REQUIERE_VALIDACION_MANUAL` | windows_vulkan_fallback_notice_test (11): aviso sin Vulkan, persistencia, reinicio, una sola vez por proceso; mapa en FlutterMap en pruebas de integración | Aviso informativo, persistencia de 'Entendido' y no duplicación del aviso; no se muestra en Android. | Que el mapa sea utilizable en FlutterMap en un equipo sin Vulkan real. | windows. Equipo sin Vulkan o con Vulkan desactivado. |
| `win-recursos` · Recursos incluidos en el paquete | `COBERTURA_PARCIAL` | windows_build_configuration_test (1), pmtiles_delivery_channel_test (ruta de archivo en Windows) | Definiciones de compilación y ruta de archivo de PMTiles en Windows. | Contenido real del paquete instalado (PMTiles copiados por CMake). No hay prueba del árbol del paquete. | windows. Compilación Release con CMake. |

**Nota sobre la asociación de pruebas.** La asociación se hizo por imports directos del archivo de prueba hacia el archivo de implementación, y se corrigió a mano con la lectura de cada prueba. Donde el catálogo lista rutas incompletas o archivos que no importan la implementación, se anotó en la columna "Qué no cubren".

---

## 6. Ejecución en esta fase

### 6.1 Suite de host en la copia aislada

| Corrida | Archivos | Casos | Resultado |
|---|---|---|---|
| 1 | 103 | 667 | 2 fallos: `pmtiles_delivery_launch_config_test`, 2 casos. Causa: `.vscode/launch.json` no estaba en la copia (artefacto de mi aislamiento, no un fallo del código). Además el reporte mostró `multi_coverage_repository_test` con contador de fallo, sin mensaje de error. |
| 1b | 2 archivos | 21 | Aislado, con `launch.json` copiado: **todos pasan** (`pmtiles_delivery_launch_config_test` y `multi_coverage_repository_test`). |
| 2 (final) | 103 | 667 | **Todos pasan.** 0 fallos. |

- `multi_coverage_repository_test` no se reprodujo en la corrida 1b ni en la corrida 2. Queda registrado como **fallo intermitente sin causa identificada**. Hay que investigarlo antes de dar la suite por estable, porque podría deberse al orden o a la ejecución en paralelo de Flutter.
- Logs: `<carpeta-temporal-de-sesion>\host_tests_run2.log` (corrida final), `host_tests.log` (corrida 1), `rerun_2files.log` (corrida 1b).
- Plataforma: Windows como host (las pruebas de widgets corren en la máquina virtual de Dart del host). **No es Android ni Windows con GPU.**

### 6.2 Pruebas excluidas de la corrida de host

| Archivo | Motivo | Cómo ejecutarla (decisión del usuario) |
|---|---|---|
| `windows_update_tls_live_test.dart` | Llama a un endpoint público de GitHub en vivo; desactivada por defecto. | Requiere autorización: toca un servicio externo aunque sea de lectura. |
| `sync_pg_harness_http_test.dart` | Requiere PostgreSQL local (15.x) y variables de entorno. | Viable en local si el usuario confirma la instalación; no se verificó. |
| `hosted_supabase_qa_test.dart` | Sondeo a un proyecto alojado de QA. | Requiere autorización y el proyecto de QA. No se usaron credenciales. |

---

## 7. Pruebas que Claude puede ejecutar sin intervención

Sin dispositivo ni servicio externo, y en la copia aislada:

- **Suite de host completa** (ya ejecutada, sección 6.1).
- `flutter analyze` en la copia (análisis estático). No se ejecutó en esta fase.
- Validadores de Atlas: `node --check` y `node scripts/validate-catalog.mjs` (verificados sin cambios en el catálogo, sección 14).
- Repetición de la suite después de que el usuario decida qué hacer con los 21 cambios, para tener un resultado sobre un commit limpio.

Con autorización del usuario (toca un servicio externo o un entorno local que no está verificado):

- `sync_pg_harness_http_test` con PostgreSQL local.
- `windows_update_tls_live_test` (red pública).
- `hosted_supabase_qa_test` (proyecto de QA).

---

## 8. Pruebas que requieren emulador o dispositivo

**Emulador Android** (no verificado en esta fase; la QA del 26/11/2026 usó `emulator-5554` y `emulator-5556`):

| Prueba | Por qué requiere emulador | Prioridad |
|---|---|---|
| `maplibre_android_selection_smoke_test` | Toque sobre un polígono PMTiles offline en Android | Alta |
| `maplibre_gg12_selection_smoke_test` | Selección de una unidad GG12 en el archivo nativo | Alta |
| `maplibre_locality_zoom_recovery_test` | Localidades en 32 zonas de zoom y desplazamiento | Media |
| `maplibre_lifecycle_camera_profile_test`, `gis_*_profile_test` | Perfiles de rendimiento y ciclo de vida (no tienen aserciones de rendimiento) | Baja |
| `pmtiles_delivery_debug_mode_test` | Flujo de entrega de PMTiles en modo depuración | Alta |
| `santa_fe_pdf_viewer_test` (5 casos) | Apertura de cartas en la página auditada | Alta |
| `map_navigation_smoke_test` | Apertura del mapa desde el botón de inicio | Media |
| `supabase_sync_e2e_test` | Sincronización real de marcadores y tombstones contra Supabase | Requiere autorización (servicio externo) |

**Windows físico** (con GPU y Vulkan real):

- Selección de motor en hardware (`win-selector`): la lógica está probada, la sonda real no.
- Fallback a flutter_map en un equipo sin Vulkan (`win-fallback`).
- Render de MapLibre y paridad visual (`gis-motor`).
- Instalador Inno Setup (`dist-inno`): generación, instalación y desinstalación.
- Actualizador y rollback (`dist-updater`, `dist-rollback`): instalar una versión anterior, actualizar, forzar un fallo y comprobar la restauración. **Requiere una máquina virtual o un equipo de prueba, no el equipo de trabajo**, porque reemplaza la instalación.

---

## 9. Diseño de pruebas funcionales

### 9.1 Pruebas para las áreas críticas

Formato: precondiciones, pasos, resultado esperado, evidencia a capturar, plataforma. Ninguna se ejecutó.

| ID | Área | Precondiciones | Pasos | Resultado esperado | Evidencia | Plataforma |
|---|---|---|---|---|---|---|
| T-01 | Carga y visualización del mapa | Provincia con PMTiles instalado; GPS desactivado | Abrir GIS desde Inicio; esperar la carga; desplazar y hacer zoom | El mapa aparece con los polígonos de la provincia y el encuadre inicial sin errores | Captura, log de la aplicación, tiempo de carga | Android (emulador), Windows |
| T-02 | Paridad MapLibre vs flutter_map | Mismo PMTiles; misma vista (provincia y zoom); motor forzado en cada corrida | Abrir la vista con MapLibre; repetir con FlutterMap; comparar | Mismo número de polígonos visibles, mismas etiquetas, mismo resaltado de provincia y mediciones guardadas | Dos capturas con la misma escala, lista de unidades visibles | Windows |
| T-03 | Selección de polígono | Mapa cargado; unidad conocida en la vista | Tocar el centro de un polígono; esperar la hoja de detalle | Se selecciona esa unidad (no la vecina) y se muestra su nombre | Captura, identificador de la unidad | Android, Windows |
| T-04 | Consulta de información de suelo | Unidad seleccionada | Leer la hoja de detalle; comparar SIMBC y OBJECTID con `buenos_aires_feature_metadata.json` | Los atributos coinciden con el JSON | Captura y valores comparados | Host (datos) y dispositivo |
| T-05 | Vinculación unidad ↔ carta PDF | Unidad con serie vinculada en Santa Fe | Desde la unidad, abrir la carta | El PDF abre en la página auditada (p. ej., RAF en su página de inicio) | Captura de la página y número de página | Android, Windows |
| T-06 | Operación sin conexión | PMTiles y PDF ya descargados; modo avión | Abrir el mapa, cambiar de provincia, abrir una carta | Todo funciona. Si falta un archivo, el mensaje explica qué falta | Captura en modo avión | Android (dispositivo real) |
| T-07 | Descarga de PMTiles e integridad SHA-256 | Conexión; provincia no descargada | Descargar; comparar el SHA-256 con el manifiesto; alterar un byte de una copia de prueba y reintentar | La descarga coincide con el hash. **La copia alterada debe rechazarse.** Hoy no hay prueba del rechazo. | Hash calculado, mensaje de error | Android (Play) y Windows |
| T-08 | Sincronización de marcadores | Dos dispositivos vinculados; Supabase de QA autorizado | Crear un marcador en A; verlo en B; borrarlo en A; verificar el tombstone en B | El marcador aparece y desaparece en B tras sincronizar | Captura en ambos dispositivos y registro del servicio | Android y Windows |
| T-09 | Conflicto de edición offline | Dos dispositivos vinculados; sin conexión | Editar el mismo marcador en A y B; reconectar | Gana la versión con `updatedAt` más reciente, sin pérdida silenciosa. **No hay aviso de conflicto implementado; el resultado debe documentarse como LWW.** | Ambas capturas y valores finales | Android y Windows |
| T-10 | Exportaciones | Mediciones guardadas | Exportar GeoJSON y CSV; abrirlos en una aplicación externa | GeoJSON con polígono cerrado en WGS84; CSV con los campos esperados | Archivos adjuntos a la evidencia | Android y Windows |
| T-11 | Avisos dentro de la app | Actualización disponible (staging) | Abrir la app; cerrar el aviso; reabrir | El aviso aparece una vez y no vuelve a aparecer tras cerrarlo | Captura antes y después | Windows |
| T-12 | Actualizador de Windows | Máquina virtual con 1.7.x; servidor de staging autorizado | Buscar actualización; descargar; verificar SHA-256; instalar; confirmar la versión al reiniciar | La versión nueva se confirma con el marcador de éxito | Log del asistente, captura de la versión | Windows (máquina virtual) |
| T-13 | Rollback de Windows | Máquina virtual; instalación que se fuerza a fallar | Forzar el fallo de instalación; revisar el diario de rollback; abrir la app | La versión anterior queda restaurada y la app abre. **No hay prueba automática de este caso.** | Log del diario, captura de la versión | Windows (máquina virtual) |
| T-14 | Accesibilidad | App en Android con TalkBack; Windows con Narrador | Recorrer las pantallas principales; ampliar el texto al 200 % | Cada control tiene nombre legible, el texto no se corta y el contraste cumple lo indicado en el proyecto | Grabación del lector, captura ampliada | Android y Windows |
| T-15 | Analítica | Proyecto de Firebase de prueba autorizado | Abrir la app; revisar DebugView | Solo llegan los eventos de la lista de privacidad | Captura de DebugView | Android (Firebase), Windows (endpoint de métricas) |

### 9.2 Diferencias entre el catálogo y las pruebas

Solo se registran; no se cambió ningún estado.

- `cartas-buscador` y `cartas-catalogo` están en `no_probado`, pero hay pruebas que cubren búsqueda con filtro de provincia (16 casos en `soil_maps_screen_santa_fe_test`) y compatibilidad del catálogo. La clase es `COBERTURA_PARCIAL`.
- `infra-metadatos` está en `no_probado`, pero hay pruebas de lectura de metadatos de Buenos Aires y Córdoba.
- `dist-rollback` está en `PARCIAL`, pero no tiene ninguna prueba en el repositorio. Su clase es `SIN_PRUEBAS`.
- `dist-updater`: la evidencia del catálogo apunta a `lib/services/windows_update_service_io.dart`, que no importan las pruebas. Las pruebas importan `windows_update_service.dart`, que exporta la implementación de forma condicional. La asociación es correcta por la exportación, no por import directo.
- `gis-capas`: el catálogo no lista `lib/gis/engine/maplibre_reference_basemap.dart`, que es el archivo que sí prueban `maplibre_reference_basemap_test`.
- `sync-conflictos` está en `PARCIAL`. La clase coincide: la fusión simple está probada y el estado de conflicto no existe.

---

## 10. Riesgos y dependencias

| Riesgo o dependencia | Efecto | Mitigación propuesta |
|---|---|---|
| 21 cambios sin commit en SuelosAR | La cobertura se refiere al árbol, no a un commit | Decidir commit, stash o descarte antes de validar |
| Fallo intermitente de `multi_coverage_repository_test` | La suite puede no ser estable | Investigar con repetición y ejecución secuencial |
| Sin prueba de integridad SHA-256 de PMTiles | Un archivo alterado podría usarse | Crear la prueba (T-07) antes de validar la descarga |
| Sin prueba de rollback de Windows | Una instalación fallida podría dejar la app sin versión funcional | Diseñar la prueba en máquina virtual (T-13) |
| Conflictos sin estado implementado | La resolución no es visible para el usuario | Documentar LWW; decidir si se implementa `markAsConflicted` |
| Supabase: esquema y RLS solo verificados como texto | La RLS real podría no coincidir con el contrato | Ejecutar `sync_pg_harness_http_test` con PostgreSQL local (requiere autorización) |
| Proyecto de QA alojado | No hay proyecto de QA autorizado en esta fase | El usuario debe indicar cuál usar y autorizarlo |
| MapLibre: binario nativo desde GitHub | La compilación depende de red y de la disponibilidad del release | Fijar la versión; registrar el hash del binario descargado |
| Vulkan real | La máquina virtual falló en `vkCreateInstance` según la documentación previa | Probar en equipo físico con GPU |
| Material de firma (keystore, `key.properties`) | No se copió; la compilación firmada no se puede reproducir en la copia | El usuario ejecuta la compilación firmada en su equipo |
| `build/` de 67 GB en el original | Compilar en el original ocupa espacio y escribe en el repositorio | Compilar solo en copias |
| Pruebas de accesibilidad inexistentes | No se puede afirmar nada sobre lectores de pantalla | Pruebas manuales (T-14) |
| Firebase, Google Play y GitHub | Dependen de cuentas y endpoints reales | Ejecutar solo con autorización y en entornos de prueba |

---

## 11. Plan de ejecución ordenado

Orden por prioridad y dependencias. Cada paso indica quién lo ejecuta.

| Paso | Qué | Quién | Requisito | Estado |
|---|---|---|---|---|
| 1 | Suite de host en copia aislada | Claude | Copia sin secretos | **Hecho** (667/667) |
| 2 | Repetir la suite sobre un commit limpio | Claude | Decisión del usuario sobre los 21 cambios | Pendiente |
| 3 | Investigar el fallo intermitente de `multi_coverage_repository_test` | Claude | Paso 2 | Pendiente |
| 4 | `flutter analyze` en la copia | Claude | Ninguno | Pendiente |
| 5 | Crear las pruebas de integridad SHA-256 y de rechazo de archivo alterado | Claude (escribe en la copia, no en el original) | **Autorización**: el cambio se haría en SuelosAR | Pendiente |
| 6 | `sync_pg_harness_http_test` con PostgreSQL local | Claude | Confirmar PostgreSQL local y autorizar | Pendiente |
| 7 | Pruebas de emulador (sección 8, prioridad alta) | Claude con emulador | Emulador disponible; verificar con `flutter emulators` | Pendiente |
| 8 | Pruebas de Supabase alojado y `windows_update_tls_live_test` | Usuario decide | **Autorización explícita**: servicio externo | Pendiente |
| 9 | Pruebas de Windows físico (selector, fallback, render, paridad) | Usuario | Equipo con GPU | Pendiente |
| 10 | Instalador, actualizador y rollback en máquina virtual | Usuario (Claude guía) | Máquina virtual de prueba | Pendiente |
| 11 | Pruebas manuales de toque, TalkBack, GPS, compartir, Play y Firebase | Usuario | Dispositivo físico | Pendiente |
| 12 | Registrar resultados en Atlas | Claude | Resultados reales y autorización para cambiar estados | Pendiente |

---

## 12. Propuesta de registro en Atlas

Un registro por ejecución, separado por plataforma. Los campos son los del pedido:

| Campo | Contenido |
|---|---|
| `resultado` | `aprobado`, `fallido`, `no_ejecutado` o `bloqueado` (con motivo) |
| `fecha` | Fecha de ejecución (ISO 8601) |
| `commit` | Hash exacto del commit probado y, si hay cambios sin commit, el número de cambios y su hash de estado |
| `plataforma` | `android` o `windows` (o `host`, para la suite de Dart en el equipo) |
| `prueba` | Ruta del archivo de prueba o nombre del caso |
| `evidencia` | Ruta del log o de la captura, dentro de la copia o del equipo del usuario |
| `errores` | Texto exacto del error, si lo hubo |

Propuesta de dónde guardarlo: un bloque `validationRuns` por nodo en `data/atlas_catalog.json`, separado de `dimensions` y de `status`. **Esta fase no implementa el bloque.** Requiere un cambio en `scripts/validate-catalog.mjs` y en `assets/atlas.js`, y debe autorizarse en la fase siguiente.

---

## 13. Archivos de Atlas que harían falta en una fase posterior

| Archivo | Cambio previsto | Restricción |
|---|---|---|
| `data/atlas_catalog.json` | Bloque `validationRuns` por nodo; corregir `paths` incompletos (sección 9.2) | Solo con resultados reales y autorización para estados |
| `scripts/validate-catalog.mjs` | Validar el bloque nuevo (campos obligatorios, plataforma separada) | `node --check` y validación sin errores |
| `assets/atlas.js` | Mostrar los registros de ejecución en la ficha, separados por Android y Windows | Sin `innerHTML` con datos |
| `assets/atlas.css` | Estilos de la lista de ejecuciones, con tokens de `:root` | Contraste y 44 px en móvil |
| `docs/ATLAS_ARCHITECTURE.md` y `docs/ATLAS_MAINTENANCE.md` | Documentar el bloque y el procedimiento de registro | Ninguna |

No se toca `data/generated/*`.

---

## 14. Verificación al cerrar la fase

- **SuelosAR:** `git status --porcelain` ordenado es idéntico a la línea base (21 entradas). Rama `beta`, HEAD `7388ea4`.
- **Catálogo de Atlas:** sin cambios en esta fase. Los estados de las funcionalidades son los de la Fase 2c (VALIDACION_PENDIENTE 56, PARCIAL 8, EN_DESARROLLO 1, PENDIENTE 3, INVESTIGAR 2).
- **Validador:** `node scripts/validate-catalog.mjs` sin errores ni advertencias (ver resultado en el informe de cierre).
- **Archivos creados en esta fase:** solo este documento y los archivos de trabajo en la carpeta temporal de la sesión. Ninguno en SuelosAR.

---

## 15. Decisiones pendientes del usuario

1. Qué hacer con los 21 cambios sin commit de SuelosAR antes de validar un commit (commit, stash o descarte).
2. Si se autoriza `sync_pg_harness_http_test` con PostgreSQL local.
3. Qué proyecto de QA de Supabase usar, si se autoriza la prueba alojada, y si se autoriza el sondeo TLS a GitHub.
4. Si se autoriza crear las pruebas de SHA-256 y de rechazo de archivo alterado en la copia, y después llevarlas al repositorio.
5. Disponibilidad de un emulador Android y de una máquina virtual Windows para el actualizador.
