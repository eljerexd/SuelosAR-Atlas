# SuelosAR Atlas — Estado final de la jornada

**Fecha:** 2026-12-17. **Repositorios:** Atlas (`<carpeta-de-atlas>`, no es Git) y SuelosAR (`<carpeta-de-suelosar>`, rama `beta`, HEAD `7388ea4`, `pubspec.yaml` `1.8.1+35`).

**Declaración:** Atlas no está al 100 %. Hay funcionalidades sin validar, pruebas manuales pendientes, un caso abierto (PDF → mapa) y un servicio inaccesible. Se mantiene la definición honesta de 100 % de las instrucciones.

## 1. Cómo se calculan los porcentajes

El universo es el de las **70 funcionalidades** (hojas del catálogo con `kind` «funcionalidad»). Las 11 herramientas, los 7 elementos de estructura y los 14 nodos estructurales se excluyen, porque no tienen tarjeta.

- **Implementación** = funcionalidades con `implementation: completa` / 70 = **56 / 70 = 80,0 %**. Parcial: 9 (12,9 %). No implementado: 5 (7,1 %). Suma 70.
- **Validación** = funcionalidades con `validation` «funcional» o «producción» / 70 = **7 / 70 = 10,0 %**. Pruebas automatizadas existentes: 43. Pruebas ejecutadas con registro: 2. No probado: 18. Suma 70.
- **Matriz excluyente** (suma 70): completa y validada 5; completa sin validar 51; parcial 9; no implementada 5.

Ninguna cifra suma dos categorías que se solapan. «Automatizadas» significa que existen archivos de prueba, no que se hayan ejecutado (definición en `dimensions.validation` del catálogo).

Estado de las 70 funcionalidades: validación pendiente 56, parcial 8, pendiente 3, investigar 2, en desarrollo 1, implementado 0.

## 2. Estados de las funcionalidades

| Categoría | Cantidad | Criterio |
|---|---|---|
| Completas | 56 | `implementation: completa` (sin validar en 51 casos) |
| Completas y validadas | 5 | `completa` y validación funcional o de producción |
| Parciales | 9 | `implementation: parcial`, con nota de lo que falta |
| No implementadas | 5 | `implementation: no_implementado` |
| Pendientes (por estado) | 6 | Estado `PENDIENTE` (3), `INVESTIGAR` (2) o `EN_DESARROLLO` (1) |
| Bloqueadas por dependencia externa | 0 | Ninguna funcionalidad del catálogo queda bloqueada hoy. `sync-supabase` pasó a «implementado» y «validación funcional» por confirmación directa del responsable del proyecto (2026-12-17). Esa confirmación se registra aparte de las pruebas automatizadas, que existen pero no se ejecutaron en esta auditoría |

Las filas de implementación (completas, parciales, no implementadas) suman 70. Las filas de estado (pendientes por estado) son otra dimensión: se leen aparte y no se suman con las de implementación. La fila «Bloqueadas» es un criterio de este informe, no un estado del catálogo.

## 3. Cobertura por plataforma

Alcance declarado en el catálogo (cada funcionalidad cuenta una vez):

| Alcance | Funcionalidades |
|---|---|
| Compartidas (`shared`) | 36 |
| Solo Android (`android`) | 6 |
| Solo Windows (`windows`) | 12 |
| Distintas en cada plataforma (`different`) | 10 |
| Sin verificar (`unverified`) | 5 |
| No aplica (`na`) | 1 |

Funcionalidades con componente Android: 36 + 6 + 10 = **52**. Con componente Windows: 36 + 12 + 10 = **58**.

Evidencia de la fase 5D, por plataforma (pruebas de integración en dispositivo):

- **Windows:** 6 PASS, 0 FAIL, 1 SKIP previsto (de 7).
- **Android:** 4 PASS, 0 FAIL, 3 SKIP previstos (de 7).
- **Rafaela (visor PDF):** PASS 5/5 en Windows y en Android.
- **Medición:** PASS en Android; FAIL de expectativa de plataforma en Windows.
- **Lifecycle:** FAIL en ambas, por expectativas desactualizadas del original; el síntoma de símbolos no se evalúa en el original.

Un SKIP previsto no cuenta como validación de esa plataforma.

## 4. Pruebas aprobadas y fallidas

- **Análisis estático** (repositorio completo): 0 issues.
- **Unitarias del visor PDF y PMTiles:** 36 / 36 PASS (host).
- **Integridad de archivos PMTiles del original:** 3 / 3 coinciden con su `.sha256`.
- **Integración en dispositivo (7 + Rafaela, en ambas plataformas):** ver sección 3.
- **Pruebas separadas:** medición Android PASS; medición Windows FAIL (expectativa de plataforma); lifecycle Windows y Android FAIL (expectativas desactualizadas).
- **Atlas, validador del catálogo:** 102 nodos, 0 errores, 0 advertencias.
- **Atlas, comprobador de conteos nuevo:** PASS. Detecta el defecto original (5 fallos sobre el documento viejo).

## 5. Defectos confirmados

