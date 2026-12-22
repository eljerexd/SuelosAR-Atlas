# Vista «Panel» de SuelosAR Atlas: Bugs e Ideas

La vista «Panel» (tercer botón de Lista / Mapa / Panel) tiene recuadros independientes: hoy **Bugs** y **Ideas nuevas**. La vista inicial de Atlas es el Mapa en escritorio y la Lista en móvil; el Panel se abre desde su botón.

## Panel de Bugs

Lo dibuja `assets/control.js`; las reglas, en `assets/control-model.mjs` (sin DOM). La fuente oficial es `data/atlas_bugs.json`.

- Encabezado **BUGS — SUELOSAR** y botón **+ Reportar bug**.
- Lista agrupada en **Abiertos** y **Posibles**, ordenada por prioridad. Cada bug muestra título, prioridad, número y plataformas.
- Al tocar un bug se despliega debajo: «Marcar como arreglado», «Copiar encargo», qué pasa, posible causa (o «Pendiente de investigar»), impacto, cómo reproducirlo, a qué afecta (con salto al mapa) y estado.
- «Ver cerrados y corregidos (n)»: quedan ocultos por defecto.
- Al pie: cuántos hay en el registro y cuántos en este navegador, con exportar e importar.

## Copiar encargo

Copia un texto listo para pegar en Claude Code. Está en cada bug, en cada tarjeta del mapa (menos la central) y en cada idea pendiente. Lo arma `assets/encargo-model.mjs` con lo cargado en Atlas; no inventa datos ni ejecuta nada. Si el navegador no deja copiar, muestra el texto seleccionado.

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

- Pruebas: `tests/control.test.mjs`, `tests/control-importacion.test.mjs`, `tests/encargo.test.mjs`, `tests/ideas.test.mjs`, `tests/panels.test.mjs` y la parte de panel de `tests/atlas.test.mjs`.
- `node scripts/bugs.mjs validar`: sin errores.
- En un navegador de prueba (Edge sin ventana, 1440 × 900): reportar, marcar como arreglado y deshacer, copiar encargo, anotar ideas, guardar en un archivo, recargar, perder el permiso, mover y estirar paneles.
- No verificado: las ventanas de Windows para elegir o exportar archivos, ni la sincronización de Drive u OneDrive.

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
