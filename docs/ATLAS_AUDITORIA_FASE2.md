# Auditoría Fase 2 del catálogo de SuelosAR Atlas

Fecha de la auditoría: 2026-12-16. Código auditado: SuelosAR, rama `beta`, HEAD `7388ea4`. Todo en solo lectura sobre SuelosAR: no se modificó el repositorio, no se hicieron commits, no se cambiaron ramas ni versiones, y no se ejecutó Flutter.

Esta auditoría reemplaza la propuesta de [ATLAS_AUDITORIA_ESTADOS.md](ATLAS_AUDITORIA_ESTADOS.md), que no se había aplicado.

> **Nota (Fase 2c):** las cifras y listas de estado de este documento son el registro de la Fase 2. Después se separaron implementación y validación, y se corrigieron siete estados. El estado vigente, con las cifras y los motivos, está en [ATLAS_AUDITORIA_FASE2B.md](ATLAS_AUDITORIA_FASE2B.md). Hoy hay 8 PARCIAL y 56 VALIDACION_PENDIENTE en lugar de 11 y 53.

## 1. Resumen

- **Nodos auditados:** los 96 del catálogo original: 82 hojas (una por una) y 14 nodos estructurales.
- **Cambios:** 13 estados corregidos, 3 nombres aclarados, 7 funcionalidades nuevas agregadas, 1 duplicado eliminado.
- **Catálogo final:** 102 nodos. 88 hojas: 70 funcionalidades, 11 herramientas y 7 elementos de estructura. Además, 14 nodos estructurales.
- **Ninguna funcionalidad queda en IMPLEMENTADO.** Hay ejecuciones documentadas de sincronización y del actualizador de Windows, pero en emuladores, en una VM o en un snapshot de la rama `main`. Ninguna corresponde a la rama `beta` auditada ni a producción. Por eso no cumplen el criterio de IMPLEMENTADO.

## 2. Fuentes y método

1. **Código de SuelosAR** (lectura, búsqueda de rutas y de contenido): `lib/` (171 archivos Dart), `android/`, `windows/`, `assets/`, `pubspec.yaml`, `supabase/migrations/`, `tool/`, `docker/`.
2. **Inventario existente** `docs/INVENTARIO_FUNCIONAMIENTO_SUELOSAR.md`, usado como guía y no como prueba. Cada afirmación se verificó en el código; donde el inventario y el código no coincidían, se usó el código.
3. **Documentos de QA de SuelosAR** (`docs/*QA*`, `SUPABASE_*`, `WINDOWS_GIS_*`, `maplibre_native_alpha_acceptance_20261104.md`). Son la única fuente de ejecuciones y validaciones registradas. Cada uno tiene fecha, rama y commit propios.
4. **Pruebas:** existen 106 archivos `*_test.dart` en `test/` y 16 en `integration_test/`. Se listan por funcionalidad. **No se ejecutaron.** Ejecutar `flutter test` escribe `build/` y `.dart_tool/` dentro de SuelosAR, lo que incumple la regla de no modificar ese repositorio.

Cada hoja del catálogo distingue cinco niveles de evidencia en su campo `evidence`:

| Nivel | Qué significa |
|---|---|
| Implementación encontrada | Archivos del código que implementan la funcionalidad (`paths`, `platforms.evidence`). |
| Prueba automatizada existe | Archivo de prueba que cubre el comportamiento. **No se ejecutó en esta auditoría.** |
| Prueba ejecutada | Solo si un documento de QA la registra con fecha, rama y commit. |
| Validación funcional | Uso real de la función en emulador, VM o dispositivo, según QA documentado. |
| Validación en producción | Ninguna. No hay telemetría ni registros de despliegue en el repositorio. |

## 3. Criterios de estado aplicados