**En SuelosAR (aplicación):**

1. **PDF → mapa: los símbolos de ciudades no vuelven a renderizarse tras reanudar** (ambas plataformas, reproducido en 5B, 5C y 5D). Clase E: causa indeterminada. No corregido; ver `ATLAS_VALIDACION_FASE5D.md`, sección 8.

**Corregido en esta jornada (SuelosAR):** el visor PDF no registraba la página inicial (Rafaela 493). El parche de 5C lo corrige y la prueba pasa en ambas plataformas.

**En Atlas:**

1. `docs/ATLAS_ARCHITECTURE.md` citaba «82 funcionalidades» y «96 de 96» nodos con estado. El catálogo da 70 funcionalidades, 11 herramientas, 7 elementos de estructura, 14 nodos estructurales y 102 de 102 con estado. **Corregido**, con regresión en `scripts/check-doc-counts.mjs`.

**Defectos de pruebas, no de la app:**

- `maplibre_lifecycle_camera_profile_test` en el original: expectativa de 12 capas (valor real 16) y tiempo de espera de 10 s en el arranque de Android. Corregido solo en la copia; no incorporado.
- `maplibre_measurement_sync_smoke_test` en Windows: exige un resaltado de provincia que solo existe en Android. Expectativa de plataforma; no incorporada.
- `gis_interactive` en Android (fase 5B): TEST_ERROR por el arnés (conexión al servicio de VM rechazada). Sin corregir.

**Latente, no reproducible con los datos actuales (Atlas):** `#process-open` y `#branch` se deshabilitan sin texto visible cuando no hay procesos o ramas. CLAUDE.md exige una explicación visible. Hoy hay 5 procesos y 2 ramas, así que no se activa. No corregido: no hay caso demostrado.

## 6. Cambios realizados en esta jornada

**Atlas** (comparado con el manifiesto SHA-256 tomado al inicio):

- `docs/ATLAS_ARCHITECTURE.md`: conteos corregidos (líneas 133 y 328).
- `docs/ATLAS_MAINTENANCE.md`: se agregó el comprobador de conteos a la sección 8.
- `scripts/check-doc-counts.mjs`: archivo nuevo (comprobador de conteos).
- `docs/ATLAS_VALIDACION_FASE5D.md`, `docs/ATLAS_TRABAJO_AUTONOMO_LOG.md`, `docs/ATLAS_ESTADO_FINAL.md`: informes nuevos.

Sin cambios en `data/atlas_catalog.json`, `data/generated/*`, `assets/*`, `index.html` ni en la configuración.

**SuelosAR:** ningún cambio nuevo en esta jornada. Los 28 cambios del repositorio son los mismos que al inicio (21 preexistentes y 7 tests de 5C, incluido el parche del visor PDF). Ni commits, ni ramas, ni versión, ni publicaciones.

## 7. Validaciones manuales no realizadas

- Lector local de Atlas con carpeta real: requiere un clic del usuario en el selector nativo de Edge o Chrome de escritorio. En el navegador integrado la API no existe (entorno), y en Edge headless el estado inicial es correcto («No conectado»).
- Chrome real del usuario: la extensión no estaba conectada, así que no se probó en Chrome. Se probó en Edge 159 headless.
- PDF → mapa: no hay evidencia visual en escritorio (`takeScreenshot` no soportado por el arnés). Hace falta una sesión manual o un arnés que capture imágenes.
- Elección de documento en el diálogo `chooseSeriesPdf` en dispositivo: solo hay widget tests.
- Lifecycle y medición: no se ejecutaron con las expectativas corregidas en el original.
- Perfilado de capas en Android (toggles móviles): sin cobertura (la prueba se omite).
- Instalación, actualización y rollback en Windows: no se ejecutaron en esta jornada.
- Supabase E2E: requiere entorno QA; no disponible.
- Pruebas live de TLS y del harness HTTP: condicionales, no activadas.

## 8. Dependencias externas y riesgos

- **Supabase:** el servicio hospedado fue confirmado como funcional por el responsable del proyecto (2026-12-17). Atlas no lo verificó por su cuenta ni hizo pruebas contra producción, y no lo presenta como bloqueado. Las pruebas automatizadas de Supabase existen y no se ejecutaron en esta auditoría.
- **Hyper-V (QA del 16/11/2026):** la instalación candidata tiene evidencia previa, no reproducida aquí.
- **Emulador Android:** se cae de forma intermitente; los resultados de corridas interrumpidas se descartaron (en 5B).
- **PMTiles en Android:** entrega on-demand (Play) con estado inicial `notInstalled`; en escritorio, `available`. Las pruebas cubren ambos caminos.
- **Artefactos de build** dentro del original (`build/`, `.dart_tool/`): ignorados por Git; no afectan a los cambios.
- **Stash y etiquetas del original:** existen desde antes de la jornada (agosto a diciembre de 2026); no se tocaron.
- **Archivos sensibles:** `android/key.properties` del original no se leyó ni se copió. Los `localOnlyPaths` (PMTiles grandes) existen en el equipo y están excluidos de Git por diseño.
- **Atlas no es un repositorio Git:** la trazabilidad de sus cambios depende del manifiesto SHA-256 de la jornada.

