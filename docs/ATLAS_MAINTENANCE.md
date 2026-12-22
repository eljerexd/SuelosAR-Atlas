# SuelosAR Atlas — Mantenimiento

Procedimientos paso a paso. Antes de modificar cualquier cosa, leer `CLAUDE.md` y `docs/ATLAS_ARCHITECTURE.md`.

Los comandos de PowerShell asumen que estás en la carpeta raíz del repositorio de Atlas y que Node 18 o superior está instalado. `<ruta-al-clon-de-suelosar>` es la carpeta local donde tenés clonado `eljerexd/suelosar`.

## Comandos básicos

```powershell
node scripts/validate-catalog.mjs
node scripts/update-atlas-data.mjs --repo <ruta-al-clon-de-suelosar>
node scripts/serve.mjs 4173
```

Luego abrir `http://localhost:4173`.

`update-atlas-data.mjs` es de solo lectura sobre el repositorio de SuelosAR: usa `git log`, `git diff`, `git show` y `git ls-tree`. No cambia ramas ni hace fetch. Para traer lo último de SuelosAR, hacerlo a mano en ese clon: `git -C <ruta-al-clon-de-suelosar> fetch origin`. Esto actualiza solo las referencias remotas de ese clon, no el árbol de trabajo.

> Alcance: Atlas muestra el **último commit remoto** de cada rama (`origin/main`, `origin/beta`). Los cambios locales sin commitear del clon no se leen ni se reflejan. Si el clon local no fue actualizado con `fetch`, Atlas muestra el estado de la última vez que se fetcheó.

## 1. Incorporar una nueva rama

Hoy Atlas consulta `main` y `beta`. Para agregar otra rama (por ejemplo `release/1.9`):

1. Agregar el nombre a `project.branchesToTrack` en `data/atlas_catalog.json`. El generador toma esa lista por defecto (`--branches` la sobrescribe solo en ejecuciones puntuales).
2. El workflow no necesita cambios: el checkout de SuelosAR trae todas las ramas remotas (`fetch-depth: 0`).
3. Ejecutar el generador y verificar que la rama aparezca en `data/generated/repo_status.json` (`branches`).
4. El selector de rama de la página se arma solo desde `repo_status.json`; no hay que tocar `assets/atlas.js`.
5. Si la rama no existe en el clon, el generador la marca como no disponible y no falla.

## 2. Incorporar una funcionalidad

1. Ubicar la rama principal correcta (01 a 10) en `data/atlas_catalog.json`. Si no encaja en ninguna, no crear una rama nueva sin pedirlo: primero confirmar con el usuario.
2. Dentro del nodo padre, agregar un objeto en `children`:

```json
{
  "id": "gis-nueva-funcion",
  "title": "Nombre visible",
  "description": "Descripción en una o dos oraciones, en lenguaje simple.",
  "status": "VALIDACION_PENDIENTE",
  "paths": ["lib/ruta/al/archivo.dart"],
  "dependencies": ["gis-motor"],
  "notes": [],
  "pending": []
}
```

3. Reglas para el `id`: solo minúsculas, números y guiones; único en todo el catálogo.
4. Reglas para `paths`: rutas relativas al repositorio de SuelosAR que existan. El generador informa las que no existen.
5. Estado inicial: si no hay prueba o evidencia, usar `VALIDACION_PENDIENTE`. Solo `IMPLEMENTADO` con `evidence`.
6. Validar y generar:

```powershell
node scripts/validate-catalog.mjs
node scripts/update-atlas-data.mjs --repo <ruta-al-clon-de-suelosar>
```

Campos opcionales de la ficha (lenguaje simple, sin nombres de archivo):

- `purpose`: texto corto con para qué sirve la funcionalidad en SuelosAR. Aparece en «Para qué sirve en SuelosAR».
- `capabilities`: lista corta de lo que permite hacer al usuario. Aparece en «Qué permite hacer».

Completarlos solo con información confirmada (en el repositorio o por el usuario). Si no hay certeza, dejarlos fuera: la ficha no los muestra y no se inventa contenido. Al agregarlos, validar con `node scripts/validate-catalog.mjs` y revisar la ficha en el navegador.

