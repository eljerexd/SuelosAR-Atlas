# SuelosAR Atlas — Arquitectura

Documento técnico de Atlas. Describe lo que realmente existe en este repositorio. Para reglas de trabajo ver `CLAUDE.md`; para procedimientos ver `docs/ATLAS_MAINTENANCE.md`.

## 1. Objetivo

Mapa interactivo del ecosistema SuelosAR: funcionalidades, organización, relaciones, estado de implementación y actividad reciente del repositorio `eljerexd/suelosar` (ramas `main` y `beta`).

## 2. Tecnologías

| Capa | Tecnología | Motivo |
|---|---|---|
| Página | HTML, CSS y JavaScript vanilla (ES modules) | Sin build, sin dependencias, fácil de mantener. |
| Datos manuales | JSON (`data/atlas_catalog.json`) | Sin parser extra; editable a mano. |
| Datos automáticos | JSON generado (`data/generated/repo_status.json`) | Salida de `git` sobre el repositorio de SuelosAR. |
| Scripts | Node.js ≥ 18, sin dependencias npm | Solo módulos estándar (`child_process`, `fs`, `http`). |
| Automatización | GitHub Actions | Programada cada 6 h y manual. |
| Publicación | GitHub Pages (artefacto estático) | Sin servidor propio. |

No hay base de datos, backend propio, autenticación propia, framework de interfaz ni dependencias de estilo. El rediseño de 2026-12 se hizo sin agregar ninguna librería.

## 3. Estructura de carpetas

```
SuelosATLAS/
├── index.html                    Página (única): encabezado, explorador con estado del proyecto, panel de detalle, pie
├── assets/
│   ├── atlas.css                 Sistema visual (tokens, componentes, responsive, movimiento reducido)
│   ├── atlas.js                  Lógica: mapa, lista jerárquica, panel, buscador, resumen, datos
│   ├── local-project.js          Proyecto local: selector de carpeta, permiso, revisión cada 15 min, diálogo
│   ├── local-scan.js             Lector de solo lectura (Git, exclusiones, análisis); sin DOM, también corre en Node
│   ├── control.js                Panel de bugs: un recuadro dentro de la vista «Panel», que es una grilla preparada para sumar otros paneles (ver renderProduct en atlas.js). Lista por estado, ficha desplegable y enlace a las tarjetas afectadas
│   ├── ideas.js                  Panel «Ideas», al lado del de bugs (localStorage atlas.ideas.v1)
│   ├── panels.js                 Mover y estirar los recuadros de la vista «Panel»
│   ├── panels-model.mjs          Medidas y disposición guardada; sin DOM
│   ├── ideas-file.js             Guardado de las ideas en un archivo elegido por el usuario (File System Access API)
│   ├── ideas-model.mjs           Tipos, grupos, importar y exportar ideas; sin DOM
│   ├── encargo.js                Botón «Copiar encargo» de las fichas del mapa y de bugs
│   ├── encargo-model.mjs         Texto del encargo para Claude Code, armado desde el catálogo y el registro de bugs; sin DOM
│   ├── control-model.mjs         Reglas del Panel de bugs (prioridades, estados, cierre, reporte rápido, importación); sin DOM, corre en Node
│   └── product-model.mjs         Cálculos base compartidos (catálogo de funcionalidades, advertencias, pendientes)
├── data/
│   ├── atlas_catalog.json        Catálogo manual (nodos, estados, pendientes, colores de categoría)
│   ├── atlas_problemas.json      Problemas con tipo (confirmado, potencial, validación, desarrollo) e impacto
│   ├── atlas_bugs.json           BUG TRACKER: fuente única de bugs, posibles bugs y ocurrencias (schemaVersion 3)
│   ├── atlas_validaciones_manuales.json  Verificaciones manuales (MV-xxx) y su estado oficial
│   ├── atlas_pruebas_dispositivo.json    Registros de celular (PF-xxx / PR-xxx), versión estable
│   ├── atlas_historial.json      Auditorías y cambios, con tipo (auditoría, prueba, validación, cambio)
│   ├── atlas_snapshots.json      Mediciones fechadas de los indicadores (no editar a mano)
│   ├── atlas_conflictos.json     Datos que no coinciden entre fuentes, con la decisión pendiente
│   └── generated/
│       └── repo_status.json      Datos automáticos del repositorio (no editar a mano)
├── scripts/
│   ├── update-atlas-data.mjs     Genera repo_status.json leyendo el clon de SuelosAR (solo lectura)
│   ├── bugs.mjs                  Registro de bugs: validar, listar, ocurrencia, estado, prioridad, importar
│   ├── validate-catalog.mjs      Valida el catálogo (ids, estados, categorías, evidencia, dependencias)
│   └── serve.mjs                 Servidor estático local (127.0.0.1)
├── .github/workflows/
│   └── update-atlas.yml          Actualización programada, commit de datos y publicación en Pages
├── docs/
│   ├── ATLAS_ARCHITECTURE.md     Este documento
│   └── ATLAS_MAINTENANCE.md      Procedimientos
├── CLAUDE.md                     Reglas permanentes para sesiones de Claude Code
└── README.md                     Inicio rápido
```

## 4. Modelo de datos

### 4.1 `data/atlas_catalog.json` (manual)

- `project`: nombre, `tagline`, repositorio, `branchesToTrack`, `defaultBranch` (rama inicial de la página) y `scope` (alcance de los datos, mostrado en la página).
- `statuses`: los seis estados con su etiqueta y significado.
- `categories`: nombre y color de cada categoría (central, gis, edafologia, sync, app, infra, dist, dev, pend). La interfaz muestra solo el nombre; el color del catálogo no se pinta.
- `root`: nodo central `SUELOSAR`. Sus `children` son las ramas principales (01 a 10).
- Cada nodo tiene: `id` (ASCII, único), `title`, `description`, `status`, `category` (los hijos heredan la del padre), `paths` (rutas relativas al repositorio de SuelosAR), `localOnlyPaths` (cuando aplica), `dependencies` (ids de otros nodos), `notes`, `pending`, `evidence` (obligatorio si el estado es `IMPLEMENTADO`) y `children`. Solo la raíz y un nodo tienen `subtitle`.

Estados (`status`):

| Clave | Etiqueta | Significado |
|---|---|---|
| `IMPLEMENTADO` | Implementado | Existe y su funcionamiento está verificado. Requiere `evidence`. |
| `PARCIAL` | Parcial | Existe, pero incompleto. |
| `EN_DESARROLLO` | En desarrollo | Trabajo iniciado. |
| `PENDIENTE` | Pendiente | No implementado. |
| `INVESTIGAR` | Investigar | Falta verificar información o localizar recursos. |
| `VALIDACION_PENDIENTE` | Validación pendiente | Hay implementación, pero falta evidencia o prueba. |

El rediseño no cambió ningún estado. Los colores de dos categorías (`central`, `edafologia`) se ajustaron por contraste; ver sección 6.11.

Tipo de nodo (`kind`, solo en hojas, desde la auditoría Fase 2 de 2026-12-16):

- `funcionalidad` (valor por omisión): cuenta en las tarjetas de estado y en el desglose por alcance de plataforma.
- `herramienta`: QA, build, datos o benchmarks de desarrollo. No cuenta en las tarjetas.
- `estructura`: carpetas del proyecto o listas de seguimiento. No cuenta en las tarjetas.

Alcance de plataforma (`platforms.scope`): `shared`, `android`, `windows`, `different`, `unverified`, `na`. Cada funcionalidad aparece una sola vez en el catálogo y cuenta una sola vez en el desglose.

Criterio de `PARCIAL`: se usa cuando falta un componente identificado o hay un fallo documentado sin corregir. Si el código existe y solo falta validarlo, el estado es `VALIDACION_PENDIENTE`.

Dos dimensiones por funcionalidad (desde la auditoría Fase 2b de 2026-12-16). Son independientes del `status` y lo complementan; el `status` no se reemplaza:

- `implementation`: `no_implementado`, `parcial` o `completa`. Se evalúa solo con el código: `completa` significa que los componentes están presentes y conectados, sin decir nada de pruebas. Un `parcial` exige `implementationNote` con lo que falta.
- `validation`: `no_probado` (se muestra como «Pendiente»), `automatizadas`, `ejecutadas`, `funcional`, `produccion`, `fallida` o `inconclusa`. Mide la evidencia de prueba. `automatizadas` = hay archivos de prueba, no que se hayan ejecutado. `ejecutadas`, `funcional`, `fallida` e `inconclusa` exigen `validationNote` con la fuente, el alcance y el snapshot (si no es el commit auditado, decirlo). `fallida` = un defecto confirmado y abierto en el código bajo prueba. `inconclusa` = se intentó la comprobación y no permite afirmar ni que pase ni que falle. `funcional` exige confirmación del responsable (`validationEvidence.userConfirmation`) o QA local registrado. `produccion` exige la misma nota y hoy no se usa en ninguna funcionalidad. `no_aplica` (se muestra como «No aplica») solo es válido en nodos de `kind: estructura` (carpetas, ramas, documentación): no son funcionalidades, no cuentan en los totales de funcionalidades ni se presentan como validadas; su `implementation` puede ser `completa` y, si el estado es IMPLEMENTADO, conserva el check verde.
- Las etiquetas y significados están en `dimensions` de `data/atlas_catalog.json`.
- `IMPLEMENTADO` (status) exige `implementation: completa`. Una funcionalidad puede tener `implementation: completa` y `validation: automatizadas` (o `no_probado`) sin que eso sea un error: significa que la validación está pendiente.
- Las tarjetas de estado siguen usando `status`. El resumen de la vista general muestra las dos dimensiones por separado: implementadas, parciales, pendientes de desarrollo (no implementadas), pendientes de validación (sin `funcional` ni `produccion`) e implementadas con validación pendiente.
- Las dimensiones solo aplican a funcionalidades. Herramientas y estructura no las llevan.

### 4.2 `data/generated/repo_status.json` (automático)

Generado por `scripts/update-atlas-data.mjs`:

- `generatedAt`, `source` (repositorio público).
- `branches.<main|beta>`:
  - `available`, `head` (hash, fecha, asunto del último commit), `version` (de `pubspec.yaml`).
  - `dependencies`: dependencias declaradas en `pubspec.yaml` con su versión.
  - `topLevelDirs` (solo carpetas de primer nivel), `rootFiles` (archivos sueltos de la raíz), `snapshotSchema` (versión del formato; un snapshot de otra versión no se compara para carpetas eliminadas o nuevas), `counts`: archivos Dart en `lib/`; PDF de Buenos Aires en `assets/pdfs/` (`pdfFilesBuenosAires`) y de otras provincias (`pdfFilesOtherProvinces`); PMTiles versionados; pruebas; documentos en `docs/`; migraciones SQL.
  - `recentCommits`: últimos 25 commits.
  - `lastSnapshot`: cambios desde la última ejecución: `since`, archivos cambiados (hasta 150), módulos afectados, archivos nuevos cartográficos o PDF, cambios en pruebas, cambios de dependencias y de estructura de carpetas.
- `history`: registro de cada cambio de `head` por rama (evolución del proyecto, hasta 200 entradas).
- `nodeActivity`: por nodo del catálogo, último commit que tocó sus `paths`, por rama.
- `missingPaths`: rutas del catálogo que no existen en el repositorio remoto (debe quedar vacío salvo que haya una ruta mal escrita).
- `localOnly`: rutas declaradas en `localOnlyPaths` del catálogo. Son archivos que existen en el equipo de build pero están excluidos de Git por diseño (hoy: `assets/maps/soil_polygons.pmtiles` y su `.sha256`). No se verifican desde el repositorio remoto.

Los autores de los commits no se publican: solo hash, fecha y asunto. Un snapshot sin cambios reales no reescribe el archivo (solo cambia `generatedAt` si hay otra modificación), para no generar commits vacíos.

### 4.3 Campos de plataforma y procesos (aditivos, opcionales)

- Nivel superior: `platforms` (Android y Windows, con descripción), `availability` (las seis etiquetas de disponibilidad más «No aplica») y `relationKinds` (técnica, flujo de datos, conceptual, plataforma: estilo y significado).
- Cada nodo puede tener `platforms`: `{ scope, note, evidence[], android?, windows? }`. `scope` vale `shared`, `android`, `windows`, `different`, `unverified` o `na`. Las reglas las comprueba `scripts/validate-catalog.mjs`: los alcances `shared`, `android`, `windows` y `different` exigen `evidence` (rutas que existen en SuelosAR); `different` exige `implementation` en ambas plataformas; `android` no lleva variante `windows` y viceversa.
- Ramas de plataforma: `plat-android` (11) y `plat-windows` (12), con `platformBranch`, `includes` (componentes compartidos que usa; son referencias a nodos existentes, nunca copias), `limitations` y sus propias funcionalidades.
- `relations`: `[{ to, kind, label }]` entre nodos. Se dibujan solo al seleccionar el nodo.
- `processes`: cinco recorridos, cada uno con `steps` de la forma `{ node?, from?, kind?, text, evidence[] }`. Un paso sin `node` se explica solo con texto.

## 5. Flujo de datos

```
SuelosAR (GitHub, público)
        │  git fetch (historial completo, ramas main y beta)
        ▼
scripts/update-atlas-data.mjs ──► data/generated/repo_status.json
                                          │
data/atlas_catalog.json ──────────────────┤
                                          ▼
                        index.html + assets/atlas.js + assets/atlas.css
                        (encabezado, resumen, mapa/lista, panel, buscador)
```

Reglas de cálculo en el navegador:

- El resumen cuenta por estado solo las **funcionalidades**: nodos hoja con `kind` «funcionalidad» (71 al 17 de diciembre de 2026). Las 11 herramientas y los 7 elementos de estructura también son hojas, pero se cuentan aparte y no tienen tarjeta. Los 14 nodos estructurales (raíz, ramas y agrupadores) tienen estado asignado, pero no se suman a las tarjetas. La línea del resumen dice cuántos nodos tienen estado asignado (103 de 103) y cuántos son estructurales.
- Fechas, commits y actividad vienen de `repo_status.json`.
- No se muestran porcentajes de avance.

## 6. Página: sistema visual, componentes y comportamiento

### 6.1 Zonas

| Zona | Elementos | Dónde está |
|---|---|---|
| A. Encabezado | Logo y nombre; indicador «Proyecto local» (estado del lector, sección 13) y «GitHub» (verde si hay datos del repositorio); buscador; vistas Lista/Mapa | `header.app-bar` |
| B. Estado del proyecto | Seis chips compactos (cifra, color y nombre del estado) junto a «Procesos», siempre visibles y sin desplegarse. Tocar uno activa el filtro del mapa (pasa a Mapa, expande las ramas necesarias, resalta sus funcionalidades y las encuadra; si no caben todas a la vez, centra la primera y ofrece Anterior/Siguiente con el contador). Tocar el mismo otra vez, o «Quitar filtro», vuelve a la vista general. «Validación pendiente» es la dimensión de validación: cuenta las funcionalidades sin validación funcional ni de producción, sea cual sea su implementación. Las cifras y sus definiciones están en la ficha de bienvenida («Cómo se cuenta»). | `#stat-grid` dentro de `.toolbar__status` |
| C. Explorador | Selector de plataforma (General, Android, Windows), acciones (Vista general, Expandir rama, Contraer todo, Procesos), ubicación en migas y aviso de la vista (en escritorio flotan sobre el mapa y solo aparecen cuando dicen algo), mapa o lista, ayuda de primera visita, leyenda plegable | `section.explorer` |
| D. Detalle | Información del nodo, o resumen del ecosistema si no hay selección | `aside.detail` |

El pie (`footer.foot`) muestra el alcance corto, la fecha de los datos de Git y el commit, y el selector «Rama de Git» (`main` o `beta`; no son las ramas del mapa, que son módulos). El alcance completo está en la ficha («Alcance de los datos»).

### 6.2 Sistema visual (tokens en `:root`, `assets/atlas.css`)