## 9. Decisiones que requieren tu autorización

1. **PDF → mapa:** ¿autorizás una sesión manual en el dispositivo, o un arnés que capture imágenes en Android, para cerrar la causa?
2. **Expectativas de pruebas en el original:** ¿autorizás corregir en SuelosAR las expectativas de `maplibre_lifecycle_camera_profile_test` (conteo de 16 capas y tiempo de arranque) y de `maplibre_measurement_sync_smoke_test` (plataforma)? Modifica pruebas del repositorio original.
3. **Resaltado de provincia solo en Android:** ¿es intencional? Hoy el motor no lo dibuja fuera de Android, sin justificación en el código.
4. **Incorporación de pruebas adicionales:** ¿incorporo al original las pruebas de Fase 4 (`pmtiles_integrity_test`, `pdf_viewer_controls_a11y_test`, `soil_engine_parity_contract_test`)? Hoy solo están en la copia.
5. **Commit de los 28 cambios:** no se hizo ni se autorizó. ¿Querés que prepare un commit (sin push) con esos cambios en una rama nueva?
6. **Terminología en Atlas:** la dimensión «automatizadas» del catálogo significa «existen pruebas», y tu documento de instrucciones usa «Validado automáticamente» para «ejecutadas y aprobadas». ¿Renombrar los valores o solo aclarar el texto?

## 10. Próximos pasos sugeridos (sin ejecutar)

- Cerrar PDF → mapa con una captura o una sesión manual (decisión 1).
- Confirmar el resaltado de provincia (decisión 3) y luego corregir las dos expectativas (decisión 2).
- Ejecutar el lector local en Edge de escritorio con una carpeta real y registrar el resultado.
- Ejecutar en Chrome real, si se reconecta la extensión, el mismo recorrido de Atlas.
- Revisar las pruebas de Fase 4 y decidir su incorporación (decisión 4).
- Dejar el defecto latente de `#process-open` y `#branch` para cuando haya un caso real.

## 11. Ubicación de los informes

- Registro cronológico: `docs/ATLAS_TRABAJO_AUTONOMO_LOG.md`
- Validación 5D: `docs/ATLAS_VALIDACION_FASE5D.md`
- Estado final: `docs/ATLAS_ESTADO_FINAL.md` (este documento)
- Incorporación 5C: `docs/ATLAS_FASE5C_INCORPORACION.md`

## 9. Actualización 2026-12-17: cambios, pruebas y decisiones

### 9.1 Qué cambió hoy en Atlas

- **Supabase** (`sync-supabase`): pasó a `IMPLEMENTADO` con validación «funcional». La confirmación del responsable del proyecto (2026-12-17) se registra en `validationEvidence.userConfirmation`, separada de la evidencia automatizada. Las pruebas automatizadas existen y `executed: false`: no se inventó ningún resultado. La observación sobre la migración `202612080001` queda como nota, no como pendiente. No se verificó el proyecto hospedado ni se hicieron pruebas contra producción.
- **Validador** (`scripts/validate-catalog.mjs`): nuevas reglas. Error si una confirmación no tiene fecha, origen y alcance, o si `executed` no es booleano. Advertencia para cada nodo «funcional» sin fuente explícita.
- **Cambios visuales revertidos (2026-12-17):** agregué textos de ayuda junto al selector de rama y al botón «Procesos», una línea de dimensiones y un bloque de evidencia en la ficha. Ocupaban espacio y deformaron la cabecera del mapa, así que los saqué. La página quedó como antes (verificado en 1366×768: barra compacta, mapa visible, sin errores de consola).
- **Pruebas de Atlas** (`tests/atlas.test.mjs`, nuevo, sin dependencias): con `node --test tests/atlas.test.mjs`. Resultado: **9 de 9 pasan**. Incluyen dos pruebas negativas que verifican que el validador falla con datos incompletos. Se retiró una prueba de los textos de ayuda que ya no existen.
- **Evidencia por funcionalidad** (`docs/ATLAS_FUNCIONALIDADES_EVIDENCIA.md`, nuevo): 70 filas generadas desde el catálogo, con la evidencia que falta en cada una.
- **Lector local** (`docs/ATLAS_LECTOR_LOCAL_INSTRUCCIONES.md`, nuevo): pasos exactos para tu prueba con una carpeta real.

### 9.2 Cifras (desde el catálogo, sin redondeo)

- Funcionalidades: **70**. Nodos: 102. Validador: 0 errores, 6 advertencias.
- Implementación: completa **56** (80 %), parcial **9**, no implementada **5**.
- Validación: no probado **18**, pruebas automatizadas existentes (no ejecutadas) **43**, ejecutadas **2**, validación funcional **7** (10 %), validado en producción **0** (0 %).
- Bloqueadas por dependencia externa: **0**.
- Estos porcentajes no son el avance del proyecto: son los de cada dimensión por separado. No se suman.

