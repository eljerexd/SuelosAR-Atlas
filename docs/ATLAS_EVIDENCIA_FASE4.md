# Fase 4 — Pruebas faltantes en entorno aislado

Fecha de ejecución: 2026-12-16.

**Referencia de todas las pruebas:** SuelosAR, rama `beta`, HEAD `7388ea4`, versión `1.8.1+35`. Estado del árbol de trabajo del repositorio original: 21 entradas, huella `62e46de4d7ac07bb` (igual a la línea base de la Fase 3). Los archivos nuevos de esta fase existen **solo en la copia aislada**, no en el original.

Copia aislada: `<carpeta-temporal-de-sesion>\suelosar_iso` (carpeta temporal de la sesión; puede borrarse con una limpieza del sistema).

Esta fase no hizo commits, pushes, cambios de versión ni de ramas, no modificó SuelosAR original, no tocó servicios externos y **no cambió ningún estado de funcionalidad del catálogo**. Que una prueba pase no valida la funcionalidad: las validaciones que siguen pendientes están en la sección 6.

---

## 1. Pruebas creadas

| Archivo (copia aislada) | Huella SHA-256 (16 primeros) | Funcionalidades asociadas |
|---|---|---|
| `test/services/pmtiles_integrity_test.dart` | `8de3c8fb1c875c37` | `infra-pmtiles`, `gis-pmtiles`, `dist-manifiesto` |
| `test/gis/soil_engine_parity_contract_test.dart` | `edaa6f63c694f738` | `gis-motor` |
| `test/accessibility/pdf_viewer_controls_a11y_test.dart` | `06ba35e395475b4d` | `cartas-visor`, `app-accesibilidad` |
| `tool/native_tests/rollback_harness.cpp` | `3c461ddadb707765` | `dist-rollback` |

---

## 2. Resultados de ejecución

| Prueba | Archivo | Funcionalidad | Comportamiento esperado | Resultado obtenido | Plataforma | Notas |
|---|---|---|---|---|---|---|
| Companion coincide con el archivo | `pmtiles_integrity_test` | `infra-pmtiles` | El `.sha256` de cada PMTiles de origen es el SHA-256 de sus bytes | **Pasa** (3 de 3: `santa_fe_soil_polygons`, `cordoba_soil_polygons`, `soil_polygons`) | Host (Windows) | Artefacto de origen, no verificación en tiempo de ejecución |
| Formato del companion | `pmtiles_integrity_test` | `infra-pmtiles` | Un único hash de 64 caracteres hexadecimales en minúsculas | **Pasa** | Host | |
| Instalación Windows: se acepta sin alteración | `pmtiles_integrity_test` | `dist-manifiesto` | El verificador acepta un PMTiles sin cambios en `data/flutter_assets/…` y en `data/santa_fe_pmtiles/…` | **Pasa** (2 rutas) | Host | Clasificación `pmtiles` confirmada |
| Rechazo de un byte alterado | `pmtiles_integrity_test` | `dist-manifiesto` | El verificador rechaza el archivo | **Pasa** (2 rutas) | Host | Ver mutación, sección 3 |
| Rechazo por tamaño distinto | `pmtiles_integrity_test` | `dist-manifiesto` | Rechazo | **Pasa** (2 rutas) | Host | |
| Rechazo de PMTiles ausente | `pmtiles_integrity_test` | `dist-manifiesto` | Rechazo | **Pasa** (2 rutas) | Host | |
| Rechazo de hash cambiado en el manifiesto | `pmtiles_integrity_test` | `dist-manifiesto` | Rechazo | **Pasa** (2 rutas) | Host | |
| Hash mal formado invalida el manifiesto | `pmtiles_integrity_test` | `dist-manifiesto` | `isValidManifest` = falso y `verifyManagedInventory` = falso | **Pasa** | Host | |
| Contrato: ambos motores implementan `SoilMapEngine` | `soil_engine_parity_contract_test` | `gis-motor` | Las dos clases implementan la interfaz | **Pasa** | Host | Solo contrato, no paridad visual |
| Bandera `rendersSoilPolygonsInternally` | `soil_engine_parity_contract_test` | `gis-motor` | MapLibre = verdadero; FlutterMap = falso | **Pasa** | Host | Divide los dos caminos de dibujo |
| `hitTestSoilFeature` en FlutterMap | `soil_engine_parity_contract_test` | `gis-motor` | Devuelve `null` (contrato actual) | **Pasa** | Host | Documenta una diferencia, no la aprueba |
| Escritorio: botones de zoom con nombre semántico | `pdf_viewer_controls_a11y_test` | `cartas-visor` | Cada botón expone su nombre en `label` o `tooltip` | **Pasa** | Windows (prueba de widgets) | No se sabe qué anuncia cada lector |
| Móvil 375×812: IconButton ≥ 44 px | `pdf_viewer_controls_a11y_test` | `app-accesibilidad` | Cada IconButton mide al menos 44 px | **Omitida**: el visor en Android no tiene IconButton (zoom por pellizco). La regla no aplica aquí. | Android (prueba de widgets) | No es aprobación |
| Escritorio 1366×768: tamaño de zoom | `pdf_viewer_controls_a11y_test` | `cartas-visor` | Solo informe | **Informe**: 40 × 40 px en los tres botones | Windows | La regla de 44 px es de móvil |
| Rollback: vector SHA-256 | `rollback_harness.cpp` | `dist-rollback` | `Sha256File("abc")` = `ba7816bf…15ad` | **Pasa** | Windows (MSVC 14.51) | |
| Rollback: restauración completa | `rollback_harness.cpp` | `dist-rollback` | Restaura `app.txt`, borra `added.txt`, restaura el manifiesto y escribe `rolled-back` | **Pasa** | Windows | |
| Rollback: copia de seguridad alterada | `rollback_harness.cpp` | `dist-rollback` | Devuelve falso, no sobrescribe, no marca `rolled-back` | **Pasa** | Windows | Ver mutación, sección 3 |
| Rollback: ruta que sale de la instalación | `rollback_harness.cpp` | `dist-rollback` | Devuelve falso, no crea archivos fuera, no marca `rolled-back` | **Pasa** | Windows | Ver hallazgo F4 |
| Rollback: bandera de diario inválida | `rollback_harness.cpp` | `dist-rollback` | Devuelve falso y no toca el archivo | **Pasa** | Windows | |
| Rollback: inventario previo ausente | `rollback_harness.cpp` | `dist-rollback` | Devuelve falso y no marca `rolled-back` | **Pasa** | Windows | Ver hallazgo F4 |
| Rollback: hash del manifiesto anterior incorrecto | `rollback_harness.cpp` | `dist-rollback` | Devuelve falso y no marca `rolled-back` | **Pasa** | Windows | |

