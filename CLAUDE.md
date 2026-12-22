# CLAUDE.md — SuelosAR Atlas

Antes de hacer cualquier modificación en este repositorio, leé:

1. Este archivo (reglas permanentes).
2. `docs/ATLAS_ARCHITECTURE.md` (arquitectura real y flujo de datos).
3. `docs/ATLAS_MAINTENANCE.md` (procedimientos paso a paso).

---

## SUELOSAR ATLAS — REGLAS PERMANENTES

### Qué es Atlas

Atlas es una página web estática e interactiva que muestra el ecosistema de SuelosAR como mapa mental: funcionalidades, cómo se organizan, cómo se relacionan y en qué estado están (implementado, parcial, en desarrollo, pendiente, a investigar, validación pendiente). Se alimenta de un inventario mantenido a mano (`data/atlas_catalog.json`) y de datos detectados automáticamente desde el repositorio de SuelosAR (`data/generated/repo_status.json`).

### Para qué sirve

- Entender rápidamente qué hace SuelosAR y qué falta.
- Ver la actividad reciente del repositorio (`main` y `beta`), archivos tocados y módulos afectados.
- Servir de referencia para futuras sesiones de Claude Code sin reconstruir la arquitectura.

### Arquitectura general (resumen)

- HTML + CSS + JavaScript vanilla. Sin framework, sin base de datos, sin backend propio, sin build step.
- `index.html` → `assets/atlas.css` y `assets/atlas.js`.
- Datos manuales: `data/atlas_catalog.json`.
- Datos automáticos: `data/generated/repo_status.json`, generados por `scripts/update-atlas-data.mjs` leyendo el repositorio Git de SuelosAR (solo lectura).
- Automatización: `.github/workflows/update-atlas.yml` (programado y manual).

### Dónde está la información del mapa

- Nodos, estados, descripciones, dependencias, rutas y pendientes: `data/atlas_catalog.json`.
- Actividad, commits, versiones, dependencias detectadas, conteos de recursos: `data/generated/repo_status.json` (no editar a mano).

### Cómo se actualiza desde GitHub

- El workflow clona `eljerexd/suelosar` (repositorio público) con historial completo, ejecuta el generador sobre `main` y `beta`, y commitea `data/generated/repo_status.json` solo si cambió.
- No se usan tokens personales. Solo se usa el `GITHUB_TOKEN` automático con permisos mínimos de lectura del repositorio de Atlas y escritura de su propio contenido.

### Cómo agregar un nuevo nodo

1. Agregar un objeto en `data/atlas_catalog.json` dentro del arreglo `children` del padre correspondiente. Las ramas principales (01 a 10) son los hijos directos de `root`.
2. Completar: `id` único, `title`, `description`, `status`, `category`, `paths` (rutas relativas al repo de SuelosAR que existan), `dependencies` (ids de otros nodos), `pending`, `notes`.
3. Ejecutar `node scripts/validate-catalog.mjs` y verificar que no haya errores.

### Cómo modificar el estado de un nodo existente

- Cambiar únicamente el campo `status` y, si corresponde, `notes` con la **evidencia** (commit, prueba, documento).
- Estados válidos: `IMPLEMENTADO`, `PARCIAL`, `EN_DESARROLLO`, `PENDIENTE`, `INVESTIGAR`, `VALIDACION_PENDIENTE`.

### Alcance de los datos

- Los estados y datos automáticos salen del **último commit remoto** de `main` y `beta`. El monitor local solo agrega marcas «Sin publicar» y «Sin commit», siempre separadas y sin cambiar estados. Esto se declara en `project.scope` y en la página.
- Un archivo puede estar en `localOnlyPaths` cuando existe en el equipo de build pero está excluido de Git por diseño (hoy, `assets/maps/soil_polygons.pmtiles`). Ese archivo no se versiona, no se regenera ni se sube desde Atlas.

### Lector local del proyecto SuelosAR (proyecto local)

Detalle completo en `docs/ATLAS_ARCHITECTURE.md` (sección 13) y `docs/ATLAS_MAINTENANCE.md` (sección 13).