### 9.3 Lo que sigue sin estar hecho o sin evidencia

- **PDF → mapa**: defecto abierto. El test de lifecycle falla en Windows (73 símbolos esperados) y en Android (36) después de reanudar desde el visor PDF. Sin causa demostrada; sin corrección.
- **Validación en dispositivo y en producción**: no hay registro de uso real en producción para ninguna funcionalidad.
- **Actualizador y medición de rendimiento y memoria**: no ejecutados en esta jornada.
- **Accesibilidad de la app SuelosAR** (`app-accesibilidad`, parcial, no probado): sin pruebas.
- **Seis nodos marcados «funcional» sin fuente explícita** (advertencias del validador): `sync-identidad`, `sync-vinculacion`, `sync-datos`, `dist-inno`, `dist-diferenciales`, `win-recursos`. No se cambió su estado; hay que registrar de dónde sale cada validación.

### 9.4 Decisiones que necesitan tu respuesta

1. **Fila de estado**: los chips «Implementado / Parcial / En desarrollo / Pendiente / Investigar» siguen mezclando el estado del nodo con las dimensiones. ¿Los quitamos, o los dejamos como «estado del nodo» con ese rótulo?
2. **Terminología de validación**: el catálogo usa «pruebas automatizadas existentes» (archivos presentes, no ejecutados). Tu definición de «validada automáticamente» es «ejecutada y pasando». ¿Renombramos los valores o solo aclaramos el texto? Y ¿agregamos «fallida» y «bloqueada por dependencia externa» como valores?
3. **Fuente de las seis validaciones «funcional» sin fuente explícita** (lista en 9.3). ¿Las confirmás vos o las bajamos a «automatizadas»?
4. **Resaltado de provincia solo en Android** (`setProvinceBoundaryHighlight` sale temprano fuera de Android, sin justificación en código ni en la documentación). ¿Es intencional?
5. **PDF → mapa**: ¿autorizás una sesión en un dispositivo Android con captura, o una sesión tuya en el emulador, para cerrar la causa?
6. **Cambio ajeno en `assets/atlas.js`**: el bloque `dimensionSummary` (resumen de cuatro grupos) se modificó en disco durante la jornada, sin que yo lo escribiera. No lo revertí ni lo sobrescribí. ¿Fuiste vos o alguna otra sesión?
7. **Incorporar al original las cuatro pruebas de la fase 4** (`pmtiles_integrity_test.dart`, `pdf_viewer_controls_a11y_test.dart`, `soil_engine_parity_contract_test.dart`, `rollback_harness.cpp`). Hoy solo existen en la copia.
8. **Commit de los cambios del original**: no autorizado. Hoy hay 30 entradas en `git status`; no hay commits ni push.
9. **Lector local con tu carpeta**: requiere tu clic en Chrome o Edge de escritorio, siguiendo `docs/ATLAS_LECTOR_LOCAL_INSTRUCCIONES.md`.

### 9.5 Estado de SuelosAR (sin cambios hoy)

- Repositorio original: rama `beta`, `pubspec.yaml` `1.8.1+35`, tag `v1.8.1+35` pre-existente, 30 entradas en `git status` (28 previas más `maplibre_lifecycle_camera_profile_test.dart` y `maplibre_measurement_sync_smoke_test.dart`, corregidos con autorización).
- Pruebas corregidas (solo expectativas): Windows medición PASS; Android medición PASS; Windows y Android lifecycle FAIL en el síntoma PDF → mapa.

## 10. Validación manual asistida (2026-12-17)

- **Fuente única:** `data/atlas_validaciones_manuales.json`. Desde ahí se generan `docs/ATLAS_VALIDACIONES_MANUALES.md` (detalle de cada comprobación) y `docs/ATLAS_CHECKLIST_MANUAL.md` (checklist para marcar) con `node scripts/build-manual-checklist.mjs`. `--check` solo valida.
- **Estado:** 13 comprobaciones, **13 pendientes, 0 aprobadas**. Ninguna se marcó como validada.
- **Atlas:** la sección «Verificaciones manuales» del resumen muestra el conteo y la lista; cada ficha con tareas las muestra con la etiqueta «Manual». Cada tarea trae motivo, pasos, criterios de aprobación y de fallo, evidencia pedida, resultado y fecha. Probado en la página: sin errores de consola, sin cambios de diseño en la cabecera.
- **Reglas:** una tarea aprobada requiere fecha y origen «validación manual del usuario»; el generador rechaza lo contrario. Sin tarea para Supabase (confirmado por el responsable). Una tarea fallida no cuenta como validada: se abre un problema.
- **Pruebas:** `node --test tests/atlas.test.mjs` → 17 de 17 pasan, incluida una prueba negativa que verifica el rechazo de una aprobación sin fecha ni origen.

### 10.1 Lo que necesita tu intervención (orden sugerido)