- **Superficies** (negro verdoso a verde grisáceo): `--bg` `#0a100d`, `--bg-2` `#0d1612`, `--surface` `#121d18`, `--surface-2` `#18271f`, `--surface-3` `#20332a`.
- **Bordes**: `--line` `#26392f` (separadores decorativos) y `--line-2` `#56786a` (borde de controles y campos).
- **Texto**: `--text` `#e7efea`, `--text-2` `#b9cabf`, `--text-3` `#97ab9f`.
- **Marca**: `--brand` `#5fd1a0` (verde SuelosAR), `--brand-2` `#2e8a63`, `--focus` `#9ef3cc` (anillo de foco).
- **Estados**: `--st-IMPLEMENTADO` `#34d399`, `--st-PARCIAL` `#fbbf24`, `--st-EN_DESARROLLO` `#60a5fa`, `--st-PENDIENTE` `#d6d3d1`, `--st-INVESTIGAR` `#c084fc`, `--st-VALIDACION_PENDIENTE` `#94a3b8`. Cada estado se muestra con color **y** texto (pastilla con punto y etiqueta). Nunca solo color.
- **Color = estado**: el borde izquierdo de los nodos (mapa y lista) y el texto del estado usan el color del estado. Las categorías y las plataformas se muestran con su nombre en gris. Las líneas de relación son grises (`--map-line`, `--map-rel`) y se distinguen por el trazo; solo «En desarrollo» lleva color, porque es un estado.
- **Android y Windows**: `--os-android` `#b4e052` y `--os-windows` `#38d6f5`, distintos de los colores de estado y siempre junto al nombre. Se aplican al elegir la vista (botón, borde y fondo del mapa, conexiones) o un nodo de esa plataforma (borde, fondo, conexiones y ficha), y a las etiquetas «Solo Android» y «Solo Windows». La pestaña General usa el verde de marca.
- **Mapa**: tarjetas de módulo de 330 × 74 y de ítem de 240 × 88, con 26 px entre tarjetas y aire extra alrededor de cada rama abierta (`DIMS`). La columna más corta se centra respecto de la otra. A 1366 × 768 la vista general entra completa.
- **Centro del mapa**: rectángulo de 244 × 82 con marco y halo verdes (del color de la plataforma en Android y Windows), solo nombre y subtítulo. No muestra estado ni conteo; su estado se explica en la ficha.
- **Radios**: `--r-sm` 6 px, `--r` 10 px, `--r-lg` 14 px.
- **Tipografía**: «Segoe UI Variable Text» con `system-ui` de respaldo (sin fuentes externas). Escala: 11, 12, 13, 14, 16, 20, 24 px (`--fs-2xs` a `--fs-2xl`).
- **Espaciados**: múltiplos de 4 px (`--sp-1` a `--sp-6`).
- **Sombras**: `--shadow-1` (nodos y controles) y `--shadow-2` (hoja móvil, resultados).
- **Movimiento**: `--t` 160 ms (estados, colores), `--t-panel` 240 ms (hoja inferior). Con `prefers-reduced-motion: reduce` todas las transiciones duran 0 ms.
- **Área táctil**: `--hit` 44 px.

Reglas de color: fondo negro verdoso, superficies grisáceas, un solo color de acento (verde). Los colores de estado y categoría aparecen en bordes, pastillas y tarjetas de resumen, sin rellenos llamativos.

### 6.3 Componentes

| Componente | Clases | Notas |
|---|---|---|
| Botón | `.btn`, `--ghost`, `--primary`, `--icon`, `--on`, `--desk` | Estados hover, active, focus-visible, disabled (opacidad 0,55 y cursor no permitido). |
| Segmentado | `.seg` (`[aria-pressed]`) | Lista / Mapa. |
| Tarjeta de estado | `.stat` (`--c`) | Cantidad, etiqueta con punto de color y descripción. `title` con el significado completo. |
| Nodo del mapa | `.node`, `--root`, `--branch`, `--item` | Título sin truncar salvo 2 líneas; estado como texto de color, sin recuadro. Los módulos principales dicen «N de M implementadas» (funcionalidades, sin porcentajes). Con escala menor a 0,6 quedan solo título y estado, con letra más grande. `aria-current` marca la selección. |
| Expansión | `.toggle` | Botón `+` / `−` de 28 px visibles; área de toque de 44 px en pantalla (`::before` con `calc(44px / var(--s))`). |
| Pastilla de estado | `.pill`, `.pill--s-<ESTADO>` | Punto de color + texto. |
| Chip | `.chip`, `.chip--static` | Dependencias, nodos relacionados. Navegables con clic. |
| Tarjeta de detalle | `.card` | Sección con encabezado en mayúsculas. |
| Detalles técnicos | `.tech` (`details`) | Archivos y carpetas, plegados por defecto. |
| Buscador | `.search`, `.search__clear`, `.results`, `.results__group`, `.result`, `mark` | Combobox con `aria-activedescendant`. Botón «Limpiar búsqueda». |
| Ubicación (migas) | `.location`, `.crumb`, `.location__here` | Ruta del nodo seleccionado: SUELOSAR → rama → nodo. Vista general si no hay selección. |
| Ayuda de primera visita | `.help` | Solo por debajo de 961 px (en escritorio la ficha ya explica los pasos). Una línea, con botón «Entendido». Se recuerda en `localStorage` (clave `atlas.ayuda.v1`). |
| Resaltados | `.is-flash`, `.is-match` | `is-flash`: el nodo buscado o elegido se marca durante unos segundos. `is-match`: las funcionalidades que coinciden con el filtro llevan un contorno y un resplandor verdes; no cambian su borde ni su color de estado. Las ramas no coincidentes se atenúan, no se ocultan. Los criterios están en `assets/filter-model.mjs` (sin DOM, probado en `tests/filtros-estado.test.mjs`). |
| Lista jerárquica | `.tree`, `.tree-row`, `.tree-main`, `.tree-toggle` | Vista móvil (y alternativa en escritorio). |
| Leyenda | `.legend-box`, `.legend`, `.legend__item`, `.legend__cat` | Plegable. Estados con texto y definición. |
| Controles del mapa | `.map-controls` | Superpuestos sobre el mapa (abajo a la izquierda). |
| Hoja inferior | `.detail` con `.is-open` | Solo hasta 960 px. Asa, botón «Cerrar detalle». |

Tooltips: `title` en nodos, tarjetas de resumen y botones con texto corto. Los nodos también tienen `aria-label` completo.

### 6.4 Distribución de escritorio (más de 960 px)

- Encabezado de 56 px en una línea.
- Los chips de estado están **siempre visibles**. Desde 1700 px de ancho comparten fila con los filtros; por debajo bajan a una segunda. «Validación pendiente» va separada con la etiqueta «Del total:» porque es otra dimensión y no se suma a las demás. Cuenta solo lo construido: lo no implementado no tiene nada que validar. Los tipos de línea ya no se repiten en la barra: están en la leyenda.
- Altura del mapa medida (panel abierto, 2026-12-21): 902 px en 1920 × 1080 (83 %); 550 px en 1366 × 768 (72 %); 450 px en 1024 × 768 (59 %). La leyenda flota sobre el lienzo, abajo a la derecha, y no quita alto. Al abrir un recorrido, el mapa cede alto y el pie no se pisa.
- Explorador a la izquierda (el mapa ocupa el resto), panel de detalle de 360 px a la derecha.
- «Ocultar» en el panel lo cierra y el mapa ocupa todo el ancho. «Ver ficha» (en los controles del mapa) lo reabre.
- Sin desplazamiento vertical en 1366 × 768 ni en 1920 × 1080 (medido). Sin desbordes horizontales en 375, 390, 768, 1024, 1366 y 1920 de ancho.

### 6.5 Distribución móvil

- **Hasta 960 px**: el panel de detalle es una hoja inferior (`position: fixed`), con asa, botón de cierre y altura máxima de 56 vh (62 vh en 600 px o menos). Se abre al seleccionar un nodo. Se cierra con «✕» o con Escape.
- **Hasta 600 px**: vista de **lista** por defecto. El encabezado tiene una sola fila de marca, buscador y vistas («Lista | Mapa | Panel»), con la pastilla «Local» (proyecto local) a la derecha; GitHub y el botón de actualizar van al pie. Los filtros y acciones quedan detrás del botón «Filtros y acciones». Los chips de estado van en una franja horizontal desplazable. Todos los controles miden al menos 44 px de alto.
- Medido en 390 × 844: encabezado de 121 px (dos filas); barra de herramientas de 175 px con los chips en la franja. El encabezado y el pie no se encogen en el cuerpo flexible.
- La lista jerárquica es la vista principal del teléfono: muestra las ramas en vertical, con sangría por nivel, y `+`/`−` por nodo. No hay desplazamiento horizontal.
- El mapa en teléfono sigue disponible con el segmentado «Mapa». Usa `touch-action: none`: el arrastre sobre el mapa mueve el mapa y no la página.

### 6.6 Mapa