- **IMPLEMENTADO:** comportamiento verificado en un registro concreto (ejecución documentada o validación funcional), para el código actual. Existir una clase, un widget o una prueba no alcanza.
- **PARCIAL:** falta un componente identificado o hay un fallo documentado sin corregir.
- **VALIDACION_PENDIENTE:** hay implementación y no hay evidencia suficiente del comportamiento. No hay faltantes identificados.
- **EN_DESARROLLO:** trabajo iniciado y no terminado.
- **PENDIENTE:** no implementado. Hay una decisión o un plan documentado.
- **INVESTIGAR:** falta información y no hay forma de establecer el estado con el código ni con la documentación.

Un nodo con `kind` distinto de `funcionalidad` no cuenta en las tarjetas. Las herramientas son QA, build, datos o benchmarks. Las estructuras son carpetas o listas de seguimiento.

## 4. Cifras antes y después

Las tarjetas de estado cuentan solo funcionalidades.

| Estado | Antes (82 hojas) | Después (70 funcionalidades) |
|---|---:|---:|
| Implementado | 5 | 0 |
| Parcial | 15 | 11 |
| En desarrollo | 2 | 1 |
| Pendiente | 4 | 3 |
| Investigar | 7 | 2 |
| Validación pendiente | 49 | 53 |

Explicación de la diferencia en el conteo:

- De las 5 hojas IMPLEMENTADO, 3 eran estructura (`infra-estructura`, `dev-ramas`, `dev-docs`), no funcionalidades. Las otras 2 (`app-navegacion`, `infra-prefs`) se bajaron a VALIDACION_PENDIENTE.
- Las 5 listas `pend-*` y los nodos `dev-*` contaban como funcionalidades. Ahora son estructura o herramientas.
- `pend-desarrollo` se eliminó porque duplicaba `dist-diferenciales`.

**Por alcance de plataforma (funcionalidades, cada una una sola vez):** compartidas 36, solo Android 6, solo Windows 12, distintas en cada plataforma 10, sin verificar 5, sin alcance de plataforma 1. Total 70.

**Herramientas (11):** `app-rendimiento`, `infra-generacion`, `infra-indices`, `dev-scripts`, `dev-docker`, `dev-tests`, `dev-integration`, `dev-analyze`, `dev-bench`, `dev-deuda`, `dev-qa`.

**Estructura (7):** `infra-estructura`, `dev-ramas`, `dev-docs`, `pend-trabajo`, `pend-problemas`, `pend-investigar`, `pend-ideas`.

**Nodos estructurales (14):** raíz, las 12 ramas principales y el agrupador «Buenos Aires». No tienen estado en las tarjetas.

No se calcularon porcentajes de avance, de acuerdo con las reglas de Atlas.

## 5. Cambios de estado

| Nodo | Antes | Después | Motivo y evidencia |
|---|---|---|---|
| `app-navegacion` | IMPLEMENTADO | VALIDACION_PENDIENTE | Las rutas existen en `lib/app/app_routes.dart`, pero no hay una ejecución registrada para la rama beta. |
| `infra-prefs` | IMPLEMENTADO | VALIDACION_PENDIENTE | Claves de SharedPreferences en `lib/services/settings_service.dart` y `lib/sync/sync_storage_keys.dart`. La prueba `device_local_sync_preferences_test.dart` no se ejecutó. |
| `app-accesibilidad` | INVESTIGAR | VALIDACION_PENDIENTE | Hay implementación parcial: preferencia de reducir animaciones y etiquetas semánticas en 17 archivos de `lib/`. No hay auditoría de accesibilidad. |
| `sync-no-verificado` | INVESTIGAR | PENDIENTE | Verificado en código: los favoritos de cartas y las preferencias no se sincronizan (ver sección 8). Queda pendiente una decisión. Renombrado a «Datos que no se sincronizan». |
| `sync-vinculacion` | VALIDACION_PENDIENTE | PARCIAL | La QA validó la vinculación con un simulador local y emuladores Android. Falta validar contra Supabase hospedado y en Windows. |
| `dist-inno` | VALIDACION_PENDIENTE | PARCIAL | Instalación silenciosa del candidato probada en VM (QA 16/11/2026). Faltan firma Authenticode, conservación de datos y la regeneración del manifiesto. |
| `dist-rollback` | VALIDACION_PENDIENTE | PARCIAL | Existe el mecanismo de copia previa y restauración en `windows/runner/update_helper.cpp`. La QA registró un intento de rollback fallido y no hay validación posterior. |
| `cartas-favoritos` | PARCIAL | VALIDACION_PENDIENTE | Funciona en local. No sincronizarlos no es un faltante, porque la decisión está pendiente (ver sección 7). |
| `cartas-catalogo` | PARCIAL | VALIDACION_PENDIENTE | 386 entradas con su PDF verificado. Los campos vacíos corresponden a `cartas-faltante` (ver sección 7). |
| `gis-cache` | PARCIAL | VALIDACION_PENDIENTE | Código de caché y métricas presente. No hay un faltante identificado; falta medir el rendimiento. |
| `dist-play` | PARCIAL | VALIDACION_PENDIENTE | Los tres módulos de entrega están declarados en `android/settings.gradle.kts` y `pubspec.yaml`. Falta verificarlos en dispositivo. |
| `dev-scripts` | PARCIAL | VALIDACION_PENDIENTE | Scripts presentes. Sin faltante identificado. |
| `dev-bench` | PARCIAL | VALIDACION_PENDIENTE | Benchmark presente como entrada standalone. Sin faltante identificado. |