1. **MV-001** PDF → mapa en Android: reproducir el defecto de símbolos al volver del visor (es el defecto abierto de mayor prioridad).
2. **MV-002 y MV-003** mediciones: que persisten al cerrar y reabrir la app, en Android y en Windows.
3. **MV-009, MV-010 y MV-011** instalador, actualizador y rollback de Windows: en una máquina virtual, no en tu equipo de trabajo.
4. **MV-004, MV-005, MV-006, MV-007, MV-008, MV-013**: GPS, accesibilidad (TalkBack y Narrator), descarga por Play, funcionamiento sin conexión y rendimiento, todos en dispositivo o escritorio.
5. **MV-012** lector local de Atlas: requiere tu clic en el selector de carpetas, en Chrome o Edge de escritorio.

### 10.2 Lo que no está cerrado en esta jornada

- El defecto PDF → mapa sigue **abierto** (ver sección 9.3).
- La auditoría individual de las 70 funcionalidades quedó como tabla de evidencia (`docs/ATLAS_FUNCIONALIDADES_EVIDENCIA.md`), no como una revisión profunda con pruebas ejecutadas para cada una.
- _Superado por la sección 12:_ el panel, el centro de problemas, el historial y la actualización se implementaron después. Lo que sigue sin hacer está en la sección 12.

## 12. Cierre del producto Atlas y auditoría de SuelosAR (2026-12-17, tarde)

Esta sección reemplaza las cifras de las secciones 9 y 10 donde no coincidan.

### 12.1 Atlas como producto (hecho)

- **Panel** (vista «Panel»): indicadores, actualización incremental, evolución de la auditoría, centro de problemas (16), funcionalidades pendientes (14), verificaciones manuales (13) con filtros, e historial (15 entradas). Detalle en [docs/ATLAS_PANEL_PRODUCTO.md](ATLAS_PANEL_PRODUCTO.md).
- **Actualizar datos**: vuelve a leer los archivos de datos y aplica solo los que cambiaron. El catálogo no se reemplaza en caliente: si cambia, la página pide recargar.
- **Mediciones**: `scripts/record-atlas-snapshot.mjs` registra una medición por fecha desde los datos. Hoy hay una.
- **Pruebas**: `node --test tests/atlas.test.mjs` → **28 de 28** pasan. Validador del catálogo: 0 errores, 6 advertencias. Checklist manual: 13 pendientes, 0 errores.
- **Controles**: recorrido de 45 controles únicos en cada una de las tres vistas, sin errores de script.

### 12.2 Auditoría de SuelosAR (solo lectura, hecha)

- Las 70 funcionalidades tienen sus rutas de implementación en el repositorio original (0 faltantes).
- 76 archivos de prueba citados en la evidencia, todos existen. No se ejecutaron en esta auditoría.
- 18 funcionalidades no citan ninguna prueba; coinciden con las 18 marcadas «no probado». Detalle en [docs/ATLAS_AUDITORIA_SUELOSAR.md](ATLAS_AUDITORIA_SUELOSAR.md).
- Repositorio original sin cambios: 30 entradas en `git status`, rama `beta`, versión `1.8.1+35`.

### 12.3 Evidencia automatizada de hoy (no cambia estados)

- `maplibre_locality_zoom_recovery_test.dart` en emulador Android (Pixel_10_Pro, flavor beta), sobre la copia de trabajo: **All tests passed** (32 áreas de zoom y paneo).
- `maplibre_lifecycle_camera_profile_test.dart` en el mismo emulador: **FAIL** (36 símbolos antes de reanudar, 0 después). Confirma P-002.

### 12.4 Lo que no está cerrado

- **13 verificaciones manuales (MV-001 a MV-013): pendientes.** Solo las puede confirmar el usuario en dispositivo o escritorio. Ninguna se marcó aprobada.
- **P-001 (PDF → mapa) y P-002 (ciclo de vida de MapLibre): abiertos.** No hay causa demostrada ni corrección.
- **Mapa de arquitectura:** el mapa de árbol existente sigue siendo la vista de arquitectura; no se rehizo.
- **Seis validaciones «funcional» sin fuente explícita** (`sync-identidad`, `sync-vinculacion`, `sync-datos`, `dist-inno`, `dist-diferenciales`, `win-recursos`): sin cambios; requieren decisión del usuario.
- **Decisiones pendientes:** las de la sección 9.4 siguen vigentes.

### 12.5 Verificaciones manuales en Windows (2026-12-17)

- **Automatizado, no es validación manual:** pruebas del actualizador de Windows (`windows_update_service_test`, `windows_update_success_confirmation_test`, `windows_update_indicator_controller_test`), en la copia de trabajo: **99 de 99 pasan**. Registrado como A-16.
- **No se marcó ninguna verificación como aprobada.** El registro de aprobación exige observación del usuario.
- **MV-003** (mediciones tras reabrir en Windows): requiere cerrar y reabrir la app a mano. Pendiente.
- **MV-006** (Narrator y teclado): requiere escuchar y recorrer los controles. Pendiente.
- **MV-009, MV-010, MV-011** (instalador, actualizador real y rollback): requieren instalar y desinstalar en un equipo de prueba o máquina virtual. Ejecutarlo en este equipo modifica el sistema, así que no se hizo sin tu autorización.
- **MV-012** (lector local): requiere tu clic en el selector de carpetas de Chrome o Edge.