- **Disposición**: mapa mental de dos lados. La raíz queda al centro. Las ramas de la raíz alternan derecha e izquierda (la primera a la derecha, la segunda a la izquierda, y así). Los hijos se abren hacia afuera (`dir` 1 o −1 en `positions`). Así no queda una columna de 10 ramas que obligue a un zoom ilegible.
- **Tamaños por nivel**: raíz 244 × 100; rama 236 × 76; ítem 212 × 96 (dos filas de etiquetas: estado y disponibilidad). Separación entre filas de hojas: 110 px. Distancia entre niveles: 300 px.
- **Coordenadas**: se normalizan para que ningún nodo quede con coordenadas negativas.
- **Conexiones**: curvas SVG desde el borde del padre hacia el hijo. La conexión del nodo seleccionado y de su padre se resalta.
- **Estado inicial**: raíz y sus 12 ramas principales visibles. Se encuadran al cargar y al cambiar de tamaño.
- **Zoom y desplazamiento**: rueda del mouse (zoom hacia el cursor), arrastre para mover, pellizco en pantallas táctiles, botones «−», «+», «Ajustar» y «Centrar». Zoom entre 0,3 y 2,4.
- **Ajustar**: muestra todos los nodos visibles a la vez, aunque la escala baje de la de lectura (mínimo 0,3). El encuadre automático (al cargar o cambiar de vista) no baja de 0,9. En escritorio los controles y la leyenda van abajo al centro; en la vista general no se les reserva alto. Con ramas abiertas, el área considerada excluye la franja de los controles y, en móvil, la parte cubierta por la hoja.
- **Centrar**: al seleccionar, expandir o contraer un nodo, el mapa lo centra sin bajar la escala de legibilidad (0,8 en escritorio, 0,9 en móvil) y sin encuadrar el subárbol completo.
- **Reutilización de elementos**: al re-renderizar, los nodos existentes se actualizan en lugar de recrearse. El foco del teclado no se pierde al seleccionar o expandir.

### 6.7 Expansión y contracción

- Cada nodo con hijos tiene su propio `+` / `−`. Permite profundizar varios niveles.
- **«Expandir rama»** despliega solo el nodo seleccionado. Nunca expande todas las ramas a la vez. Solo se muestra cuando se puede usar.
- **«Contraer todo»** vuelve a mostrar solo la raíz y las ramas principales. Siempre está disponible, incluso sin ramas abiertas, porque no conviene deshabilitar un control sin motivo visible.
- **«Vista general»** deselecciona y muestra el resumen del ecosistema en el panel.
- La raíz no se contrae.

### 6.8 Buscador

- Busca en título, subtítulo, descripción, estado, categoría, rutas, pendientes y notas. Es insensible a mayúsculas y tildes. Todas las palabras deben aparecer. No usa ningún motor externo: solo el texto del catálogo.
- **Tipos de resultado**: módulos y funcionalidades, provincias y agrupadores (como «Buenos Aires»), archivos (si la coincidencia está en una ruta, se muestra «Archivo: …») y estados (con cuántas funcionalidades tienen ese estado).
- **Sugerencias**: al enfocar el buscador sin texto aparecen los módulos y los estados.
- **Conteo**: encima de los resultados, «N coincidencias». Si son más de 14, se indica cuántos se muestran.
- **Resaltado**: las palabras buscadas se marcan (`mark`) en el título, sin distinguir tildes.
- **Teclado**: ↓ y ↑ recorren resultados, Enter elige, Escape limpia el texto o cierra la lista. La tecla `/` enfoca el buscador desde cualquier lugar (fuera de campos).
- **Botón «Limpiar búsqueda»**: aparece cuando hay texto.
- **Sin resultados**: mensaje con el término buscado y ejemplos de qué buscar.
- **Al elegir un nodo**: se revelan sus ramas, se selecciona, se centra el mapa (o se desplaza la lista), se resalta el nodo y se abre su ficha. En móvil la hoja se cierra al enfocar el buscador para no tapar los resultados.
- **Al elegir un estado**: se muestra la ficha del estado (ver 6.14).

### 6.9 Panel de detalle

La ficha tiene **dos niveles**. El primero está pensado para quien no conoce el código; el segundo queda plegado.

**Nivel 1 (siempre visible), en este orden:**

1. Tipo de nodo (Nodo central, Módulo, Agrupador, Provincia o Funcionalidad), **nombre**, **categoría** y **estado**.
2. **Qué es**: campo `description`, en lenguaje sencillo.
3. **A qué módulo pertenece**: chip navegable al módulo. En un módulo, cuántos elementos agrupa.
4. **Para qué sirve en SuelosAR** y **Qué permite hacer**: solo si el catálogo tiene los campos opcionales `purpose` (texto) y `capabilities` (lista). Hoy el catálogo no los tiene, así que no aparecen. No se completan automáticamente ni se inventan (regla 4 de `CLAUDE.md`).
5. **Estado**: nombre del estado, su significado del catálogo y una frase de ayuda. Explica los seis estados en lenguaje llano.
6. **Sobre el nodo central** (solo en SUELOSAR): aclara que el estado del nodo central no es el estado del proyecto completo, sino el asignado a ese nodo en el catálogo.
7. **Ítems de esta rama** (si la hay): chips navegables y botón «Expandir esta rama» / «Contraer esta rama».

**Nivel 2 (plegado en «Información técnica: dependencias, archivos, observaciones y cambios»):**

- Dependencias (chips navegables).
- Nodos relacionados: rama o agrupador, nodos que dependen de este.
- Archivos relacionados: rutas del repositorio; las solo locales se marcan como «local» (excluidas de Git).
- Observaciones técnicas: evidencia (si existe) y notas.
- Última modificación detectada: fecha, asunto y hash del último commit que tocó sus rutas, por rama.
- Tareas pendientes.

La ficha se puede desplazar por dentro en la hoja móvil. Al cambiar de nodo, vuelve arriba.

**Sin selección**, la ficha muestra **cómo explorar el atlas** (pasos breves) y el **alcance de los datos**. Debajo, plegado, el resumen del repositorio: rama consultada (último commit, mensaje, versión), cambios desde la última consulta, módulos afectados, cambios detectados, actividad reciente e historial.

**Ficha de estado** (al tocar un chip de estado, un estado de la leyenda o un resultado de estado en la búsqueda): significado del estado, cuántas funcionalidades lo tienen (contadas solo entre los nodos sin subelementos), los nodos estructurales con ese estado, y las funcionalidades agrupadas por módulo, como chips navegables.

### 6.10 Lista jerárquica

- Vista móvil por defecto y alternativa en escritorio (segmentado «Lista»). Muestra la misma información que el mapa: todos los nodos, con el mismo `+`/`−`, estado, categoría y conteo.
- Usa la misma selección que el mapa. Al elegir un nodo se revela su camino, se desplaza a la fila y se abre el detalle.
- El foco del teclado se conserva al reconstruir la lista.

### 6.11 Interacciones, teclado, accesibilidad y contraste

- **Clic / toque** en un nodo o fila: selecciona.
- **Enter / Espacio** en un nodo enfocado: selecciona.
- **Flechas en el mapa**: ↓ ↑ recorren los nodos visibles del mismo nivel; la flecha «hacia afuera» (→ en el lado derecho, ← en el izquierdo) expande o entra al primer hijo; la contraria contrae o vuelve al padre.
- **Tab**: recorre encabezado, buscador, controles, nodos y panel.
- **Escape**: cierra el buscador y, en móvil, la hoja de detalle.
- **Etiquetas**: botones con texto o `aria-label`; el estado de expansión va en `aria-expanded`; la selección, en `aria-current`; el buscador es un combobox con `aria-activedescendant`.
- **Mensajes de estado**: la línea de expansión es `aria-live="polite"`.
- **Foco visible**: anillo `--focus` de 2 px en todos los controles.
- **Movimiento reducido**: `prefers-reduced-motion` elimina transiciones y animaciones.

Contraste (WCAG 2.x, calculado con script sobre los tokens del CSS y los colores del catálogo):

- Todos los textos (`--text`, `--text-2`, `--text-3`, `--brand`, `--focus`, estados dentro de sus pastillas) cumplen 4,5:1 sobre sus superficies. El texto más débil (`--text-3` sobre `--surface-3`) está en 5,5:1.
- Bordes de controles (`--line-2`, `#56786a`): 3,9:1 sobre el fondo y 3,5:1 sobre las superficies; cumplen 3:1 (WCAG 1.4.11).
- Los colores de categoría del catálogo cumplen 3:1 sobre `--surface` (se ajustaron `central` y `edafologia`), aunque la interfaz ya no los pinta. Las líneas del árbol tienen 4,1:1 sobre el fondo.
- Los separadores `--line` (`#26392f`, 1,6:1) son decorativos y no identifican ningún control.
- Botones deshabilitados: opacidad 0,55 y motivo en texto, como indica WCAG para controles no disponibles.