Sin cambio de estado, con cambios de contenido: `gis-export` (ahora «Exportación de mediciones»; el código exporta mediciones, no lotes), `gis-favoritos` (ahora «Favoritos de unidades del mapa», para distinguirlos de los favoritos de cartas), `dist-github` (se agregó la ruta de la consulta a la API de releases), `dev-docker` (se corrigió el pendiente: `docker/input` no tiene insumos de Córdoba).

## 6. Clasificaciones corregidas

- **No eran funcionalidades:** `infra-estructura`, `dev-ramas`, `dev-docs` (estructura); `pend-trabajo`, `pend-problemas`, `pend-investigar`, `pend-ideas` (estructura); `dev-scripts`, `dev-docker`, `dev-tests`, `dev-integration`, `dev-analyze`, `dev-bench`, `dev-deuda`, `infra-generacion`, `infra-indices`, `app-rendimiento` (herramientas).
- **Duplicado eliminado:** `pend-desarrollo` (EN_DESARROLLO) repetía `dist-diferenciales` y no estaba referenciado en ningún otro lugar del catálogo.
- **IMPLEMENTADO sin ejecución registrada:** `app-navegacion`, `infra-prefs`.
- **Sin validación y con fallo documentado sin corregir:** `dist-rollback` (estaba en VALIDACION_PENDIENTE).

## 7. Funcionalidades terminadas que estaban en PARCIAL

- `cartas-favoritos`: los favoritos de cartas se guardan y se leen localmente (`lib/repositories/pdf_soil_sheet_favorites_repository.dart`). No sincronizarlos no es un faltante, porque no hay decisión tomada (`pend-trabajo`).
- `cartas-catalogo`: el catálogo tiene 386 entradas y sus PDF existen en `assets/pdfs`. Los campos `memory` y `map` vacíos son el trabajo de `cartas-faltante`, que sigue en PENDIENTE.
- **Caso límite, se mantiene en PARCIAL:** `cartas-vinculacion`. La vinculación es solo por nombre de serie, y eso está documentado como limitación en `lib/gis/series_resolver.dart`. Si la limitación se considera aceptable, el estado debería pasar a VALIDACION_PENDIENTE.

## 8. Funcionalidades implementadas que estaban en INVESTIGAR