## 13. Actualización de validación tras las comprobaciones de 2026-12-17

Esta sección actualiza las cifras de validación de las secciones 1 a 12, que describen la auditoría del 2026-12-17 antes de estas comprobaciones. La implementación no cambió: 56 completas, 9 parciales y 5 no implementadas.

Estado de validación hoy (70 funcionalidades):

| Estado | Cantidad | Qué significa |
|---|---|---|
| Funcional | 11 | Confirmación del responsable (MV-003, MV-006, MV-009, MV-010, MV-011) o QA local registrado. Algunas cubren solo una plataforma o un entorno; la nota de cada nodo lo indica. |
| Ejecutadas | 7 | Pruebas con log de ejecución que pasó (Fases 5B, 5C y 5D). No son confirmación del responsable. |
| Automatizadas | 35 | Existen archivos de prueba; no hay ejecución registrada en esta fase. |
| Pendiente | 14 | Sin prueba ni validación registrada. |
| Fallida | 2 | `gis-motor` (reanudación de MapLibre, P-002) y `cartas-visor` (PDF → mapa, P-001). Ambos defectos siguen abiertos en el código bajo prueba. |
| Inconclusa | 1 | `gis-gps` (MV-004): el GNSS del emulador no entregó fixes y hubo un ANR de 15 s en la beta. |

Cambios aplicados en el catálogo:

- **Fallida:** `gis-motor`, `cartas-visor`. Ver sus notas.
- **Inconclusa:** `gis-gps`.
- **Funcional por confirmación del responsable:** `gis-mediciones` (solo Windows, MV-003), `app-accesibilidad` (solo Windows, MV-006; Android pendiente), `dist-inno` (MV-009), `dist-updater` (MV-010), `dist-rollback` (MV-011). Todas en máquina virtual o equipo de Windows, no en producción.
- **Ejecutadas (Fases 5B a 5D):** `gis-capas`, `gis-poligonos`, `gis-pmtiles`, `infra-pmtiles`, `app-gis`, `app-descarga`, `prov-sf`.

Qué no cambió:

- Los cinco nodos «funcional» que no tenían fuente explícita (`sync-identidad`, `sync-vinculacion`, `sync-datos`, `dist-diferenciales`, `win-recursos`) quedaron registrados: el QA local que ya describían sus notas (16/11 y 26–27/11/2026) va en `validationEvidence.localQa`, y la confirmación del responsable del 2026-12-17 («confirmo») en `validationEvidence.userConfirmation`. El validador ya no muestra advertencias (0).
- Las pruebas de la Fase 4 existen solo en la copia aislada; no cuentan para el original.

Pruebas del celular con la estable (`ar.com.suelosar` 1.8.1, código 29, Xiaomi 2312DRA50G, Android 16). Se registran aparte en `docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md`, no mezcladas con la beta:

- **PR-001 (PF-001, MV-001):** PASS confirmado por el responsable. No cambia el defecto abierto de la beta (P-001).
- **PR-002 (PF-002, MV-002):** PASS ejecutado por el asistente con adb. Confirmado por el responsable.

Atlas sigue sin repetir pruebas con evidencia válida y no convierte tests existentes en pruebas ejecutadas.

Tarjetas de estado (encabezado): el campo `status` de cada funcionalidad ahora se deriva de sus dos dimensiones. Implementación no implementada → «Pendiente»; parcial → «Parcial»; completa y validación funcional → «Implementado»; completa con otra validación (incluidas fallida e inconclusa) → «Validación pendiente». Los estados humanos «Investigar» y «En desarrollo» se conservan. Resultado: Implementado 7, Parcial 8, En desarrollo 1, Pendiente 3, Investigar 2, Validación pendiente 49 (suma 70). Las fallidas e inconclusas siguen visibles en la ficha de cada nodo, pero no tienen tarjeta propia; si se quiere un color aparte, es una decisión pendiente.

Por qué el encabezado no se actualizó solo: «Actualizar datos» vuelve a leer los archivos de datos, pero el catálogo no se reemplaza en caliente (es la estructura del mapa). Hay que recargar la página para ver cambios en el catálogo. Desde ahora hay un botón ↻ en la cabecera («Recargar Atlas») que recarga la página completa y trae los datos y el catálogo más recientes. Los JSON se piden con `no-cache` y el servidor local también, así que la recarga no usa copias viejas. Las tarjetas cuentan el campo `status`, no la validación, por eso el número 55 seguía apareciendo aunque la validación ya estaba actualizada.

## 14. Pruebas en el celular y sección Bugs (2026-12-17, continuación)