## 3. Cambiar el estado de un nodo

1. Buscar el `id` en `data/atlas_catalog.json`.
Los indicadores de ESTADO del mapa filtran por `status` (y «Validación pendiente» por `validation`, solo de lo construido: `implementation` completa o parcial). Después de cambiar un estado, comprobar que el indicador correspondiente cuenta el nodo: los criterios son los de `assets/filter-model.mjs`.
2. Cambiar `status` a uno de: `IMPLEMENTADO`, `PARCIAL`, `EN_DESARROLLO`, `PENDIENTE`, `INVESTIGAR`, `VALIDACION_PENDIENTE`.
3. Si pasa a `IMPLEMENTADO`, agregar `evidence` con la prueba concreta: commit (hash), test que pasa, o documento de QA. Sin eso, `validate-catalog.mjs` falla.
4. Si pasa a `PARCIAL` o `PENDIENTE`, agregar en `pending` qué falta.
5. Validar.

Regla: nunca cambiar a `IMPLEMENTADO` por existencia de código. Esa decisión la toma una persona con evidencia.

Para una hoja nueva, indicar también `kind` (`funcionalidad`, `herramienta` o `estructura`). Si se omite, se toma como `funcionalidad` y cuenta en las tarjetas. `validate-catalog.mjs` rechaza otros valores.

Cada funcionalidad nueva o revisada también necesita sus dos dimensiones (ver `docs/ATLAS_ARCHITECTURE.md`, sección 4.1):

1. `implementation`: `completa`, `parcial` o `no_implementado`, según lo que se vea en el código. Si es `parcial`, escribir `implementationNote` con lo que falta.
2. `validation`: el nivel de la evidencia de prueba. Si es `no_aplica`, solo puede usarse en nodos `kind: estructura` (no en funcionalidades) y no requiere nota. Si es `ejecutadas`, `funcional`, `fallida` o `inconclusa`, escribir `validationNote` con la fuente, el alcance y el snapshot. `funcional` requiere la confirmación del responsable en `validationEvidence.userConfirmation`. Una prueba del asistente (por ejemplo, por adb) no es confirmación del responsable. No marcar `ejecutadas` si la prueba no se corrió: `automatizadas` solo significa que el archivo de prueba existe.
3. Si al cambiar un estado la implementación ya no coincide con él (por ejemplo, un `PARCIAL` con `implementation: completa`), revisar ambos campos. El validador no lo marca como error, porque el estado manual y las dimensiones se pueden mantener de forma independiente. Anotar la discrepancia en la auditoría.

Verificación: `node scripts/validate-catalog.mjs` falla si falta una dimensión, si una nota obligatoria no está, o si una dimensión aparece en una herramienta o en un elemento de estructura.

## 4. Corregir información

- Texto o descripción: editar el campo en `atlas_catalog.json`.
- Ruta incorrecta: corregir `paths`. Si `missingPaths` lo reporta, es el primer lugar a revisar.
- Dato automático incorrecto (fecha, versión, conteo): no editar `data/generated/`. Revisar el generador o el repositorio de origen y volver a generar.
- Después de corregir, validar y regenerar.

## 5. Agregar una provincia

Una provincia no se marca como integrada por la existencia de una carpeta o archivo.

1. En `data/atlas_catalog.json`, dentro de `provincias`, agregar un nodo `prov-<codigo>` con `status: INVESTIGAR` si no hay evidencia.
2. Listar en `paths` los recursos encontrados en SuelosAR: PMTiles, metadatos JSON, carpeta de PDF, índice de series.
3. Completar `pending` con lo que falta verificar: cobertura GIS, correspondencia polígono-serie-carta, fuentes, escala.
4. Subir el estado solo cuando haya verificación (por ejemplo, un PMTiles versionado y una prueba de carga en la app), y con `evidence`.
5. Validar y regenerar.

## 6. Verificar una actualización

Verificación local:

1. Actualizar el clon de SuelosAR: `git -C <ruta-al-clon-de-suelosar> fetch origin`.
2. Ejecutar el generador. Debe imprimir el hash y la versión de `main` y `beta`, y la cantidad de archivos cambiados desde la última ejecución.
3. Abrir `data/generated/repo_status.json` y revisar `branches.beta.lastSnapshot` y `history`.
4. Levantar `node scripts/serve.mjs`, comprobar en el pie que aparecen la rama, la fecha y el commit. Luego, en la ficha sin selección, que aparecen los módulos afectados y la actividad reciente.

Verificación en GitHub:

1. Actions → "Update Atlas" → "Run workflow".
2. Confirmar que el job `update` termina en verde y, si hubo cambios, que aparece un commit `chore(atlas): actualizar datos del repositorio SuelosAR`.
3. Confirmar que el job `deploy` publica la página y abrir la URL de Pages.

## 7. Solucionar problemas de GitHub Actions

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `Repository not found` en el checkout de SuelosAR | El repositorio dejó de ser público | Agregar un secreto de solo lectura y usarlo en `token:` del checkout. Revisar `CLAUDE.md` antes. |
| `Falta --repo` | El paso no recibió la ruta | Revisar `$GITHUB_WORKSPACE/suelosar` en el paso del generador. |
| `Rama no encontrada en el clon` | La rama fue borrada o renombrada | Actualizar la lista de ramas (sección 1). |
| `validate-catalog` falla | Hay un `id` duplicado, un estado inválido o un `IMPLEMENTADO` sin `evidence` | Corregir el catálogo; el mensaje indica el nodo. |
| `git push` rechazado | Otro commit llegó a la misma rama durante la ejecución | Volver a ejecutar el workflow; `concurrency` evita ejecuciones simultáneas. |
| Pages no se publica | Pages no está en modo GitHub Actions | Settings → Pages → Source: GitHub Actions. |
| La página muestra "No se pudo cargar el catálogo" | Se abrió con `file://` | Usar `node scripts/serve.mjs` o la URL de Pages. |
| Datos automáticos "no disponibles" | Falta `data/generated/repo_status.json` | Ejecutar el generador y commitear el archivo. |

## 8. Antes de entregar cualquier cambio

- [ ] `node scripts/validate-catalog.mjs` sin errores.
- [ ] `node scripts/check-doc-counts.mjs` sin errores (los conteos de `ATLAS_ARCHITECTURE.md` deben coincidir con el catálogo).
- [ ] `node --check` sobre los scripts modificados.
- [ ] Generador ejecutado sin errores; `missingPaths` revisado.
- [ ] Página abierta localmente: nodos, expandir/contraer, buscador, panel, responsive (sección 10).
- [ ] Sin secretos ni datos privados (ver sección 11 de `ATLAS_ARCHITECTURE.md`).
- [ ] Commit y push solo si el usuario lo autorizó.

## 9. Modificar la interfaz sin romper el diseño

El sistema visual está en `assets/atlas.css` (tokens en `:root`). La lógica está en `assets/atlas.js`. Antes de tocar algo, leer la sección 6 de `ATLAS_ARCHITECTURE.md`.

Reglas para cambios visuales:

1. **Colores**: cambiar solo los tokens de `:root`. No poner colores sueltos en componentes. Los colores de estado y de categoría deben seguir cumpliendo contraste (texto 4,5:1, bordes y colores de categoría 3:1). Recalcular con un script antes de cambiar un token.
2. **Estados**: el estado siempre se muestra con color **y** texto (pastilla). No quitar la etiqueta para ahorrar espacio.
3. **Categorías**: se muestran solo con su nombre. El color queda en `data/atlas_catalog.json` (`categories`) pero no se pinta: el color de la interfaz significa estado.
4. **Tamaños de nodo**: objeto `DIMS` en `atlas.js`. Si se agranda un nodo, aumentar también `row` para que no se superpongan. El alto del nodo debe alcanzar para título de dos líneas, pastilla y conteo.
5. **Breakpoints**: 960 px (hoja inferior) y 600 px (vista de lista y encabezado compacto). Si se cambian, cambiar también `MQ` en `atlas.js`.
6. **Controles táctiles**: nunca menos de 44 px de alto en móvil. El `+` del mapa mantiene su área de toque con `--s`; no quitar el `::before`.
7. **Movimiento**: toda animación nueva debe respetar `prefers-reduced-motion` (la regla global ya lo hace; no usar `animation` con duración fija fuera de esa regla).
8. **Sin dependencias**: no agregar frameworks, librerías de iconos ni de gráficos. Los iconos son SVG en línea.
9. **Textos**: el contenido de los nodos se escribe con `textContent` o nodos DOM. No usar `innerHTML` con datos del catálogo ni del repositorio.
10. **Datos intactos**: un cambio de diseño no debe modificar `data/atlas_catalog.json` ni `data/generated/`. Si el cambio pide un dato nuevo, primero se pide al usuario.