**Totales:**
- Arnés nativo: 18 comprobaciones, 18 pasan, 0 fallan (`<carpeta-temporal-de-sesion>\fase4_rollback.log`).
- Pruebas nuevas de Dart: 21 casos aprobados, 1 omitido (`fase4_pmtiles.log`, `fase4_parity.log`, `fase4_a11y.log`).
- **Suite de host completa en la copia aislada:** 106 archivos, **687 casos aprobados, 0 fallidos, 1 omitido** (`fase4_host_full.log`). Incluye los 103 archivos de la Fase 3 más los 3 nuevos. Excluidos: `windows_update_tls_live_test`, `sync_pg_harness_http_test` y `hosted_supabase_qa_test` (requieren red, PostgreSQL local o proyecto alojado, sin autorizar).
- En esta corrida no reapareció el fallo intermitente de `multi_coverage_repository_test` que se observó en la Fase 3.

---

## 3. Verificación de que las pruebas detectan fallos (mutaciones en la copia)

Las mutaciones se hicieron en la copia aislada y se restauraron después. Se comprobó que el archivo restaurado es idéntico al original.

| Mutación | Qué se desactivó | Resultado |
|---|---|---|
| Verificador de manifiesto (`windows_installation_manifest.dart`) | La comparación de hash de cada archivo gestionado | **4 casos fallan**: byte alterado y hash cambiado, en ambas rutas. La prueba detecta la pérdida de protección. |
| Rollback (`update_helper.cpp`), solo la verificación de la copia de seguridad | `backup_hash != expected` | **No detectado**: `CopyFileAtomicVerified` rechaza igualmente la copia y el archivo no se sobrescribe. La protección funciona, pero el control individual no tiene prueba propia. |
| Rollback, ambas verificaciones | La verificación de la copia de seguridad y la de `CopyFileAtomicVerified` | **Detectado**: falla la prueba de copia alterada (línea 142, el archivo instalado se sobrescribe). |

---

## 4. Paridad MapLibre vs flutter_map (investigación)

Hallazgos del código (no hay prueba automatizada de paridad visual):