Seguridad del render: el contenido se escribe con `textContent` y nodos DOM. No se usa `innerHTML` con datos.

### 6.12 Área táctil

- Botones y filas de la lista: al menos 44 px de alto (en móvil).
- `+` del mapa: el botón visible mide 28 px, y su área de toque mide 44 px en pantalla con cualquier zoom. Se verificó con `elementFromPoint` en los bordes de la zona a escalas 0,35, 0,7 y 1 en 390 px.

### 6.13 Puntos de entrada en el código

| Qué cambiar | Dónde |
|---|---|
| Colores y tokens | `:root` en `assets/atlas.css` |
| Tamaños de nodo y separaciones | objeto `DIMS` en `assets/atlas.js` |
| Puntos de quiebre | `@media` en `assets/atlas.css` (960 px y 600 px) y `MQ` en `atlas.js` |
| Mapa (disposición, zoom, centrado) | `computeLayout`, `renderMap`, `drawLinks`, `fitBox`, `centerOn` en `atlas.js` |
| Lista jerárquica | `renderList`, `rowEl`, `childrenList` en `atlas.js` |
| Panel de detalle | `nodeDetail`, `statusDetail`, `overviewDetail`, `renderPanel` en `atlas.js` |
| Buscador | `buildSearchIndex`, `searchItems`, `renderResults`, `chooseResult`, `setupSearch` en `atlas.js` |
| Ubicación (migas) | `renderLocation` en `atlas.js`; estilos `.location`, `.crumb` |
| Navegación con destino | `goTo`, `select`, `showStatus`, `ensurePanelVisible` en `atlas.js` |
| Ayuda de primera visita | `setupHelp` en `atlas.js`; `#help` en `index.html` |
| Resumen y leyenda | `renderStats`, `renderLegend` en `atlas.js`; estilos `.stat`, `.toolbar__status`, `.legend` |
| Teclado del mapa | `onNodeKey` en `atlas.js` |
| Textos de la interfaz | `index.html` (estáticos) y `atlas.js` (dinámicos) |
| Explicaciones de cada estado | `STATUS_HELP` en `atlas.js` (la definición corta sale del catálogo, en `statuses`) |

### 6.14 Ubicación, estados y ayuda

- **Ubicación**: la barra bajo los controles muestra la ruta del nodo seleccionado, con cada rama como enlace (SUELOSAR → 01. Mapa GIS → Mediciones de distancia y superficie). Sin selección dice «Vista general del ecosistema». En móvil la etiqueta «Ubicación» se oculta para ganar espacio. La ficha de bienvenida deja plegadas «Cómo se cuenta», «Implementación y validación» y «Alcance de los datos». El indicador «Local» muestra «Monitor conectado» cuando no hay carpeta conectada en el navegador y el monitor local responde.
- **Navegar a un nodo relacionado** (chip, miga, resultado de búsqueda): se revelan sus ramas, se selecciona, se centra el mapa sin cambiar la escala si ya es legible, se resalta el nodo unos segundos y, en lista, se desplaza la fila. Si el nodo ya está a la vista, el mapa no se mueve.
- **Sin perder el mapa**: expandir o contraer un nodo mueve el mapa solo lo necesario para que el nodo y sus hijos inmediatos sigan a la vista. Seleccionar un nodo no mueve el mapa, salvo que venga de una navegación con destino.
- **Estados**: los seis estados se explican en la leyenda, en cada tarjeta del resumen (su descripción), en la ficha del nodo y en la ficha de estado. Tocar un chip de estado muestra su ficha; tocarlo otra vez vuelve a la vista general.
- **Conteos**: el resumen separa 71 funcionalidades (hojas con `kind` «funcionalidad», que son las que tienen tarjeta), 11 herramientas y 7 elementos de estructura (hojas sin tarjeta) y 14 nodos estructurales (la raíz, las 12 ramas principales y el agrupador «Buenos Aires»). Ambos tienen estado asignado; el texto lo explica debajo de las tarjetas. No hay porcentajes de avance.
- **Ayuda de primera visita**: una franja con dos líneas que explica cómo explorar, con botón «Entendido». Solo aparece por debajo de 961 px. Se muestra una sola vez por navegador (`localStorage`, clave `atlas.ayuda.v1`). No hay tutoriales ni ventanas emergentes. El texto cambia en móvil para mencionar el «+» y la lista.

## 7. Integración con GitHub

- Fuente: repositorio público `eljerexd/suelosar`. No requiere token porque es público; el workflow clona el repositorio con `actions/checkout` (lectura).
- No se publica ningún token en el navegador. El navegador solo lee archivos estáticos de Atlas.
- Si el repositorio de SuelosAR pasara a privado, el workflow dejaría de poder clonarlo sin un token de lectura. En ese caso habría que agregar un secreto de solo lectura en Actions (no en el navegador) y revisar esta decisión.

## 8. Automatizaciones

Workflow `.github/workflows/update-atlas.yml`:

1. **Schedule** cada 6 horas (UTC) y **workflow_dispatch** manual.
2. Clona Atlas y SuelosAR (`ref: beta`, `fetch-depth: 0`, para tener también `origin/main`).
3. Valida el catálogo.
4. Ejecuta el generador sobre el clon.
5. Commitea `data/generated/repo_status.json` solo si cambió.
6. Copia `index.html`, `assets/` y `data/` a `_site/` y lo publica en GitHub Pages.

El rediseño no modificó el workflow, el generador ni el formato de `repo_status.json`, así que la actualización automática sigue igual. El validador `scripts/validate-catalog.mjs` tampoco cambió.

Permisos: `contents: write` (solo para el commit de datos), `pages: write`, `id-token: write`.

## 9. Configuración

- Ruta del repositorio de SuelosAR para ejecución local: argumento `--repo <ruta-al-clon>` o variable de entorno `SUELOSAR_REPO`. En CI es la carpeta `suelosar` del workspace.
- Ramas consultadas: `project.branchesToTrack` en `data/atlas_catalog.json` (valor por defecto del generador; `--branches` lo sobrescribe). Rama inicial de la página: `project.defaultBranch`.
- Alcance: `project.scope` en `data/atlas_catalog.json` se muestra completo en la ficha («Alcance de los datos»). El pie muestra una versión corta.
- Límites del generador: 25 commits recientes, 150 archivos cambiados listados, 200 entradas de historial. Constantes en `scripts/update-atlas-data.mjs`.

## 10. Despliegue

- Publicación: GitHub Pages con fuente "GitHub Actions" (Settings → Pages → Build and deployment → Source: GitHub Actions). Estado: configurado en el workflow, **no verificado**. Hasta que el job `deploy` termine con éxito y la URL abra la página, no se considera publicado.
- Alternativa: cualquier hosting estático. La página no necesita servidor, pero sí servir por HTTP (no abrir con `file://`, porque `fetch` de los JSON no funciona así).

## 11. Seguridad

- Sin secretos en el código, en los JSON ni en el workflow. `validate-catalog.mjs` falla si el catálogo contiene palabras como `token`, `secret`, `password`, `api key` o URLs de servicios de backend.
- No se publican: código fuente de SuelosAR, PDFs, PMTiles, configuración de Supabase, claves de build, endpoints internos, nombres de autores de commits.
- El servidor local (`scripts/serve.mjs`) escucha solo en `127.0.0.1` y no sirve archivos fuera de la carpeta ni dotfiles de `.git`/`.github`.

## 12. Limitaciones conocidas