- **Bugs:** nueva sección «Bugs» en el panel, con datos en `data/atlas_bugs.json`. Se separa de los problemas del catálogo (`atlas_problemas.json`).
- **B-001 (abierto, severidad media):** en la descarga por provincia (Córdoba, 74 MB), el progreso llega a 100 % pero el mensaje queda en «Descargando mapas...» y la capa no queda disponible hasta reiniciar la app. Tras reiniciar, Córdoba figura «Disponible offline». No se verificó que la capa aparezca en el mapa después del reinicio.
- **PR-003 (PF-005, FAIL):** registrado con evidencia del asistente (adb). El canal de instalación es Google Play (`com.android.vending`). Confirmado por el responsable.
- **PR-004 (PF-006, PASS):** con modo avión, una carta y las capas de Buenos Aires abren sin red, y las mediciones conservan sus valores tras reiniciar. Desviación: se usaron las mediciones de PF-002, no se creó una nueva con tres puntos. Confirmado por el responsable.
- **Catálogo:** `app-descarga` pasa a «fallida» (bug B-001). `app-almacenamiento` pasa a «ejecutadas» (PR-004). El estado de tarjeta se deriva de estas dos dimensiones.
- **PF-007 (rendimiento):** no registrado. Sin crash y con la app viva tras los gestos, pero las estadísticas de frames del mapa no devuelven datos (0 frames). Necesita uso continuo de un minuto y una observación del responsable.
- **PF-003 (GPS):** PASS (PR-005, executedBy usuario). El responsable confirmó que el diálogo de permiso apareció. El asistente verificó por adb el permiso concedido y el marcador centrado en el mapa. Registrado sin cambiar MV-004 (emulador).
- **PF-004 (TalkBack): PASS (PR-007, ejecutado por el usuario).** Confirmado: TalkBack funciona bien. El asistente revisó por adb los nombres accesibles en inicio, mapa y cartas.

- **Confirmaciones del responsable (2026-12-17):** PR-003 (B-001, FAIL) y PR-004 (PF-006, PASS) confirmados; PR-005 (PF-003, PASS) confirmado. La capa de Córdoba aparece en el mapa tras reiniciar la app.
- **Catálogo tras las confirmaciones:** `gis-gps` (GPS y ubicación) pasa a «funcional» con alcance Android físico (PF-003). El emulador (MV-004) sigue pendiente. `app-almacenamiento` (Almacenamiento) pasa a «funcional» con alcance Android físico (PF-006). `app-descarga` sigue «fallida» (B-001).
- **Pendiente:** solo el bug B-001 (la descarga debe dejar la capa disponible sin reiniciar; repetir PF-005 tras la corrección) y MV-004 (emulador).
- **PF-007 (rendimiento): PASS (PR-006).** Desplazamiento durante 59,5 s (104 gestos por adb), PID estable, sin ANR ni fatal. Confirmado por el responsable: el mapa no se traba. Limitación: no se midieron tiempos de cuadro (gfxinfo y SurfaceFlinger no devolvieron datos) y no se probó zoom con pinza. `gis-cache` pasa a «funcional» con alcance Android físico.

## 15. Parciales revisados (2026-12-17)

- **Santa Fe y Córdoba (`prov-sf`, `prov-cba`):** las cartas regionales sí están conectadas: `santa_fe_series_index.json` (213 series) y `cordoba_series_index.json` (409 series) apuntan a sus PDFs. La nota anterior decía que faltaban; era incorrecto. Sigue sin verificarse la correspondencia polígono ↔ serie ↔ carta, porque los PMTiles de polígonos no se pueden leer desde Atlas. Siguen en «parcial».
- **Accesibilidad (`app-accesibilidad`):** TalkBack confirmado en Android (PR-007). Sigue en «parcial» porque no hay auditoría completa.
- **Sin cambios:** `cartas-vinculacion`, `sync-conflictos`, `infra-metadatos`, `dist-inno` y `dist-rollback` necesitan trabajo en SuelosAR o una decisión tuya.

## 16. Validación de las pruebas automatizadas (2026-12-17)

- Se ejecutaron los 54 archivos de prueba de SuelosAR que referencian las funcionalidades pendientes (copia de trabajo, commit 7388ea4, rama beta): todos pasan.
- El responsable confirmó las 36 funcionalidades cuyas pruebas pasan. Pasan a «funcional» con alcance de pruebas automatizadas; no es prueba en dispositivo salvo donde se indica en la nota.
- Quedan pendientes: 3 fallidas (gis-motor, cartas-visor, app-descarga), y funcionalidades sin prueba asociada (gis-busqueda, gis-lotes, cartas-catalogo, cartas-buscador, app-config, app-reporte) y otras con pruebas o confirmación pendientes.

## 17. Pruebas para las funcionalidades sin prueba (2026-12-17)