- Atlas puede conectarse a una copia local de SuelosAR desde el navegador con la File System Access API. Solo en Chrome o Edge de escritorio, con un clic del usuario en el selector de carpetas. Sin servicios, sin procesos en segundo plano.
- Solo lectura: no escribir en la carpeta, no ejecutar código del proyecto, no modificar Git ni SuelosAR.
- No subir nada: el permiso y el inventario quedan en IndexedDB de este navegador, como metadatos (rutas, tamaños, hashes, nombres de clases, conteos). Nunca contenido de archivos.
- No leer: `build/`, `.dart_tool/`, `node_modules/`, cachés, `keys/`, `.vscode/`, `.gradle/`, `.env`, `key.properties`, `local.properties`, `google-services.json`, claves y keystores, ni binarios. Los sensibles solo se cuentan, sin mostrar sus nombres.
- Revisión cada 15 minutos mientras la página esté abierta, solo de los archivos cambiados y de los que los importan. Al reabrir Atlas revisa de nuevo si el navegador conservó el permiso; si no, pide confirmación con un clic.
- Cambios sin commit y commits locales nunca se presentan como publicados. La comparación con GitHub usa los datos de `repo_status.json` y se muestra aparte.
- El lector nunca modifica `data/atlas_catalog.json` ni los estados manuales.
- Monitor local (`scripts/monitor-local.mjs`): servicio de solo lectura en `127.0.0.1`, que reutiliza el lector de `assets/local-scan.js` para analizar SuelosAR. Sus resultados privados van a una carpeta del usuario fuera del repositorio. No agrega nodos ni cambia estados: las propuestas requieren aprobación y edición manual del catálogo. Detalle en `docs/ATLAS_ARCHITECTURE.md` (sección 14).

### Qué archivos se pueden modificar

- Se pueden modificar: `data/atlas_catalog.json`, `index.html`, `assets/*`, `scripts/*`, `docs/*`, `CLAUDE.md`, `README.md`, `.github/workflows/*`.
- No modificar a mano: `data/generated/*`.
- No agregar código fuente, PDFs, PMTiles ni datos privados de SuelosAR a este repositorio.

### Qué reglas no deben romperse

1. **Atlas es independiente de la app Flutter.** No modificar SuelosAR para implementar ni mantener Atlas.
2. **No marcar nada como IMPLEMENTADO sin evidencia.** Existencia de código ≠ funcionamiento comprobado. Ante la duda, usar `VALIDACION_PENDIENTE`.
3. **No marcar una provincia como integrada solo porque existe una carpeta o archivo.**
4. **No inventar funcionalidades futuras.** Solo aparecen si están documentadas en el repo de SuelosAR o son propuestas expresas del usuario.
5. **Sin secretos.** No publicar tokens, claves, URLs de servicios privados, endpoints internos, contenido de `.env`, `supabase.env.json`, `key.properties`, ni código fuente de SuelosAR.
6. **Sin dependencias innecesarias.** No agregar frameworks, bases de datos, paneles administrativos ni autenticación propia.
7. **No modificar el repositorio de SuelosAR** (ni su versión `versionName`/`versionCode`, ni sus ramas, ni sus PMTiles, PDFs o configuración Supabase) desde Atlas.
8. **No hacer commits, pushes ni releases sin autorización explícita del usuario.**
9. **No eliminar archivos existentes** para simplificar el proyecto y no ejecutar tareas destructivas.
10. **Mantener el HTML sin build**: cualquier cambio debe poder abrirse con `node scripts/serve.mjs`.

### Validación mínima antes de entregar un cambio

- `node --check` sobre los scripts modificados.
- `node scripts/validate-catalog.mjs`.
- `node scripts/update-atlas-data.mjs --repo <ruta-a-suelosar>` si cambió el generador o el catálogo referencia rutas nuevas.
- Abrir la página localmente y comprobar: nodos visibles, expandir/contraer, buscador, panel de detalle, responsive.
- Si cambió el diseño: probar en 375×812, 390×844, 768×1024, 1366×768 y 1920×1080 (ver `docs/ATLAS_MAINTENANCE.md`, sección 10).

### Sistema visual (reglas del rediseño)

Detalle completo en `docs/ATLAS_ARCHITECTURE.md` (sección 6) y en `docs/ATLAS_MAINTENANCE.md` (sección 9). Reglas que no se rompen:

- Tema oscuro verdoso con un solo acento (verde SuelosAR). Colores de estado y categoría solo en bordes, pastillas y tarjetas; sin rellenos llamativos.
- Los tokens de color, tamaño y espaciado viven en `:root` de `assets/atlas.css`. No poner colores sueltos en componentes.
- Todo estado se muestra con color **y** texto. Nunca solo color.
- Textos con contraste mínimo 4,5:1; bordes de controles y colores de categoría 3:1 (WCAG 2.x).
- Controles táctiles de al menos 44 px en móvil.
- Respetar `prefers-reduced-motion`. Sin efectos decorativos pesados.
- Móvil: lista jerárquica vertical como vista principal; detalle en hoja inferior con botón de cierre. No reducir el escritorio a escala.
- Escritorio: mapa mental de dos lados con la raíz al centro; panel lateral plegable.
- Sin innerHTML con datos; el contenido se escribe con `textContent` o nodos DOM.
- No cambiar estados, descripciones ni datos para resolver un problema de diseño.
- No declarar probada una interacción táctil real sin dispositivo.

### Plataformas y animaciones (reglas de la fase multiplataforma)

Detalle en `docs/ATLAS_ARCHITECTURE.md` (secciones 4.3, 6.15 y 6.16) y en `docs/ATLAS_MAINTENANCE.md` (secciones 11 y 12).

- Antes de clasificar una funcionalidad por plataforma, auditar el código de SuelosAR en solo lectura. Un alcance `shared`, `android`, `windows` o `different` exige `evidence` con rutas que existan en SuelosAR.
- No marcar `shared` solo porque la clase está en una carpeta compartida. Revisar condicionales de plataforma.
- `different` exige implementación y diferencias en Android y en Windows. No inventar diferencias.
- Un componente compartido aparece una sola vez en el catálogo; las ramas de plataforma lo referencian en `includes`.
- Las relaciones de tipo conceptual no se presentan como ejecución. Los recorridos (`processes`) necesitan fuente por paso.
- Las animaciones cumplen una función (mostrar una dependencia, un flujo o una ruta) y respetan `prefers-reduced-motion`. No mueven el mapa ni bloquean la navegación.

### Experiencia de uso (reglas de la fase UX)

- La ficha de un nodo tiene dos niveles: primero qué es, a qué módulo pertenece, estado y, si existen en el catálogo, para qué sirve y qué permite hacer; la información técnica va plegada.
- Los campos `purpose` y `capabilities` solo se completan con información confirmada. Si no hay certeza, no se agregan: la ficha no inventa texto.
- El estado del nodo central (SUELOSAR) no se presenta como el estado de todo el proyecto. Su ficha lo aclara.
- Las tarjetas de estado cuentan funcionalidades (nodos sin subelementos). Los nodos estructurales se explican aparte. No se muestran porcentajes de avance.
- Todo control deshabilitado explica por qué en texto visible, no solo en un `title`.

### Vista «Panel» (bugs e ideas)

Detalle en `docs/ATLAS_PANEL_PRODUCTO.md` y en `docs/ATLAS_ARCHITECTURE.md` (sección 15).

- Las **ideas** son del usuario: viven en su navegador y, si lo eligió, en un archivo suyo. No agregan nodos al mapa ni cambian estados. No hay archivo de ideas en el repositorio.
- El único archivo que la página modifica es el de ideas: uno que el usuario elige una vez y que después se actualiza con cada cambio. No elegir ni escribir dentro de SuelosAR. Atlas no se conecta a cuentas de Google ni de Microsoft.
- «Marcar como arreglado» es la confirmación del usuario y queda en su navegador. Al registro oficial llega solo con `scripts/bugs.mjs importar`. Un agente no marca bugs como arreglados por él.
- Los paneles están fijos; se mueven y estiran solo en modo edición. No agregar arrastres ni cambios de disposición fuera de ese modo.
- Las claves de almacenamiento (`atlas.bugs-locales.v1`, `atlas.ideas.v1`, `atlas.panel-layout.v1`) guardan cosas del usuario: no cambiar su formato sin leer lo anterior.
- «Copiar encargo» usa solo datos cargados en Atlas. No inventa texto.