- La detección es estructural: no interpreta el código ni sabe si una funcionalidad funciona. Por eso el estado lo define una persona, con evidencia.
- `missingPaths` informa rutas del catálogo que no existen en el repositorio; no corrige nada.
- La API de GitHub no se usa: los datos vienen de `git`. Si se necesitan releases o issues, habría que agregar una consulta a la API (con `GITHUB_TOKEN` en Actions, nunca en el navegador).
- Nada de esto se ejecutó en GitHub: el workflow y Pages no fueron probados. La validación fue local (navegador, scripts y lectura del workflow).
- El YAML del workflow no fue analizado por un parser en este entorno. Revisar la primera ejecución en la pestaña Actions.
- El generador usa `origin/<rama>` del clon. Si el checkout de CI no trae la rama, el job falla; confirmarlo en la primera ejecución.
- **Interacción táctil no verificada en dispositivo real.** Las pruebas de toque se hicieron con emulación del navegador (tamaños de pantalla y eventos de puntero). El pellizco, el arrastre y el comportamiento de la hoja deben probarse en un teléfono.
- **Lectores de pantalla no probados.** Se revisaron roles, nombres y estados ARIA, pero no se verificó con NVDA, VoiceOver ni TalkBack.
- En 768 × 1024 el encabezado ocupa dos líneas por el ancho de la fecha y del commit.
- El mapa en teléfono usa `touch-action: none`; el arrastre sobre el mapa no desplaza la página.
- Con muchos nodos visibles, «Ajustar» achica el texto; para leer hay que acercar.
- Los chips de estado están siempre visibles; no hay resumen desplegable que reduzca la altura del mapa.
- La franja de ayuda ocupa unos 50 px en escritorio y unos 60 px en móvil hasta que se toca «Entendido». En 1366 × 768 reduce la altura del mapa a unos 385 px mientras esté visible.
- Los campos `purpose` y `capabilities` del catálogo están previstos en la ficha, pero el catálogo actual no los tiene. Hasta que se completen (con evidencia), la ficha solo muestra la descripción corta.
- En móvil, «Vista general», «Expandir rama» y «Contraer todo» van en una sola fila (se redujo una fila, pero no se quitó ninguna acción). «Ajustar» y los zooms siguen en los controles del mapa.

### 6.15 Plataformas: vistas, disponibilidad y comparación

- **Selector de vista** (General, Android, Windows): es un filtro sobre el mismo árbol. No duplica nodos. `viewSet()` decide qué se ve: *Android* y *Windows* muestran todo lo disponible en esa versión (alcance `shared`, `different` o el propio), su rama y sus `includes`, más los ancestros necesarios para llegar desde la raíz. Lo que está sin verificar (`unverified`) solo se ve en General. Los conteos de la barra de estado, las fichas de estado y «Cómo se cuenta» son los de la pestaña elegida.
- **General**: la bifurcación se ve en las ramas 11 y 12, que cuelgan de la raíz. Las conexiones de plataforma (trazo y punto) aparecen solo al seleccionar una de esas ramas o un componente que usan; así no cruzan el mapa.
- **Disponibilidad** en cada funcionalidad: pastilla con texto y color (Compartida, Solo Android, Solo Windows, Implementación diferente, Pendiente de verificar; «No aplica» no se muestra en el mapa). Las tarjetas no etiquetan «Compartida» (es lo habitual; la ficha y la leyenda lo indican).
- **Ficha**: sección «Disponibilidad por plataforma» con la evidencia revisada, y tabla «Comparación Android y Windows» con disponibilidad, implementación, archivos, dependencias, diferencias y estado de validación. Es una tabla simple, sin comparador.
- **Móvil**: el mismo selector, en una fila propia del panel superior, con botones de 44 px de alto.
- **Texto de cada vista**: `SCOPE_NOTES` en `assets/atlas.js`, visible debajo de la barra de herramientas.

### 6.16 Animaciones, relaciones y recorridos

- **Tipos de relación** (leyenda del panel): técnica (trazo sólido), flujo de datos (discontinuo), conceptual (punteado: no es ejecución) y plataforma (trazo y punto).
- **Al expandir**: el trazo se dibuja en 500 ms para el árbol y las dependencias sólidas; el resto se funde. Los nodos nuevos aparecen en 300 ms. Solo se animan las conexiones nuevas: al volver a seleccionar no se repiten.
- **Al seleccionar**: el nodo y sus conexiones directas quedan resaltados; el resto se atenúa (opacidad 0,85 en nodos y 0,42 en conexiones, para no ocultar nada; con un filtro de estado activo, lo que no coincide baja a 0,35). **Tocar el fondo** del mapa quita la selección y restaura todo, sin cambiar zoom ni posición.
- **Dependencias**: al señalar un chip de dependencia (puntero o foco) se dibuja el camino con su flecha y un punto que lo recorre dos veces (1,2 s). Al tocarlo se navega, y el camino se mantiene 1,8 s.
- **Recorridos** (botón «Procesos»): cinco procesos del catálogo, con anterior, reproducir/pausar, siguiente y velocidad (lenta 4,0 s, normal 2,6 s, rápida 1,4 s por paso). No mueven el mapa: al iniciar, abren las ramas necesarias y encuadran una sola vez. Cada paso lista sus fuentes en el código o la documentación.
- **Movimiento reducido**: con `prefers-reduced-motion` no hay trazos, fundidos ni puntos. Los recorridos siguen funcionando porque los controla el usuario.
- **No verificado**: no se probó en un dispositivo táctil real ni con lectores de pantalla.

## 7. Integración con GitHub

## 13. Lector local del proyecto SuelosAR

Atlas puede leer una copia local de SuelosAR desde el navegador, sin instalar servicios ni procesos en segundo plano. Implementado en `assets/local-scan.js` (núcleo, sin DOM) y `assets/local-project.js` (selector, permisos, interfaz). El indicador «Proyecto local» de la cabecera abre el diálogo con el detalle.

### 13.1 Qué hace

- **Conectar**: botón «Conectar proyecto local». Abre el selector nativo de carpetas (File System Access API, `showDirectoryPicker`) en modo solo lectura. Atlas no pide rutas manuales.
- **Validar**: antes de guardar nada comprueba `.git/`, `pubspec.yaml` con `name: suelosar` y que `.git/config` apunte a `github.com/eljerexd/suelosar`. Si no, muestra el motivo y no cambia la conexión actual.
- **Analizar** (primera vez: completo): lee el índice de Git (`.git/index`, versiones 2 y 3), calcula el hash de cada archivo como lo hace Git (SHA-1 del blob) y compara con el índice. Clasifica: modificado, nuevo (sin seguimiento) y eliminado. También lee `HEAD`, `origin/<rama>` y el mensaje del commit local cuando está suelto.
- **Analizar el código** (estático, sin ejecutar nada): imports entre módulos, clases, servicios (por nombre), canales de plataforma (`MethodChannel`), dependencias de `pubspec.yaml`, documentos, flujos de GitHub Actions y conteos de pruebas (no se ejecutan).
- **Revisar cada 15 minutos** mientras la página está abierta. La revisión es incremental: solo se reanalizan los archivos cuya fecha o tamaño cambió y los que los importan. Al volver a la pestaña, si ya venció el plazo, revisa de inmediato. «Actualizar ahora» hace lo mismo a mano.
- **Recordar**: el permiso y el inventario se guardan en IndexedDB de este navegador (`atlas-local-reader`). Al reabrir Atlas, si el navegador conserva el permiso, revisa de nuevo. Si pide confirmación, el botón «Reconectar» la pide con un clic. Si la carpeta ya no está, pide elegirla otra vez.

### 13.2 Permisos, seguridad y privacidad

- Solo lectura. Atlas no escribe en la carpeta, no ejecuta código del proyecto, no modifica Git ni SuelosAR.
- Nada sale del navegador: no hay envíos de red con datos del proyecto. El inventario guardado son metadatos (rutas, tamaños, fechas, hashes, nombres de clases y servicios, conteos); no guarda contenido de archivos.
- No se leen: `build/`, `.dart_tool/`, `node_modules/`, cachés, `keys/`, `.vscode/`, `.gradle/`, archivos `.env`, `key.properties`, `local.properties`, `google-services.json`, claves y keystores (`.jks`, `.keystore`, `.p12`, `.pem`, etc.), y binarios (PMTiles, PDF, imágenes, paquetes). Los sensibles y binarios solo se cuentan. Los binarios y los archivos de más de 8 MB se comparan por tamaño.
- Los archivos sensibles tampoco aparecen en la lista de cambios.
- El estado manual del catálogo no se modifica nunca. El lector no escribe `data/`.
- «Desconectar» borra la referencia a la carpeta y el inventario de este navegador.

### 13.3 Diferencias con GitHub

- Los datos de GitHub vienen de `data/generated/repo_status.json` (generado por el workflow). Los del proyecto local vienen de la copia local de Git.
- **Cambios sin commit**: archivos con contenido distinto del índice. Existen solo en este equipo; nunca se muestran como publicados.
- **Commits locales**: se compara `HEAD` con `origin/<rama>` de la copia local (el último `git fetch`). Si el commit está suelto, se recorre el historial; si no, la comparación queda como «no determinable».
- El diálogo muestra ambas referencias por separado y dice cuál coincide.

### 13.4 Limitaciones (medidas o declaradas)