- `app-accesibilidad`: el código tiene implementación parcial (preferencia de reducir animaciones, etiquetas semánticas). Pasa a VALIDACION_PENDIENTE.
- `sync-no-verificado`: la pregunta «¿las preferencias se sincronizan con la nube?» tiene respuesta en el código. `AppSettingsSyncRecord` (`lib/models/app_settings_sync_record.dart`) no lo referencia ningún otro archivo, y `SyncEntityType` (`lib/sync/sync_operation.dart`) no incluye `settings` en su tabla de fusión. Los favoritos de cartas (`PdfSoilSheetFavorite`) tampoco aparecen en `SyncEntityType`. Pasa a PENDIENTE.
- **Siguen en INVESTIGAR, con motivo:** `prov-lp` (La Pampa) y `prov-otras`. No hay implementación en `lib/` ni en `assets/` más allá de una referencia de límites en `assets/maps/agronomic_reference_map_cordoba.json`, y no hay un plan documentado. Con esa información, el estado no se puede establecer.

## 9. Funcionalidades que faltaban en Atlas

Se agregaron 7 nodos; las 6 funcionalidades aparecen en su rama:

| Id | Título | Rama | Alcance | Estado |
|---|---|---|---|---|
| `sync-arranque` | Compuertas de arranque de sincronización | Sincronización | compartida | VALIDACION_PENDIENTE |
| `sync-migracion` | Migración de datos locales e historial inicial | Sincronización | compartida | VALIDACION_PENDIENTE |
| `app-notificaciones` | Avisos dentro de la app | Aplicación | compartida | VALIDACION_PENDIENTE |
| `app-reporte` | Reporte de problemas por correo | Aplicación | sin verificar | VALIDACION_PENDIENTE |
| `dist-manifiesto` | Manifiesto de instalación de Windows | Distribución | solo Windows | VALIDACION_PENDIENTE |
| `dist-indicador` | Indicador y avisos de actualización de Windows | Distribución | solo Windows | VALIDACION_PENDIENTE |

Además, `dev-qa` (herramienta) agrupa los puntos de entrada `lib/sync_qa_main.dart`, `lib/sync_hosted_qa_main.dart` y `lib/sync_hosted_qa_sync_main.dart`.

## 10. Android frente a Windows

| Alcance | Funcionalidades | Ejemplos |
|---|---:|---|
| Compartida (núcleo) | 36 | Mapa de polígonos, búsqueda, mediciones, sincronización, cartas. |
| Solo Android | 6 | `app-descarga`, `dist-android`, `dist-play`, `and-interfaz`, `and-limites`, `an-firebase`. |
| Solo Windows | 12 | `dist-inno`, `dist-updater`, `dist-github`, `dist-diferenciales`, `dist-rollback`, `dist-manifiesto`, `dist-indicador`, `an-windows`, `win-interfaz`, `win-selector`, `win-fallback`, `win-recursos`. |
| Distinta en cada plataforma | 10 | `gis-motor`, `gis-pmtiles`, `cartas-visor`, `prov-sf`, `prov-cba`, `infra-pmtiles`, `app-inicio`, `app-gis`, `app-config`, `an-eventos`. |
| Sin verificar | 5 | `ba-villarino`, `prov-lp`, `prov-otras`, `app-accesibilidad`, `app-reporte`. |
| Sin alcance de plataforma | 1 | `cartas-faltante`. |

Diferencias documentadas en el código:

- **MapLibre (`gis-motor`):** Android usa MapLibre siempre que está habilitado. Windows lo usa solo si la sonda de Vulkan (`lib/gis/engine/gis_renderer_selection.dart`) responde; si falla, cae a flutter_map. La QA de Hyper-V (rama `main`, commit `7a8ba41`) mostró que la inicialización de Vulkan falló; la corrección está implementada, con QA pendiente.
- **PMTiles (`gis-pmtiles`, `infra-pmtiles`):** Android descarga Santa Fe, Buenos Aires y Córdoba bajo demanda (módulos de Play Feature Delivery). Windows los incluye en el paquete (`windows/CMakeLists.txt`).
- **Firebase (`an-firebase`):** activo en Android, iOS y macOS. Desactivado en Windows y Linux (`lib/analytics/firebase_analytics_service.dart`).
- **Analítica de Windows (`an-windows`):** envía a un endpoint propio. El contenido del envío no se verificó.
- **Configuración (`app-config`):** la sección de mapas provinciales solo aparece en Android.

## 11. Funcionalidades que siguen pendientes