## 10. Probar la interfaz

Levantar la página con `node scripts/serve.mjs 4173` y abrir `http://127.0.0.1:4173/index.html`. Probar en estos tamaños:

| Tamaño | Qué mirar |
|---|---|
| 375 × 812 | Vista de lista, sin desplazamiento horizontal, controles de 44 px, hoja inferior con botón de cierre. |
| 390 × 844 | Igual que 375. Buscador con resultados resaltados y teclado (↓, ↑, Enter, Escape). |
| 768 × 1024 | Hoja inferior con mapa; encabezado en dos líneas aceptable. |
| 1366 × 768 | Mapa dentro de la pantalla sin desplazamiento vertical (medido); chips de estado en segunda fila; mapa a unos 72 % de la altura; panel lateral. |
| 1920 × 1080 | Chips de estado en una línea junto a «Procesos»; mapa a unos 79 % de la altura; panel lateral visible. |

Comprobaciones mínimas en cada tamaño:

- [ ] Sin desplazamiento horizontal (`document.documentElement.scrollWidth <= innerWidth`).
- [ ] Los nodos de la raíz y las diez ramas se ven con su título completo y su estado.
- [ ] Expandir una rama con `+` y con «Expandir rama» (la rama debe estar seleccionada).
- [ ] Seleccionar un nodo abre el detalle; «Ocultar» y «Ver ficha» (escritorio) funcionan.
- [ ] Buscar «pmtil» muestra resultados; Abajo + Enter selecciona el segundo.
- [ ] «Ajustar», «Centrar», «+» y «−» funcionan (escritorio).
- [ ] Tab recorre los controles con foco visible.
- [ ] Ubicación (migas): elegir «Mediciones» muestra «SUELOSAR → 01. Mapa GIS → Mediciones…» y el nodo se resalta.
- [ ] Búsqueda: «provincia» o «Córdoba» encuentra provincias; un término inexistente muestra «Sin resultados para…»; el botón × y Escape limpian.
- [ ] Búsqueda con Enter sobre una provincia revela su rama y abre la ficha.
- [ ] Chips de estado: tocar uno (por ejemplo «Pendiente») muestra su ficha con el significado y las funcionalidades agrupadas; tocarlo otra vez vuelve a la vista general.
- [ ] Ayuda: aparece la primera vez; «Entendido» la oculta y no vuelve a aparecer en el mismo navegador.
- [ ] Móvil: la lista empieza cerca de los 342 px en 375 px de ancho (con los chips de estado en su franja) y la hoja tiene desplazamiento propio.
- [ ] «Expandir rama» aparece solo con una rama seleccionada que se pueda desplegar.

Limitación: estas pruebas se hacen en el navegador con emulación de tamaño. **No declarar probado el uso táctil real sin un dispositivo.**

Para comprobar contraste de un token nuevo, calcular la relación WCAG 2.x con un script (la fórmula de luminancia relativa) y comparar con 4,5:1 para texto o 3:1 para bordes y colores de categoría.

## 11. Clasificar una funcionalidad por plataforma

Antes de clasificar, auditar el código de SuelosAR en solo lectura (`git show origin/beta:<ruta>`, `git ls-tree`, `git grep`). No modificar el repositorio de SuelosAR.