- Se escribieron 12 pruebas nuevas en la copia de trabajo de SuelosAR (no en el repositorio original): `test/atlas_validation/app_config_settings_test.dart` (8), `test/atlas_validation/cartas_catalogo_test.dart` (3) y `test/atlas_validation/app_reporte_test.dart` (1). Todas pasan.
- Se ejecutaron pruebas ya existentes del repositorio original: búsqueda de cartas (`test/soil_maps_screen_santa_fe_test.dart`), búsqueda del mapa y análisis de lotes (`test/widget_test.dart`).
- Resultado: `cartas-catalogo`, `cartas-buscador`, `app-config`, `app-reporte`, `gis-busqueda` y `gis-lotes` pasan a «ejecutadas». Ninguna pasa a «funcional» sin confirmación del responsable.
- `gis-lotes` cubre solo la invalidación del análisis cuando cambia el polígono; el cálculo de composición por unidad y serie y los porcentajes no tienen prueba.
- Una prueba de búsqueda del mapa (favoritos) falló una vez con tiempo agotado mientras corría una prueba de emulador en paralelo, y pasó al correr sola.
- Las pruebas nuevas viven solo en la carpeta de trabajo; si se quieren conservar en SuelosAR, hace falta decidirlo.
- Confirmado por el responsable (2026-12-17): las 6 pasan a «funcional» en Atlas: `app-config`, `cartas-catalogo`, `cartas-buscador`, `app-reporte`, `gis-busqueda` y `gis-lotes`. Para `gis-lotes`, la confirmación cubre solo la invalidación del análisis; el cálculo de composición y los porcentajes siguen sin prueba.

## 18. Resolución de conflictos de datos: no implementada (2026-12-17)

- `sync-conflictos` pasa a **No implementado** (PENDIENTE). La funcionalidad evaluada es la resolución de conflictos de datos, no el emparejamiento de dispositivos.
- Evidencia de código existente, solo declarativa: `markAsConflicted` en `lib/sync/sync_repository.dart` (declarada, sin implementación ni llamadas) y `SyncState.conflict` en `lib/sync/sync_state.dart` (existe en el enum, nunca se asigna). No hay funcionalidad que probar.
- Las pruebas de emparejamiento de dispositivos (`test/supabase_device_pairing_backend_test.dart`) y la simulación de dos dispositivos (`test/two_device_sync_simulation_test.dart`) no son evidencia de resolución de conflictos y no se usan como tal.
- Validación: **pendiente de realizar**. No es posible hasta que exista la implementación en SuelosAR. Atlas no modifica SuelosAR.

## 19. Auditoría de las 14 funcionalidades pendientes (2026-12-17)

Conclusiones individuales. VALIDADA = cumple los criterios con evidencia suficiente; VALIDADA PARCIALMENTE = algunos criterios; FALLIDA = defecto comprobado; NO IMPLEMENTADA = verificado que no existe; INCONCLUSA = faltó evidencia.

| Funcionalidad | Conclusión | Evidencia clave |
|---|---|---|
| gis-motor | FALLIDA | Defecto reproducido en Windows (0 símbolos tras reanudar, antes 73) y en Android (0, antes 36). |
| cartas-visor | FALLIDA | Mismo defecto por la ruta PDF → mapa, en Windows y Android. |
| app-descarga | FALLIDA | B-001 registrado en el celular (PR-003). No reproducido de nuevo: requiere instalación desde Google Play. |
| cartas-vinculacion | VALIDADA PARCIALMENTE | 44 pruebas de resolución pasan. Córdoba cruza por nombre; Santa Fe por código, con códigos sin entrada en SERIE2 y SERIE3. |
| cartas-faltante | NO IMPLEMENTADA | Las 386 entradas de soil_maps.json tienen memoria, mapa y provincia vacíos. |
| ba-villarino | NO IMPLEMENTADA | Sin archivo de capa candidata; solo una entrada de taxonomía y fixtures de prueba. |
| prov-lp | NO IMPLEMENTADA | Sin recursos; solo nombres de lugares de Córdoba. |
| prov-otras | NO IMPLEMENTADA | Marcador de investigación sin recursos. |
| sync-no-verificado | VALIDADA PARCIALMENTE | Por código: favoritos de cartas PDF fuera del escaneo de sincronización; configuración descartada. Los favoritos GIS sí se sincronizan. |
| infra-metadatos | VALIDADA PARCIALMENTE | soil_metadata.json tiene una sola entrada y ninguna pantalla lo usa. |
| prov-sf | VALIDADA PARCIALMENTE | PMTiles legible; SERIE1 y SERIE4 cruzan 100 % por código; páginas del PDF dentro del rango. Faltan SERIE2, SERIE3, SERIE5 y SERIE6 con códigos o valores sin entrada. |
| prov-cba | VALIDADA PARCIALMENTE | PMTiles legible; SERIE1, SERIE2 y SERIE5 cruzan 100 % por nombre; PDF de 833 páginas igual que el índice. |
| sync-conflictos | INCONCLUSA | Corregido: existe el trigger keep_newest_sync_version en las migraciones de Supabase. Sin prueba; falta el marcado de conflictos en el cliente. Implementación pasa a parcial. |
| dist-diferenciales | INCONCLUSA | Preflight del paquete registrado; la actualización 1.8.1+26 → 1.8.2+27 no se ejecutó. |

Pruebas ejecutadas en esta auditoría: 44 pruebas de resolución de series (pasan); auditoría de PMTiles de Córdoba y Santa Fe (pasa); prueba de ciclo de vida en Windows y en emulador Android (falla, es el defecto de gis-motor y cartas-visor).
