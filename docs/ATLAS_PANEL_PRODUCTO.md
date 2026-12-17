# Panel de SuelosAR Atlas: BUGS

Estado al 2026-12-17. La vista «Panel» (tercer botón de Lista / Mapa / Panel) es una vista independiente y solo muestra los bugs de SuelosAR. La vista inicial de Atlas es el Mapa en escritorio y la Lista en móvil; el Panel se abre desde su botón. Lo dibuja `assets/control.js`; las reglas, en `assets/control-model.mjs` (sin DOM). La fuente oficial es `data/atlas_bugs.json`.

## Qué muestra

- Encabezado **BUGS — SUELOSAR** dentro de un recuadro rojo.
- Botón **+ Reportar bug**.
- Lista vertical compacta, ordenada por prioridad (Crítica, Alta, Media, Baja, y al final los posibles sin prioridad). Cada bug muestra: prioridad, título, estado, descripción breve, posible causa (o «Pendiente de investigar») y de dónde viene: «Registro oficial» o «Solo en este navegador».
- Al hacer clic en un bug se despliega un detalle sencillo: descripción, causa, plataforma, versión, fecha y captura.
- «Ver cerrados y corregidos (n)»: los bugs corregidos o cerrados quedan ocultos por defecto.

## Reportar un bug

Campos obligatorios: **título**, **descripción** y **prioridad** (crítica, alta, media, baja). Opcionales: plataforma y captura (ruta o enlace). La fecha se toma de hoy y el estado inicial es «Abierto». No se pide la causa. El reporte se guarda en este navegador y aparece en la lista; persiste al recargar la página.

## Dónde se guarda cada cosa

- **Registro oficial** (`data/atlas_bugs.json`): los bugs incorporados por el equipo, con sus evidencias y su historial. Atlas no escribe en ese archivo.
- **Solo en este navegador** (localStorage, clave `atlas.bugs-locales.v1`): los reportes hechos desde la página. No están en el registro oficial hasta exportarlos («Exportar reportes locales (JSON)») e incorporarlos con `node scripts/bugs.mjs importar <archivo>`.
- No hay sincronización automática. El pie del Panel dice cuántos hay de cada tipo.

Si se borra el almacenamiento del navegador, los reportes locales se pierden: exportarlos antes.

## Reglas que siguen aplicando (en el archivo oficial y el script)

- Prioridad P0 a P3, con su significado en `data/atlas_bugs.json`. Las prioridades cargadas son propuestas hasta que el responsable las confirme.
- La causa es hipótesis hasta que haya evidencia. Un FAIL de prueba sin defecto demostrado queda como posible bug, sin prioridad.
- Un bug se cierra solo con una validación posterior a la corrección, con evidencia (`scripts/bugs.mjs`).
- Un problema que vuelve a aparecer suma una ocurrencia al bug existente (`scripts/bugs.mjs ocurrencia`).

## Migración

- **B-001** (descarga por provincia), **B-002** (PDF → mapa, unión de P-001 y P-002), **B-003** y **B-004** (posibles) se conservan con sus evidencias, fechas y estados. Ver `data/atlas_problemas.json` (campo `migratedTo`).
- Conflicto abierto **C-08**: PR-001 registra PASS en celular estable para la prueba del síntoma de B-002, pero el bug sigue abierto. La decisión es del responsable.

## Verificación

- `node --test tests/control.test.mjs tests/atlas.test.mjs`: 69 de 69 pasan.
- `node scripts/bugs.mjs validar`: sin errores.
- Navegador: reporte con campos vacíos (muestra los tres errores y conserva lo escrito), reporte válido (aparece en la lista como «Solo en este navegador»), recarga (persiste), detalle, «Ver cerrados». Escritorio y celular 375×812 sin desplazamiento horizontal. Lista, Mapa y ficha sin errores de consola.
- No verificado: el diálogo de archivo del sistema para exportar e importar.