1. Confirmar que cada ruta de `paths`, `platforms.evidence` y `platforms.android/windows.paths` existe en `origin/beta`. Las rutas de Atlas no van en SuelosAR.
2. Elegir `scope`:
   - `shared`: sin condicionales de plataforma en el código revisado.
   - `different`: existe en ambas, con código o comportamiento distinto. Completar `implementation` y `differences` en `android` y `windows`.
   - `android` o `windows`: existe solo en una. No inventar equivalente en la otra.
   - `unverified`: no se pudo comprobar. Es el valor por defecto ante la duda.
   - `na`: herramienta, documentación o estructura del proyecto.
3. Para `shared`, `different`, `android` y `windows`, listar la evidencia en `evidence`. Sin evidencia, el validador falla.
4. No marcar `shared` solo porque la clase está en una carpeta compartida: revisar imports y condicionales (`Platform`, `defaultTargetPlatform`, `kIsWeb`).
5. Un componente que usan las dos plataformas aparece una sola vez en el catálogo; las ramas `plat-android` y `plat-windows` lo referencian en `includes`.
6. Validar con `node scripts/validate-catalog.mjs`. Debe dar 0 errores.

## 12. Agregar o revisar un recorrido (proceso)

1. Cada paso apunta a un nodo existente (`node`) o explica solo con texto. `from` y `kind` son opcionales.
2. Cada paso lista sus `evidence` (rutas del código o de la documentación). Un paso sin fuente no se publica.
3. Para el recorrido de actualización del Atlas, los pasos fuera del mapa se marcan en el texto como pertenecientes a Atlas.
4. Validar con `node scripts/validate-catalog.mjs`: un paso con nodo inexistente o tipo de relación inválido falla.

## 13. Lector local: conectar, reconectar y probar

**Requisitos**: Chrome o Microsoft Edge de escritorio, Atlas abierto desde `http://localhost:4173` (o HTTPS). El navegador integrado de la app Claude no sirve para esto.

**Conectar (primera vez)**
1. Abrir Atlas y pulsar «Proyecto local» en la cabecera (en móvil dice «Local»).
2. Pulsar «Conectar proyecto local». Elegir la carpeta raíz de SuelosAR (la que contiene `.git`, `pubspec.yaml` y `lib/`).
3. Aceptar el permiso de lectura si el navegador lo pide.
4. Revisar el diálogo: carpeta, rama y commit local, último análisis, cambios sin commit y comparación con GitHub.

**Reconectar (al volver a abrir Atlas)**
- Si Chrome o Edge conservan el permiso, Atlas revisa solo. El indicador dice «Actualizado».
- Si el indicador dice «Permiso requerido», abrir el diálogo y pulsar «Reconectar». Es un clic del usuario; Atlas no pide permiso solo.
- Si dice «Proyecto no disponible», la carpeta se movió o el permiso se perdió: pulsar «Elegir otra carpeta».
- «Desconectar» borra la referencia y el inventario de este navegador.

**Revisión**: cada 15 minutos mientras la página esté abierta, y al volver a la pestaña si venció el plazo. «Actualizar ahora» revisa a mano. No hay procesos en segundo plano.

**Verificar que el lector sigue bien** (desde la carpeta de Atlas, sin tocar SuelosAR):
```powershell
node scripts/check-local-reader.mjs --repo "<ruta-a-SuelosAR>"
```
Debe terminar con «Todas las pruebas pasaron» y «El lector coincide con git status». Solo lee el repositorio; las pruebas incrementales usan cambios simulados en memoria.

**Lista para revisar después de cambiar el lector**
- [ ] `node --check assets/local-scan.js`, `assets/local-project.js` y `scripts/check-local-reader.mjs`.
- [ ] `node scripts/check-local-reader.mjs --repo <SuelosAR>` sin fallas.
- [ ] En Chrome o Edge: conectar, cerrar la pestaña, volver a abrir y comprobar «Actualizado» o «Permiso requerido».
- [ ] Carpeta equivocada: el diálogo muestra el motivo y no cambia la conexión actual.
- [ ] En 390 px el diálogo ocupa la parte inferior y los botones miden 44 px.

## 14. Registrar un bug (BUG TRACKER)

