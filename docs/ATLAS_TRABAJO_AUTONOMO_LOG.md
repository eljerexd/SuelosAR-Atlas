# SuelosAR Atlas — Registro de trabajo autónomo

Registro cronológico de la jornada según `INSTRUCCIONES_AUTONOMAS_SUELOSAR_ATLAS.txt`. Cada entrada indica fecha, entorno, comandos, archivos modificados, resultados y limitaciones. Los resultados de SuelosAR se obtuvieron en `<carpeta-de-suelosar>` (solo lectura salvo las pruebas de la fase 5D, que no modifican código).

## Entorno de referencia

- Fecha: 2026-12-17 (hora local del equipo).
- SuelosAR: `<carpeta-de-suelosar>`, rama `beta`, HEAD `7388ea4`, `pubspec.yaml` `1.8.1+35`.
- Atlas: `<carpeta-de-atlas>`. No es un repositorio Git: la línea base de archivos es un manifiesto SHA-256 guardado en la carpeta temporal de la sesión (`atlas_sha256_baseline.txt`).
- Node.js v24.18.0. Flutter en `C:\Flutter\flutter`. Emulador `emulator-5554`.

## Etapa 0 — Fase 5D (validación de lo incorporado en 5C)

Ver el informe `docs/ATLAS_VALIDACION_FASE5D.md`. Resumen de la verificación inicial del repositorio original:

- Rama `beta`, HEAD `7388ea4`, `pubspec.yaml` `1.8.1+35`.
- `git status`: 28 entradas (21 preexistentes y 7 tests incorporados en 5C), ninguna faltante.
- Los siete tests coinciden byte a byte con la copia autorizada en 5C.
- El parche PDF está en `lib/screens/pdf_viewer_screen.dart` (línea 120-121) y `chooseSeriesPdf` sigue presente (línea 595).

## Etapa A — Inventario y consistencia de Atlas

Comandos (solo lectura salvo donde se indica):

- `node scripts/validate-catalog.mjs` → `Nodos: 102. Errores: 0. Advertencias: 0.`
- Comprobación de rutas y evidencia contra SuelosAR (script temporal fuera del proyecto): **0 rutas rotas** en 92 nodos con rutas, **0 evidencias rotas** por plataforma. Los tres `localOnlyPaths` existen en el equipo como se espera; `.gitignore` de SuelosAR los excluye (líneas 60 y 61).
- `repo_status.json` coincide con el HEAD local de `beta` y `main` (`7388ea4`, generado el 2026-12-16).

Hallazgo y corrección:

- **Defecto demostrado (documental):** `docs/ATLAS_ARCHITECTURE.md` decía «82 funcionalidades» y «96 de 96» nodos con estado. El catálogo y el código de `assets/atlas.js` dan 70 funcionalidades, 11 herramientas, 7 elementos de estructura, 14 nodos estructurales y 102 de 102 con estado. El 82 venía de antes de la Fase 2. **Corregido** en las líneas 133 y 328.
- **Regresión:** nuevo `scripts/check-doc-counts.mjs`. Pasa sobre el documento corregido. Sobre una copia con las cifras viejas falla en 5 comprobaciones. Se agregó al procedimiento de `docs/ATLAS_MAINTENANCE.md` (sección 8).

Revisado y sin defecto:

- Estados de las 70 funcionalidades (Validación pendiente 56, Parcial 8, Pendiente 3, Investigar 2, En desarrollo 1) coinciden con la Fase 2B.
- «Automatizadas» en la dimensión validación significa que existen archivos de prueba, no que se hayan ejecutado. Así lo define `dimensions.validation` del catálogo, y las 43 etiquetas y notas son coherentes con esa definición. La definición del documento de SuelosAR («Validado automáticamente» = ejecutados y aprobados) usa otro sentido: queda registrada como diferencia de terminología, sin renombrar valores.

## Etapa B — Calidad de Atlas

Comprobaciones en el navegador integrado (`http://localhost:4173/`):

- Carga sin errores: 6 recursos, todos 200, sin imágenes rotas, idioma `es`, título correcto. Consola sin mensajes de error.
- Interacción: cambio Mapa ↔ Lista, búsqueda («pdf» → 13 coincidencias; término sin resultados muestra mensaje explicativo), apertura de ficha desde el buscador (PMTiles), foco visible (contorno sólido de 2 px en color de acento), información técnica plegada por defecto.
- Responsive sin desbordamiento horizontal de página en 375, 390, 768, 1366 y 1920 px. El único elemento que excede el ancho (fila de estados) está dentro de un contenedor con `overflow-x: auto` (intencional).
- Accesibilidad estática: `prefers-reduced-motion` presente; `--hit: 44px` aplicado a controles táctiles; `:focus-visible` definido (7 reglas). Contraste calculado con WCAG: todos los textos superan 4,5:1 sobre todas las superficies de la escala; el borde de control (`--line-2`) cumple 3:1 sobre `--bg`, con 3,53:1 sobre `--surface`.
- Seguridad de render: sin `innerHTML` con datos (solo aparece en comentarios).
- Lector local: solo solicita permiso `read`; no escribe ni borra; no hace red (la única `fetch` es de un JSON del mismo origen); intervalo de 15 minutos (`REVIEW_MS`); revisión al volver a mostrar la página; exclusión de `build`, `.dart_tool`, `node_modules`, `keys`, `.env`, `key.properties`, `google-services.json` y claves.
- Chrome/Edge: Edge 159 headless en localhost → `showDirectoryPicker` disponible, contexto seguro, estado «No conectado» (correcto). Sin errores de consola de Atlas. El panel integrado no expone `showDirectoryPicker`, por eso muestra «no disponible»: limitación del entorno, no defecto. La extensión de Chrome del usuario no estaba conectada, así que no se probó Chrome real.