- Los dos motores **no comparten** la canalización de polígonos. MapLibre lee el PMTiles como fuente nativa (`GisNativeMapSource`). FlutterMap decodifica las teselas en Dart y dibuja los polígonos con `_buildRenderedPolygons` dentro de `GisMapScreen`.
- `normalizeMapLibrePolygonGeometry` (`lib/gis/engine/maplibre_polygon_geometry.dart`) **no tiene ningún llamador en producción**. Sus pruebas (`maplibre_polygon_geometry_test`) validan código que la app no ejecuta (ver F3).
- `FlutterMapEngine` no resuelve la selección por toque (`hitTestSoilFeature` devuelve `null`). La selección vive en `GisMapScreen`.

Comportamientos comparables, con el alcance que permite cada entorno:

| Comportamiento | ¿Automatizable sin dispositivo? | Cómo comparar |
|---|---|---|
| Mismo conjunto de unidades visibles en una vista | No | Contar las unidades visibles en cada motor para la misma vista y PMTiles |
| Selección por toque: mismo identificador | No | Tocar el mismo punto en ambos motores y comparar el identificador |
| Resaltado de provincia | Parcial | Los anillos de entrada son los mismos; el dibujo, no |
| Mediciones guardadas | Parcial | Igual que el resaltado |
| Encuadre y límites | Sí, parcialmente | Ya cubierto por `soil_map_engine_test` (3 casos) |
| Captura visual lado a lado | No | Dos capturas con la misma escala y vista (validación manual) |

---

## 5. Rollback del actualizador de Windows: diseño y resultados

Se probó `RestoreJournal` (la función de restauración) con el código real de `update_helper.cpp`, compilado con MSVC desde Visual Studio 18 Community (`cl` 14.51.36231) y enlazado con `bcrypt`, `advapi32`, `shell32`, `user32`, `version` y `ole32`. El arnés incluye el `.cpp` sin modificarlo y renombra `wWinMain` para evitar conflicto.

Casos cubiertos: éxito completo; copia de seguridad alterada; ruta que sale de la instalación; bandera de diario inválida; inventario previo ausente; hash del manifiesto anterior incorrecto; vector conocido de SHA-256.

Casos que siguen sin prueba:
- Fallo de disco a mitad de la restauración (`CopyFileAtomicVerified` con `MoveFileExW` fallido).
- Recuperación al arrancar después de un corte (`RunDifferentialRecovery`).
- Instalación real del actualizador (Inno Setup, reemplazo del ejecutable en uso). Requiere una máquina virtual.

---

## 6. Accesibilidad: pruebas necesarias

Medición en el código: 14 `Semantics(`, 17 `semanticLabel`, 69 `tooltip:`, 0 `MergeSemantics`, 0 `excludeSemantics`. En `test/`, ninguna prueba usa `getSemantics`, `SemanticsHandle` ni `bySemanticsLabel`. Los tests localizan controles con `byTooltip` (124 usos), pero eso no verifica el árbol de semántica.

Pruebas que faltan (no implementadas salvo la del visor PDF):

1. Etiquetas semánticas de los controles principales: Inicio, GIS (medición, capas, búsqueda), cartas (buscador, filtros), sincronización. Automatizable en host con `getSemantics`.
2. Tamaño de objetivos táctiles ≥ 44 px en móvil, en todas las pantallas (no solo en el visor). Automatizable en host con `tester.getSize`.
3. Texto ampliado al 200 % sin desbordes (hay pruebas con `textScaler` en 6 lugares, pero no cubren todas las pantallas).
4. Anuncio real de lectores de pantalla (TalkBack, Narrador): **manual**.
5. Contraste de colores en pantalla real: **manual** (no se puede medir con widgets).

---

## 7. Hallazgos