- **Navegadores**: Chrome y Microsoft Edge de escritorio. Firefox y Safari no tienen la API: Atlas lo informa y no simula la conexión. El navegador integrado de la app Claude no expone el selector.
- **Contexto seguro**: `localhost` o HTTPS (GitHub Pages). No probado con `file://`.
- **Permiso**: el navegador decide cuánto tiempo lo conserva. Al reabrir puede pedir confirmación; Atlas no promete persistencia absoluta.
- **Pausa en segundo plano**: el navegador frena los temporizadores de pestañas ocultas; la revisión se retoma al volver.
- **Commits en paquetes**: `.git/objects/pack` no se lee. Si el commit local está en un paquete, no se puede comparar historial.
- **Índice**: versiones 2 y 3. La versión 4 (compresión de rutas) no se soporta y Atlas lo informa.
- **Configuración de Git**: el navegador no lee la configuración global. Atlas detecta el fin de línea comparando con el índice (en el Git de Windows suele ser `core.autocrlf=true`, y el diálogo lo indica).
- **.gitignore**: se aplican los de cada carpeta y `.git/info/exclude`. No se consideran reglas globales de Git del equipo.
- **Ruta completa**: el navegador no la entrega; el diálogo muestra solo el nombre de la carpeta.
- **Análisis**: es estático y por nombres. No prueba que una funcionalidad funcione ni ejecuta pruebas.

### 13.5 Pruebas hechas

- `node scripts/check-local-reader.mjs --repo <ruta>`: escanea un clon de SuelosAR en solo lectura y compara con `git status --porcelain -uall` dentro del alcance; comprueba que no se lean archivos sensibles ni binarios, y prueba la revisión incremental con cambios simulados en memoria (contenido, fecha, eliminación, archivo nuevo).
- Resultado en el clon real (16/12/2026): el lector coincide con `git status` (18 cambios en ambos), no lee archivos sensibles ni binarios, y el commit local `HEAD` coincide con `origin/beta`.
- En el navegador: la interfaz se probó con un repositorio de prueba (no SuelosAR) servido por HTTP desde la carpeta de trabajo, con un selector simulado. Se verificó conexión, análisis, revisión incremental, carpeta incorrecta, desconexión y la vista en 390, 768, 1024, 1366 y 1920 px.
- **No probado aquí**: el selector nativo real, la persistencia del permiso entre sesiones de Chrome o Edge, y la reconexión tras reiniciar el navegador. Requieren un clic en Chrome o Edge (sección 13 de `docs/ATLAS_MAINTENANCE.md`).

## 14. Monitor local de SuelosAR

Un servicio pequeño en Node (`scripts/monitor-local.mjs`) permite que Atlas consulte el proyecto SuelosAR del equipo y detecte lo que se está desarrollando, incluso antes de un commit.

### 14.1 Piezas
- `scripts/monitor-local.mjs`: servicio HTTP en `127.0.0.1` (puerto 4180 por defecto). Vigila el repositorio, analiza y guarda el estado privado.
- `assets/local-scan.js`: lector de solo lectura ya existente (`scanRepository`). Lee el índice de Git sin ejecutar `git`, detecta cambios sin commit y analiza el código. Abarca `lib`, `android`, `windows`, `assets`, `test`, `integration_test`, `tool`, `docker`, `supabase`, `scripts`, `knowledge`, `docs`, `.github` y la configuración y guías de la raíz. Es el mismo que usa la comprobación `check-local-reader.mjs`.
- `assets/monitor-model.mjs`: interpreta el escaneo sin tocar el disco. Agrupa archivos por carpeta, relaciona cada grupo con el catálogo y produce los hallazgos.
- `assets/monitor-local.js`: sección «Monitor local» dentro del diálogo de Proyecto local. Solo usa `textContent`.

### 14.2 Qué detecta
- **Cambios**: nuevo, modificado y eliminado, tanto sin commit (frente al índice) como desde el último análisis (archivos de texto).
- **Rama y commit**: rama actual de SuelosAR y commit de HEAD, leídos de `.git`.
- **Tecnologías candidatas**: un grupo de carpeta con al menos dos archivos nuevos de código fuera de tests. Sus tests y documentos se asocian por imports o por nombre.
- **Relación con el catálogo**: `AMPLIACION` (un nodo ya lista esas rutas), `POSIBLE_EXISTENTE` (una palabra de la carpeta coincide con un título del catálogo; hay falsos positivos posibles y por eso se marca para revisar), `INDEPENDIENTE` (clase de servicio y varios archivos), `FUNCIONALIDAD` o `DESCONOCIDO`.
- **Dependencias, tests y documentación nuevos**, y módulos modificados.

**En el equipo y todavía no en GitHub** (`resumenLocal`, `GET /api/local`):
- Commits sin publicar: el monitor ejecuta `git log HEAD --not --remotes=origin` en solo lectura (`--no-optional-locks`, `core.fsmonitor=false`, sin programas externos de diff). No consulta la red: vale lo último que Git trajo de GitHub. Es el único comando de Git que ejecuta.
- Archivos sin commit: los que informa el lector desde el índice.
- Atribución a tarjetas: por las rutas del nodo (archivo exacto o carpeta de al menos dos niveles; `pubspec.yaml` no cuenta) y, en las provincias, por su evidencia exclusiva o su nombre en la ruta. Lo que no encaja se cuenta aparte como «sin tarjeta».
- En la página: marca «Sin publicar», «Sin commit» o «N con cambios locales» en mapa y lista (borde a rayas, sin color de estado), sección «En tu compu» en las fichas y el total en el indicador «Local». Nunca cambia estados ni el catálogo, y no afirma que algo funcione.
- El catálogo se relee en cada análisis; los cambios del código del monitor exigen reiniciarlo.

### 14.3 Estados de detección
- `DETECTADO`: hay archivos o cambios en un grupo.
- `IDENTIFICADO`: se reconoció una posible tecnología (nombre de servicio y varios archivos o tests).
- `PROPUESTA`: el usuario aceptó el hallazgo. Atlas muestra un borrador para `data/atlas_catalog.json`, que el usuario copia y edita a mano.
- `INCORPORADO`: el usuario lo marca después de agregarlo al catálogo. Solo puede venir de `PROPUESTA`.
- `VALIDADO`: no se asigna desde el monitor. Exige evidencia de funcionamiento fuera de él.
- `DESCARTADO`: decisión del usuario; el hallazgo se oculta.

Detectar código no significa que esté implementado ni que funcione. El monitor nunca marca funcionalidades como completas.

### 14.4 Modalidades
- **Análisis manual**: «Analizar ahora» (`POST /api/analizar`). La primera vez guarda la línea base; luego compara con el análisis anterior y reanaliza solo lo necesario.
- **Monitor automático**: interruptor «Monitor automático» (`POST /api/monitor`). Observa el proyecto con `fs.watch`, agrupa las escrituras seguidas durante 5 s y analiza como mucho una vez por minuto. El estado del interruptor sobrevive a reinicios.

### 14.5 Seguridad y privacidad
- Solo escucha en `127.0.0.1` y rechaza cualquier encabezado `Host` que no sea localhost.
- CORS solo para los orígenes de Atlas (`localhost:4173` y `127.0.0.1:4173`). Otros orígenes reciben 403.
- No escribe en el repositorio de SuelosAR. Las pruebas comprueban que la huella del repositorio no cambia durante el análisis.
- No lee ni muestra archivos sensibles (`.env`, `key.properties`, keystores, `google-services.json`, claves). Se cuentan, sin mostrar nombres. Tampoco lee build, cachés ni dependencias descargadas.
- El estado privado se guarda en `%USERPROFILE%\.suelosatlas-monitor` (o `--estado <ruta>`), fuera del repositorio. Solo guarda metadatos: rutas, tamaños, hashes, nombres de clases e imports. No guarda contenido de código ni rutas absolutas. No se envía nada a Internet.
- Las respuestas de la API no incluyen la ruta local; muestran solo el nombre `SuelosAR`.

### 14.6 Limitaciones
- La clasificación es heurística. Los nombres de carpetas y de clases pueden inducir a error; por eso siempre se pide revisión humana.
- Los archivos binarios se comparan por tamaño y no se analizan.
- La detección desde el último análisis cubre archivos de texto. Los binarios aparecen solo en los cambios de Git.
- En Windows, `fs.watch` recursivo puede perder eventos en árboles muy grandes; el análisis manual siempre está disponible.
- El arranque automático se configura con una tarea de inicio de sesión de Windows (sección 14.7); no se usa un servicio del sistema ni privilegios de administrador.
- La sección se prueba con datos ficticios en un repositorio temporal y con el repositorio real en solo lectura. No se probó en Android ni en otros navegadores que no sean Chrome o Edge.

