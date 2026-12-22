# Panel de SuelosAR Atlas: BUGS

Estado al 2026-12-17. La vista «Panel» (tercer botón de Lista / Mapa / Panel) es una vista independiente y solo muestra los bugs de SuelosAR. La vista inicial de Atlas es el Mapa en escritorio y la Lista en móvil; el Panel se abre desde su botón. Lo dibuja `assets/control.js`; las reglas, en `assets/control-model.mjs` (sin DOM). La fuente oficial es `data/atlas_bugs.json`.

## Qué muestra

- Encabezado **BUGS — SUELOSAR** dentro de un recuadro rojo.
- Botón **+ Reportar bug**.
- Lista vertical compacta, ordenada por prioridad (Crítica, Alta, Media, Baja, y al final los posibles sin prioridad). Cada bug muestra: prioridad, título, estado, descripción breve, posible causa (o «Pendiente de investigar») y de dónde viene: «Registro oficial» o «Solo en este navegador».
- Al hacer clic en un bug se despliega un detalle sencillo: descripción, causa, plataforma, versión, fecha y captura.
- «Ver cerrados y corregidos (n)»: los bugs corregidos o cerrados quedan ocultos por defecto.

## Marcar como arreglado

En la ficha de cada bug sin cerrar hay un botón **«✓ Marcar como arreglado»**. Es la confirmación del responsable: el bug pasa a «Cerrados y corregidos» sin pedir motivo ni captura. **«Deshacer»** (en el aviso) o **«Volver a abrir»** (en la ficha) lo revierten.

- La marca se guarda en este navegador, aparte de los reportes locales: si el registro oficial suma datos, se siguen viendo.
- Si después se registra una **nueva detección** del mismo bug, vuelve a abrirse y la ficha lo avisa.
- No cambia el estado ni la validación de las tarjetas del mapa.
- Para pasarla al archivo oficial: «Exportar cambios de este navegador (JSON)» y `node scripts/bugs.mjs importar archivo.json`, que cierra el bug con motivo `confirmado_usuario`.

## Reportar un bug

Campos obligatorios: **título**, **descripción** y **prioridad** (crítica, alta, media, baja). Opcionales: plataforma y captura (ruta o enlace). La fecha se toma de hoy y el estado inicial es «Abierto». No se pide la causa. El reporte se guarda en este navegador y aparece en la lista; persiste al recargar la página.

## Dónde se guarda cada cosa

- **Registro oficial** (`data/atlas_bugs.json`): los bugs incorporados por el equipo, con sus evidencias y su historial. Atlas no escribe en ese archivo.
- **Solo en este navegador** (localStorage, clave `atlas.bugs-locales.v1`): los reportes hechos desde la página. No están en el registro oficial hasta exportarlos («Exportar cambios de este navegador (JSON)») e incorporarlos con `node scripts/bugs.mjs importar <archivo>`.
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

## Panel «Ideas» (al lado de Bugs)

La vista «Panel» tiene dos recuadros: **Bugs** y **Ideas nuevas** (`assets/ideas.js`, reglas en `assets/ideas-model.mjs`).

- Solo el **título** es obligatorio. Opcionales: detalle, tipo y parte de la app.
- Tipos, cada uno con forma, color y texto: Función nueva (rombo violeta), Mejora (cuadrado celeste), Diseño (círculo rosa), Datos y mapas (triángulo ocre).
- Acciones: «★ Pasar a próximas», «Marcar como hecha», «Descartar», «Editar» y «Copiar encargo» (pide un plan antes de escribir código). Las hechas y descartadas quedan ocultas; desde ahí se pueden recuperar o borrar, con «Deshacer».
- Sin archivo elegido se guardan **solo en este navegador** (clave `atlas.ideas.v1`). No hay archivo oficial de ideas en el repositorio.
- **Guardar en un archivo** (`assets/ideas-file.js`, solo Edge o Chrome de escritorio): «Crear archivo…» o «Usar uno que ya tengo…». Puede estar en una carpeta de Drive o OneDrive, que lo sincroniza; Atlas no se conecta a ninguna cuenta. No elegir una carpeta de SuelosAR.
  - Cada cambio lee el archivo, aplica el cambio y lo vuelve a escribir. Si otra computadora lo modificó, vale el archivo; los cambios hechos acá sin permiso se suman (lógica en `reconcile`, `ideas-model.mjs`).
  - Al reabrir Atlas el navegador puede pedir permiso otra vez: «Reconectar archivo». Mientras tanto se guarda en el navegador.
  - Un archivo que no es de ideas no se sobrescribe. «Desconectar» no lo borra.
  - No probado: las ventanas de Windows para elegir el archivo, ni la sincronización de Drive o OneDrive.
- Copias sueltas: «Exportar ideas (JSON)» e «Importar ideas (JSON)».
- Una idea no agrega nodos al mapa ni cambia estados.

## Mover y estirar los paneles

Los paneles están fijos. Con **«✎ Editar paneles»** (arriba a la derecha) se habilita acomodarlos, y con **«✓ Listo»** o Esc vuelven a quedar fijos. Al abrir Atlas siempre arrancan fijos. En escritorio (desde 761 px de ancho), en modo edición, cada panel se acomoda a gusto (`assets/panels.js`, medidas en `assets/panels-model.mjs`):

- **Mover:** arrastrar por la barra del título.
- **Estirar o achicar:** por el borde derecho, el de abajo o la esquina. Mínimo 320 × 240 px; todo se ajusta a múltiplos de 10 px.
- **Teclado:** con el foco en «⠿», flechas para mover y Mayús + flechas para el tamaño.
- El panel que se toca pasa al frente. Se pueden superponer.
- La disposición queda en este navegador (`atlas.panel-layout.v1`). «Restablecer» (visible al editar) vuelve a la inicial.
- En el teléfono siguen apilados. Un panel nuevo se suma agregándolo a la lista de `arrange(...)` en `atlas.js`.