- **PENDIENTE (3):** `cartas-faltante` (memorias y mapas de las cartas), `ba-villarino` (2.816 polígonos candidatos fuera del repositorio), `sync-no-verificado` (decisión sobre sincronizar favoritos de cartas y preferencias).
- **INVESTIGAR (2):** `prov-lp`, `prov-otras`.
- **EN_DESARROLLO (1):** `dist-diferenciales`.
- **PARCIAL (11):** `gis-motor`, `cartas-vinculacion`, `prov-sf`, `prov-cba`, `sync-supabase`, `sync-vinculacion`, `infra-metadatos`, `infra-pmtiles`, `dist-inno`, `dist-updater`, `dist-rollback`. (`dev-docker`, también PARCIAL, es herramienta y no cuenta en las tarjetas.)
- **VALIDACION_PENDIENTE (53):** el resto de las funcionalidades con implementación y sin validación suficiente. La lista completa está en el catálogo.

## 12. Hallazgos del código y de la QA

- **Sincronización:** solo se sincronizan marcadores, mediciones y favoritos de unidad. Las preferencias y los favoritos de cartas quedan fuera.
- **Vinculación:** la QA del 26-27/11/2026 usó un simulador local de Auth y PostgREST, no Supabase de producción. El Xiaomi solo confirmó el endpoint de salud de Auth.
- **Actualizador de Windows:** el documento de QA final dice «NO LISTA PARA PUBLICAR». Faltan el delta desde la interfaz, la validación de red, la UI con UAC, la persistencia de datos y el rollback de extremo a extremo.
- **Helper de Windows:** implementa copia previa y `RestoreJournal` (`windows/runner/update_helper.cpp`), pero no hay validación del rollback.
- **Diferencia de rama y de versión:** las QA de Windows se hicieron sobre la rama `main` (commit `7a8ba41`, build `1.8.2+27`). El HEAD auditado es `beta` (`7388ea4`, `pubspec.yaml` `1.8.1+35`). Por eso las validaciones no se trasladan directamente al código auditado.
- **`SoilMetadataService`** (`lib/services/soil_metadata_service.dart`) no tiene llamadas fuera de su propio archivo. Confirma el inventario: `soil_metadata.json` no lo usa ninguna pantalla.
- **Escala de Buenos Aires:** la app la declara 1:50.000 (`province_config.dart`). El código no la verifica y ningún documento lo confirma.

## 13. Qué no se pudo verificar

- Ninguna prueba se ejecutó en esta auditoría. Todas las menciones de «prueba automatizada» son de existencia.
- No hay validación en dispositivo ni en Windows real en esta auditoría. Las validaciones que aparecen son las de los documentos de QA, con sus fechas y ramas.
- No hay validación en producción: ni Supabase de producción, ni distribución real, ni telemetría.
- No se verificó el contenido del envío de métricas de Windows, ni si la release `1.8.2+27` se publicó.

## 14. Archivos modificados

- `data/atlas_catalog.json`: estados, nombres, descripciones, rutas, pendientes, evidencia por nodo (`evidence`), tipo de nodo (`kind`), 7 nodos nuevos, 1 duplicado eliminado, `project.lastAudit`.
- `assets/atlas.js`: las tarjetas cuentan solo funcionalidades; el texto «Cómo se cuenta» muestra el desglose por alcance y las herramientas y estructura que quedan fuera.
- `scripts/validate-catalog.mjs`: valida el campo `kind`.
- `docs/ATLAS_ARCHITECTURE.md` y `docs/ATLAS_MAINTENANCE.md`: documentan `kind` y el criterio de PARCIAL.
- `docs/ATLAS_AUDITORIA_FASE2.md`: este documento (nuevo).
- `docs/ATLAS_AUDITORIA_ESTADOS.md`: nota de que fue reemplazado por esta auditoría.

No se modificaron `data/generated/repo_status.json` ni el repositorio SuelosAR. Las estadísticas se calculan en la página a partir del catálogo, así que no hace falta regenerarlas.