### 14.7 Arranque automático (tarea de Windows)
- `scripts/monitor-local-tarea.ps1` administra la tarea «SuelosAR Atlas - Monitor local»: instalar, arrancar, detener, activar, desactivar, eliminar y estado.
- La tarea se dispara al iniciar sesión, con el usuario actual y nivel limitado. Ajustes: sin límite de tiempo, `IgnoreNew` (una sola instancia), reintentos 3 veces cada 5 minutos.
- El lanzador reutiliza el servicio si ya responde como monitor de SuelosAR, valida la ruta antes de iniciar y registra errores en un log local fuera del repositorio.
- Atlas muestra conectado o desconectado, y permite detener el servicio con confirmación (`POST /api/detener`, solo desde Atlas en localhost). No puede iniciarlo: un navegador no puede lanzar procesos. Para eso se usa la tarea o el script.

### 14.8 Reconocimiento de integraciones provinciales
- Módulo: `assets/provincias-model.mjs`. Lo llama `assets/local-scan.js` al leer cada archivo de texto. Solo guarda identificadores, rutas y conteos (nunca el texto del archivo).
- Las constantes de assets que usa cada `ProvinceConfig` asocian mapas sin el nombre de la provincia (Buenos Aires usa `soil_polygons.pmtiles`). Un `.sha256` declarado y excluido de Git cuenta como presente, avisando que no se revisó.
- **Identidad** de una provincia, siempre por contenido: `ProvinceConfig(id: …)`, un JSON con `"province"`, o una ruta `assets/maps/<provincia>_soil_polygons.pmtiles` referenciada en al menos dos archivos. Un nombre suelto (por ejemplo la serie «San Luis Beltrán») no identifica a una provincia.
- **Componentes** del patrón observado en Santa Fe y Córdoba. Núcleo: configuración de provincia, cobertura (`MapCoverage` declarado), constantes de assets, cartografía (PMTiles presente y referenciado), integridad (SHA-256 presente y con contenido de hash válido) y pruebas. Opcionales: entrega bajo demanda, repositorio de series, referencia, metadatos y documentación.
- **Estado sugerido**: nunca IMPLEMENTADO. Núcleo completo: PARCIAL. Núcleo incompleto: EN_DESARROLLO. Provincia declarada cuya cartografía no sigue el patrón de nombre: sin estado sugerido (se pide revisión a mano).
- **Propuestas**: un nodo nuevo, o avanzar el estado de un nodo existente. Nunca bajar un estado ya revisado. Las decisiones (aceptar, descartar, incorporada) usan el mismo mecanismo que las tecnologías y no escriben en el catálogo.
- **Límites**: no lee el contenido interno de los PMTiles; no ejecuta pruebas; asocia las pruebas por mención del identificador; no verifica correspondencia polígono ↔ serie ↔ carta; no aprende patrones de incorporaciones anteriores (no hay memoria persistente de reglas); no reconoce motores, sincronización ni integraciones externas como categorías propias (solo las tecnologías de 14.2).

### 14.9 Analizador general de arquitectura

El monitor clasifica los cambios sin commit de SuelosAR en **desarrollos**, con la lógica de `assets/arquitectura-model.mjs`. Solo lee metadatos del escaneo (imports, paquetes, declaraciones, menciones); nunca contenido ni secretos.

- **Conocimiento versionado:** `data/atlas_arquitectura.json` (categorías, mapa paquete→categoría, módulos con firma, componentes esperados y evidencia verificada en SuelosAR). Es público y se versiona en Atlas. Los resultados privados (rutas, cambios, decisiones) siguen fuera del repositorio.
- **Identificación:** un archivo pertenece a un módulo conocido si es uno de sus archivos de evidencia (+3), si importa un paquete de su firma (+2) o si declara una clase que coincide (+1); umbral 2. Si dos módulos empatan, el archivo no se asigna y queda en «En análisis» con los dos candidatos. Los paquetes genéricos (`shared_preferences`, `path_provider`) no forman firma de módulo. Un nombre de archivo o una clase suelta nunca crea un desarrollo.
- **Tipos:** ampliación de un módulo conocido (los paquetes nuevos que trae se listan como dependencias nuevas, no como tecnología), tecnología nueva (paquete que no figura en ninguna firma y solo usa el grupo), herramienta (`main()` fuera de la app), funcionalidad (pantalla), módulo nuevo y código en análisis (sin firma, sin propuesta; incluye código modificado sin firma).
- **Agrupación:** todos los archivos de código de un mismo módulo forman un desarrollo. Un archivo sin módulo se adjunta solo si sus imports lo conectan con exactamente un desarrollo (un import saliente pesa más que uno entrante). Si se conecta con dos, queda en «En análisis». Así un cambio en GIS no arrastra a sincronización ni un archivo compartido une dos desarrollos.
- **Propuestas:** ampliación de un nodo existente, nodo nuevo con id sugerido libre (sin duplicar), o nueva rama con alternativas. Son sugerencias para aprobar; el monitor no escribe en el catálogo.
- **Estados separados:** análisis (DETECTADO, IDENTIFICADO, EN_ANALISIS, PROPUESTA, INCORPORADO, VALIDADO), implementación (completa, parcial, en desarrollo, no implementada) y validación (pendiente, automatizada, funcional, producción, fallida, inconclusa, no aplica). Encontrar archivos no marca nada como completo; encontrar tests marca «automatizada», nunca «funcional».
- **Decisiones:** al aceptar una propuesta se guardan su justificación y su evidencia (`aplicarDecision`), para revisarlas después.
- **Relaciones:** una por módulo relacionado, con la evidencia de un import directo; nunca con el propio módulo. Un paquete compartido no genera relación por sí solo.
- **Tests transversales:** un test que importa archivos de dos módulos distintos no cuenta como prueba de uno solo; queda en `pruebasTransversales`.
- **Tests:** se adjuntan a un desarrollo por import directo o por identificador: si un test usa una clase que declara un archivo del grupo, o un identificador que solo coincide con la firma de un único módulo. Si varios grupos coinciden, no se adjunta. El escáner guarda solo los identificadores en mayúscula que usa el test, nunca su texto.
- **Documentos nuevos:** se adjuntan a un desarrollo si mencionan en código un identificador que ese desarrollo declara; si no, quedan listados en «En análisis», sin propuesta.
- **Filtro provincial:** solo excluye la configuración provincial (`slugsConfig`). Un repositorio compartido que menciona una ruta de asset de una provincia sigue siendo analizado.
- **Límites conocidos:** los tests de provincias que no coinciden con ningún módulo quedan en «En análisis». Un archivo de configuración provincial (p. ej. San Luis) puede asociarse a un desarrollo por import y no a su provincia; la revisión manual lo corrige antes de aprobar.
- **Pruebas:** `tests/arquitectura.test.mjs` (24 pruebas con repositorios ficticios).

## 15. Vista «Panel»

`renderProduct()` (`assets/atlas.js`) crea un recuadro (`.panel-slot`) por panel dentro de `#product`, monta cada uno y después llama a `arrange()`.

| Pieza | Archivos | Qué guarda en el navegador |
| --- | --- | --- |
| Bugs | `control.js`, `control-model.mjs` | `atlas.bugs-locales.v1`: reportes locales y marcas de «arreglado» |
| Ideas | `ideas.js`, `ideas-model.mjs`, `ideas-file.js` | `atlas.ideas.v1`; el archivo elegido, en IndexedDB `atlas-ideas-file` |
| Disposición | `panels.js`, `panels-model.mjs` | `atlas.panel-layout.v1` |
| Encargos | `encargo.js`, `encargo-model.mjs` | nada |

- Los modelos `.mjs` no tocan el DOM y se prueban en Node.
- Ningún panel escribe en los archivos del repositorio. La única escritura en disco es el archivo de ideas que elige el usuario.
- La marca de «arreglado» se aplica encima del registro al mostrarlo (`applyFixMark`); no lo copia, y se anula si aparece una detección nueva.
- Paneles: fijos por defecto; arrastre y tamaño solo en modo edición y desde 761 px. En móvil se apilan.
- La línea de color de la vista (General, Android, Windows) es `.viewport::after`, por encima de las tarjetas.