Cada hallazgo de una auditoría, prueba o validación se registra en `data/atlas_bugs.json`, no en un informe suelto. Desde la raíz de Atlas:

```powershell
node scripts/bugs.mjs validar
node scripts/bugs.mjs listar --grupo todos
```

- **Ocurrencia** (un problema conocido vuelve a aparecer; no crear un bug nuevo):
  ```powershell
  node scripts/bugs.mjs ocurrencia B-002 --origen prueba_dispositivo --plataforma android --version "1.8.1 (29)" --observado "Qué se vio" --prueba PR-003 --evidencia "ruta/o/captura.png"
  ```
  Para una validación posterior a una corrección, agregar `--tipo validacion` y evidencia. Solo así se puede cerrar el bug.
- **Encargo** (botón «Copiar encargo»): tres campos opcionales del bug lo mejoran. `files` (archivos para mirar; si faltan, se usan los de las tarjetas afectadas), `tests` (qué tiene que pasar) y `attempts` (qué ya se probó y no sirvió). Anotar cada intento fallido evita repetirlo.
- **Estado** (corregir, cerrar). Cerrar exige estar corregido y tener una validación con evidencia; si no, el script rechaza el cambio:
  ```powershell
  node scripts/bugs.mjs estado B-002 corregido_pendiente_validacion --nota "Qué se corrigió y cómo se verificó"
  node scripts/bugs.mjs estado B-002 cerrado --nota "Validado en dispositivo"
  ```
- **Confirmar un posible bug** (cambia a abierto y asigna prioridad en el mismo paso):
  ```powershell
  node scripts/bugs.mjs estado B-003 abierto --prioridad P2 --nota "Confirmado en Windows"
  ```
- **Prioridad** (exige motivo):
  ```powershell
  node scripts/bugs.mjs prioridad B-001 P1 --motivo "Bloquea la descarga completa"
  ```
- **Importar** un archivo exportado desde el Panel («Exportar cambios de este navegador (JSON)»; incluye las marcas de «Marcar como arreglado», que al importar cierran el bug). Un registro oficial sin novedades no genera copia local; solo se guardan ocurrencias y comentarios nuevos:
  ```powershell
  node scripts/bugs.mjs importar ruta/al/archivo.json
  ```

Reglas: la causa se escribe como hipótesis salvo que haya evidencia. Las fallas de test sin demostrar defecto son **posibles** bugs, sin prioridad. Después de cualquier cambio, correr `node scripts/bugs.mjs validar` y `node --test tests/control.test.mjs tests/atlas.test.mjs`. El script nunca escribe si la validación falla.

## 14. Monitor local: iniciar, usar, detener y automatizar

### 14.1 Uso manual
1. Iniciar (o reutilizar si ya corre), desde la carpeta de Atlas:
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\monitor-local-tarea.ps1 -Accion arrancar -Repo <ruta-a-SuelosAR>
   ```
2. Abrir Atlas (`node scripts/serve.mjs`, `http://localhost:4173`), tocar «Local» y revisar «Monitor local». Indica si está conectado o no.
3. «Analizar ahora» fuerza un análisis. «Monitor automático» activa o desactiva la observación. «Detener monitor» pide confirmación y detiene el servicio.
4. Para aceptar, descartar o marcar como incorporada una propuesta, usar sus botones. Atlas nunca agrega nodos ni cambia el catálogo; el borrador de la tarjeta se copia a `data/atlas_catalog.json` a mano.

Después de actualizar el código del monitor hay que detenerlo y volver a iniciarlo: el servicio que ya está corriendo conserva el código anterior. El catálogo sí se relee en cada análisis.

Las marcas «Sin publicar» y «Sin commit» del mapa salen de este servicio; si no está corriendo, el mapa muestra solo lo publicado.