Limitaciones de Fase B:

- No se probó el lector con carpeta real: requiere un clic del usuario en el selector nativo.
- Defecto latente, no reproducible con el catálogo actual: `#process-open` y `#branch` se deshabilitan sin texto visible cuando no hay procesos o ramas. Lo exige CLAUDE.md. Hoy hay 5 procesos y 2 ramas, así que no se activa. **No corregido**: no hay caso demostrado.

## Etapa C — Cobertura real de SuelosAR (solo lectura)

- Inventario: 106 archivos `*_test.dart` en `test/` y 16 en `integration_test/`.
- `skip:` condicionales y explícitos: 7 archivos. Ninguno desactiva una prueba sin condición: gg12 y las pruebas de plataforma se omiten por `Platform`, la prueba live de TLS por `SUELOSAR_RUN_LIVE_TLS_TEST`, la prueba de sincronización por `SUelosAR_SYNC_E2E_TEST` y el harness HTTP local por `_localHarnessOnly`.
- No hay aserciones triviales (`expect(true, isTrue)` o similares).
- Las 75 referencias a archivos de prueba que aparecen en las notas del catálogo existen en el repositorio original.
- Pruebas de integración ejecutadas en esta jornada: 8 de las 16 (las siete de 5C más `santa_fe_pdf_viewer_test`), en Windows y Android. Las ocho restantes no se corrieron.
- Diferencias detectadas entre copia y original: solo las de 5C. La copia tiene además `test/services/pmtiles_integrity_test.dart`, `test/accessibility/pdf_viewer_controls_a11y_test.dart`, `test/gis/soil_engine_parity_contract_test.dart` y `tool/native_tests/rollback_harness.cpp`, que no están en el original. Esas pruebas no se incorporaron ni se ejecutaron en el original.

No se modificó código ni pruebas del original en esta etapa.

## Etapa D — Problemas abiertos de mayor prioridad

1. **Visor PDF, Rafaela (página 493):** resuelto en ambas plataformas. Ver `ATLAS_VALIDACION_FASE5D.md`, sección 5.
2. **PDF → mapa (símbolos):** no resuelto. Reproducido de nuevo en la copia. Clasificado como E (causa indeterminada). Ver sección 8 de `ATLAS_VALIDACION_FASE5D.md`.
3. **Lifecycle de cámara:** falla en el original por expectativas desactualizadas (conteo de capas y tiempo de espera). El síntoma no se evalúa en el original.
4. **Sincronización de mediciones:** pasa en Android, falla en Windows por una expectativa de plataforma. Pendiente confirmar la intención con el autor.
5. **PMTiles:** los tres archivos locales del original coinciden con su `.sha256`. Descarga, apertura y recuperación offline se validan parcialmente con las pruebas `pmtiles_delivery_*` (aprobadas en ambas plataformas). La integridad automatizada (`pmtiles_integrity_test.dart`) no está en el original.
6. **Catálogo PDF (series, códigos, archivos):** las pruebas de resolución (`pdf_series_name_resolution_test`, `series_pdf_ambiguity_test`, `santa_fe_pdf_resolution_order_test`) pasan en el host. Solo se verificó contra el PDF real la serie Rafaela (`RAF`, página 493). No se comprobó cada código del índice contra su archivo ni el catálogo de otras provincias.
7. **Instalación, actualización y rollback en Windows:** no se ejecutaron en esta jornada. El catálogo registra QA previo en Hyper-V (16/11/2026, rama `main`), que no se reproduce aquí. Las pruebas de rollback del original no se corrieron.
8. **Diferencias entre motores GIS:** MapLibre y FlutterMap tienen pruebas separadas. El motor por defecto es FlutterMap en todas las plataformas; MapLibre se activa con `SUelosAR_MAPLIBRE_NATIVE`. Las pruebas de MapLibre se omiten donde no aplican.

## Cierre

- Atlas: un defecto documental corregido con su prueba de regresión (`scripts/check-doc-counts.mjs`). Sin cambios en el catálogo ni en los datos generados.
- SuelosAR: ninguna modificación de código ni de pruebas en esta jornada. Solo ejecución de pruebas, lectura y cálculo de hashes.
- Pruebas y resultados: ver `ATLAS_VALIDACION_FASE5D.md`.
- Estado final: ver `ATLAS_ESTADO_FINAL.md`.