| ID | Hallazgo | Impacto | Estado |
|---|---|---|---|
| F1 | En Android, los PMTiles provinciales se entregan por Play Feature Delivery y **la app no calcula ni compara su SHA-256**. La única verificación por bytes de PMTiles es la del manifiesto de Windows. | Un archivo alterado en la entrega de Play no se detecta en la app. | Abierto. Decisión del usuario: depender de Play o agregar verificación. |
| F2 | El `.sha256` de los tres PMTiles de origen **coincide** con sus archivos (verificado). | Los artefactos de origen son consistentes. | Confirmado. |
| F3 | `normalizeMapLibrePolygonGeometry` no tiene llamadores en producción, pero tiene pruebas. | La evidencia de `gis-poligonos` apunta a código que la app no usa. | Abierto. Corregir la evidencia del catálogo en una fase posterior. |
| F4 | En `RestoreJournal`, una entrada inválida del diario **no detiene** la restauración: las entradas válidas se aplican y la función devuelve falso. Con inventario previo ausente, los archivos ya se restauraron antes de fallar. En ambos casos no se escribe `rolled-back`. | El rollback puede dejar la instalación en un estado mixto. Observado en el arnés: `app.txt` quedó con el contenido anterior tras devolver falso. | Abierto. Requiere decisión sobre si el rollback debe ser todo o nada. |
| F5 | El control del hash de la copia de seguridad no tiene prueba propia (lo cubre también `CopyFileAtomicVerified`). | Redundancia no probada por separado. | Informativo. |
| F6 | Botones de zoom de escritorio: 40 × 40 px. | La regla de 44 px del proyecto es de móvil, así que no es una violación clara. Si se quiere cumplirla también en escritorio con puntero táctil, hay que decidirlo. | Decisión del usuario. |
| F7 | El nombre de los botones de zoom está en `tooltip` y `label` queda vacío. | No se puede comprobar qué anuncia cada lector. | Manual. |
| F8 | Fallo intermitente de `multi_coverage_repository_test` (Fase 3). | No se reprodujo en tres corridas (aislada, completa de la Fase 3 y completa de esta fase). | Sin causa identificada. |

---

## 8. Atlas: corrección de la vista del mapa en Edge

Problema reportado: al hacer zoom, el mapa se ve de baja calidad en Edge; al arrastrar, se marca el texto como si se estuviera copiando.

Causas y cambios (en `assets/atlas.css` y `assets/atlas.js`; no se tocó el catálogo):

- **Calidad:** `.world` tenía `will-change: transform`, así que el navegador fijaba la capa a la escala inicial y estiraba el texto al hacer zoom. Se quitó esa propiedad. El zoom sigue siendo por `transform`, pero Chromium lo vuelve a rasterizar a la escala nueva.
- **Selección:** el lienzo del mapa no bloqueaba la selección de texto. Se agregó `user-select: none` (con prefijo `-webkit-`), `-webkit-user-drag: none` y `::selection` transparente sobre `.viewport`, que incluye los controles del mapa. En JavaScript se previenen `selectstart` y `dragstart` dentro del mapa, y se limpia la selección al empezar un arrastre.

Verificación: en la vista previa de Chromium, el arrastre no deja texto seleccionado (`getSelection()` vacío), `will-change` quedó en `auto` y el zoom se aplica (escala 1,24 tras cinco pasos). El validador de Atlas da 0 errores y 0 advertencias.

**Pendiente:** no pude probar en Edge; la vista previa es Chromium. Hay que confirmar en Edge la nitidez al acercar y la ausencia de selección al arrastrar.

---

## 9. Pruebas que siguen requiriendo intervención manual

| Prueba | Por qué es manual |
|---|---|
| Paridad visual MapLibre vs flutter_map (T-02 de la Fase 3) | Requiere ver los dos motores en un equipo Windows con GPU |
| Selección por toque en Android y Windows | Requiere dispositivo |
| Anuncio de lectores de pantalla (TalkBack, Narrador) | Requiere el lector activo |
| Nitidez del zoom y ausencia de selección en Edge (sección 8) | Requiere Edge |
| Rollback real con instalación previa (T-13) | Requiere máquina virtual de prueba |
| Verificación de hash de PMTiles en Android (F1) | Requiere decisión y prueba en dispositivo con Play |

---

## 10. Limitaciones

- Ninguna prueba de esta fase se ejecutó en Android ni en Windows con GPU. Las pruebas de widgets corren en el host Windows.
- Las pruebas de integridad validan el código de verificación, no el proceso de entrega de Play.
- El arnés del rollback usa un entorno de directorios temporales; no reproduce permisos, antivirus ni archivos en uso.
- La copia aislada contiene los 21 cambios sin commit de la Fase 3. Los resultados valen para ese árbol, no para `7388ea4` limpio.
- Pruebas excluidas por requerir servicios o red: `windows_update_tls_live_test`, `sync_pg_harness_http_test`, `hosted_supabase_qa_test`.

---

## 11. Estado de Atlas

- Catálogo sin cambios: VALIDACION_PENDIENTE 56, PARCIAL 8, EN_DESARROLLO 1, PENDIENTE 3, INVESTIGAR 2.
- Validador: 0 errores, 0 advertencias.
- SuelosAR original: sin cambios respecto a la línea base (21 entradas, huella `62e46de4d7ac07bb`).
- Ningún estado de funcionalidad cambió. Las pruebas que pasan no convierten ninguna funcionalidad en validada.