### 14.2 Automatización (tarea de Windows)
La tarea «SuelosAR Atlas - Monitor local» se registra para tu usuario, sin privilegios de administrador:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\monitor-local-tarea.ps1 -Accion instalar -Repo <ruta-a-SuelosAR>
```
- Se inicia al abrir sesión en Windows.
- Si el servicio ya corre, lo reutiliza: no crea una segunda instancia (`MultipleInstances = IgnoreNew`).
- Si falla, reintenta como máximo 3 veces con 5 minutos de espera, y cada fallo queda en el log.

Otras acciones del mismo script:
- `-Accion estado`: estado de la tarea y del servicio.
- `-Accion detener`: detiene el servicio.
- `-Accion desactivar` / `-Accion activar`: desactiva o vuelve a activar la tarea sin tocar el servicio.
- `-Accion eliminar`: elimina la tarea. No borra los datos privados.

### 14.3 Logs y datos privados
Todo queda en `%USERPROFILE%\.suelosatlas-monitor`, fuera del repositorio:
- `estado.json`: último análisis, decisiones y ajustes. Solo metadatos.
- `monitor-tarea.log`: arranques, reutilizaciones, detenciones y errores del lanzador.
- `servicio-salida.log` y `servicio-error.log`: salida del servicio.
- `monitor.pid`: PID del servicio en ejecución.
Para borrar los datos privados, eliminar esa carpeta. El siguiente análisis toma una línea base nueva.

### 14.4 Verificar y solucionar problemas
- `-Accion estado` debe mostrar «Tarea: Ready» y «Servicio: conectado».
- Si el servicio no inicia: revisar `monitor-tarea.log` (la última línea dice la causa). Una ruta que no es un repositorio de SuelosAR, o un puerto 4180 ocupado por otro programa, se registran como ERROR y no se reintenta en bucle.
- Para detener sin dejar procesos: `-Accion detener` o el botón de Atlas.
- Para desactivar el arranque automático sin tocar el servicio: `-Accion desactivar`.

### 14.5 Revisar una integración provincial propuesta
1. En «Monitor local», la sección «Integraciones provinciales» lista cada provincia reconocida, con lo encontrado, lo que falta y lo desconocido.
2. Si hay una propuesta, aceptarla o descartarla. Atlas no edita el catálogo: copiar el nodo a `data/atlas_catalog.json` a mano, con evidencia.
3. No marcar IMPLEMENTADO ni VALIDADO a partir de la propuesta: exigen evidencia de funcionamiento fuera del monitor.
4. Para verificar la lógica después de cambiarla: `node --test tests/provincias.test.mjs`.

### 14.6 Revisar un desarrollo propuesto por el analizador

1. En **Proyecto local** → **Desarrollos detectados**, leer la tarjeta: tipo, archivos, faltantes y relaciones.
2. Abrir «Ver archivos y evidencia» y confirmar en el código que el desarrollo existe y encaja con el módulo propuesto.
3. Si es correcto, **Aceptar propuesta**: queda registrado con su justificación y evidencia. Si no, **Descartar**.
4. Para cambiar el catálogo, editar a mano `data/atlas_catalog.json` y ejecutar `node scripts/validate-catalog.mjs`. Atlas no escribe en el catálogo.
5. Si una firma de módulo está mal, corregir `data/atlas_arquitectura.json` a mano y agregar una prueba en `tests/arquitectura.test.mjs`. No se promueve a regla permanente nada que venga solo de una detección.

## 15. Panel: ideas, paneles y encargos

Comportamiento completo en `docs/ATLAS_PANEL_PRODUCTO.md`.

- **Respaldar las ideas:** elegir un archivo en el panel («Crear archivo…») o usar «Exportar ideas (JSON)». Sin eso viven solo en el navegador.
- **Sumar un panel:** 1) un módulo con `mount(root, input)` que arme un `section.bt` con su `.bt-bar`; 2) en `renderProduct()` crear su `.panel-slot`, montarlo y agregarlo a la lista de `arrange(...)`; 3) sumar sus pruebas.
- **Disposición rota o paneles perdidos:** «Editar paneles» → «Restablecer».
- **Mejorar un encargo:** completar en el catálogo `pending` y `validationNote` de la tarjeta, o en el bug `files`, `tests` y `attempts`.
- **Probar:** `node --test tests/control.test.mjs tests/encargo.test.mjs tests/ideas.test.mjs tests/panels.test.mjs`.
