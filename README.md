# SuelosAR Atlas

Mapa mental interactivo del ecosistema **SuelosAR**: sus funcionalidades, cómo se organizan y se relacionan, en qué estado está cada una, y qué ha cambiado recientemente en su repositorio.

Atlas es un proyecto **independiente**. Es una página estática (HTML, CSS y JavaScript sin framework ni build) que lee sus propios datos. No incluye código fuente de la aplicación SuelosAR ni del sitio web, y no modifica ninguno de esos proyectos.

---

## Qué es y para qué sirve

- **Entender rápido qué hace SuelosAR y qué falta.** Cada funcionalidad tiene un estado (implementado, parcial, en desarrollo, pendiente, a investigar o validación pendiente) y, por separado, un nivel de validación.
- **Ver la actividad reciente** del repositorio de SuelosAR en `main` y `beta`: último commit, archivos tocados y módulos afectados.
- **Servir de referencia de mantenimiento**: cada afirmación del mapa debe tener evidencia (commit, prueba o documento), y el historial de auditorías queda registrado en el proyecto.

## Características principales

- **Mapa mental** de dos lados con la raíz al centro, ramas plegables y panel lateral.
- **Lista jerárquica** como vista principal en móvil, con fichas de cada nodo.
- **Indicadores de estado filtrables**: al tocar un estado, el mapa muestra solo sus funcionalidades, expande las ramas necesarias y permite recorrer los resultados. «Validación pendiente» cuenta lo que ya está construido (completo o en parte) y todavía no se validó.
- **Vistas por plataforma**: General, Android y Windows.
- **Procesos explicados**: recorridos paso a paso con su fuente en el código o en la documentación.
- **Buscador** de módulos, funcionalidades, provincias, archivos y estados.
- **Panel de bugs** con almacenamiento local y oficial separados, «Marcar como arreglado», y exportación e importación en JSON.
- **Panel de ideas** para anotar lo que viene, con guardado opcional en un archivo propio (por ejemplo dentro de Drive u OneDrive).
- **Paneles acomodables:** en modo edición se arrastran y se estiran; la disposición queda guardada.
- **Copiar encargo:** desde un bug, una tarjeta o una idea, un texto listo para pegar en Claude Code.
- **Lector local opcional** (Chrome o Edge de escritorio): permite comparar una copia local de SuelosAR con el inventario de Atlas. Es de solo lectura y no sube nada.

## Arquitectura

Atlas no tiene backend ni base de datos. El único proceso en segundo plano es el monitor local, que es opcional.

```
index.html                 Página principal
assets/                    Lógica y estilos del cliente
  atlas.js                 Mapa, lista, fichas, buscador, procesos y filtros
  atlas.css                Sistema visual (tokens de color en :root)
  filter-model.mjs         Criterios de los indicadores de estado (sin DOM)
  control.js               Panel de reportes de bugs
  control-model.mjs        Modelo del panel de reportes (sin DOM)
  ideas.js, ideas-model.mjs, ideas-file.js   Panel de ideas y su archivo
  panels.js, panels-model.mjs                Mover y estirar los paneles
  encargo.js, encargo-model.mjs              Botón «Copiar encargo»
  local-project.js         Interfaz del lector local
  local-scan.js            Lógica del lector local (solo lectura)
  product-model.mjs        Modelo de la vista de producto
  device-runs-model.mjs    Modelo de las pruebas en dispositivo
data/                      Datos que consume la página
  atlas_catalog.json       Inventario manual: nodos, estados, evidencias y procesos
  atlas_bugs.json          Registro oficial de bugs
  atlas_historial.json     Historial de auditorías y verificaciones
  atlas_*.json             Problemas, conflictos, validaciones manuales, pruebas en dispositivo y snapshots
  generated/repo_status.json  Datos automáticos del repositorio (no editar a mano)
scripts/                   Herramientas de validación, mantenimiento y servidor local
tests/                     Pruebas automatizadas (Node test runner)
docs/                      Documentación de arquitectura, mantenimiento y auditorías
.github/workflows/         Actualización automática de datos (desactivada, ver abajo)
```

Flujo de datos: el catálogo (`data/atlas_catalog.json`) lo mantiene una persona a mano. Los datos del repositorio (`data/generated/repo_status.json`) los genera `scripts/update-atlas-data.mjs` leyendo Git en solo lectura. La página carga ambos archivos y no escribe en ellos.

Reglas de diseño y de datos: ver `CLAUDE.md` y `docs/ATLAS_ARCHITECTURE.md`.

## Requisitos

- **Node.js 18 o superior**, para el servidor local, las pruebas y los validadores. No hay dependencias que instalar (`npm install` no es necesario).
- **Git**, solo si se quiere regenerar los datos desde un clon de SuelosAR.
- **Un navegador moderno** para usar la página. El lector local requiere Chrome o Edge de escritorio.

## Cómo ejecutarlo localmente

Desde la raíz del proyecto:

```bash
node scripts/serve.mjs            # puerto 4173 por defecto
node scripts/serve.mjs 8080       # o indicando otro puerto
```

Abrir `http://localhost:4173` en el navegador.

## Monitor local (opcional)

Un servicio de solo lectura en `127.0.0.1` permite que Atlas analice un clon local de SuelosAR y detecte cambios y tecnologías nuevas antes de un commit:

```powershell
node scripts/monitor-local.mjs --repo <ruta-a-SuelosAR>
```

Después abrir Atlas, tocar «Local» y usar la sección «Monitor local». El mapa marca las tarjetas con cambios «Sin publicar» o «Sin commit». Detalle en `docs/ATLAS_MAINTENANCE.md` (sección 14) y `docs/ATLAS_ARCHITECTURE.md` (sección 14).

## Cómo ejecutar los tests

```bash
node --test tests/control.test.mjs tests/atlas.test.mjs tests/control-importacion.test.mjs tests/filtros-estado.test.mjs tests/monitor.test.mjs tests/provincias.test.mjs tests/arquitectura.test.mjs tests/encargo.test.mjs tests/ideas.test.mjs tests/panels.test.mjs
```

Son 156 pruebas: 75 de la app y el panel de bugs, 16 de encargos, ideas y paneles, 8 de los indicadores de estado, 20 del monitor local, 13 del reconocimiento de provincias y 24 del analizador de arquitectura (con repositorios temporales o datos ficticios, nunca con SuelosAR).

## Validadores

Ejecutar antes de entregar un cambio:

```bash
node --check assets/atlas.js                 # sintaxis de cualquier archivo modificado
node scripts/validate-catalog.mjs            # catálogo: estados, evidencias, plataformas, procesos
node scripts/bugs.mjs validar                # registro oficial de bugs
node scripts/check-doc-counts.mjs            # cifras de la documentación contra el catálogo
node scripts/record-atlas-snapshot.mjs --check
node scripts/build-manual-checklist.mjs --check
node scripts/build-device-runs.mjs --check
```

## Cómo actualizar los datos

### 1. Inventario manual (`data/atlas_catalog.json`)

- Agregar un nodo dentro del arreglo `children` de su rama padre. Completar `id`, `title`, `description`, `status`, `category`, `paths`, `dependencies`, `pending` y `notes`.
- Cambiar un estado solo con **evidencia** (commit, prueba o documento) en `notes`. No marcar nada como `IMPLEMENTADO` sin evidencia.
- Después de editar, ejecutar `node scripts/validate-catalog.mjs`.

### 2. Datos del repositorio de SuelosAR (`data/generated/repo_status.json`)

Requiere un clon local de SuelosAR. El generador lo lee en solo lectura:

```bash
node scripts/update-atlas-data.mjs --repo <ruta-al-clon-de-suelosar> [--branches main,beta]
```

También puede indicarse la ruta en la variable de entorno `SUELOSAR_REPO`.

### 3. Actualización automática

El workflow `.github/workflows/update-atlas.yml` puede regenerar los datos en GitHub. **Está desactivado**: no tiene ejecución programada y su job de publicación en GitHub Pages tiene `if: false`. Para reactivarlo hace falta una decisión explícita sobre la publicación del sitio; el archivo indica qué bloques restaurar.

## Cómo contribuir

1. Leer `CLAUDE.md` (reglas permanentes) y `docs/ATLAS_MAINTENANCE.md` (procedimientos paso a paso).
2. Hacer el cambio en una rama propia.
3. Ejecutar las pruebas y los validadores de la sección anterior.
4. Si cambia el diseño, comprobar la página en 375×812, 390×844, 768×1024, 1366×768 y 1920×1080.
5. Documentar el cambio en `docs/` y, si corresponde, en `data/atlas_historial.json`.

Reglas que no se rompen:

- No agregar código fuente, PDFs, PMTiles ni datos privados de SuelosAR.
- No agregar credenciales, tokens ni claves. `.gitignore` excluye `.env`, claves y keystores.
- No agregar frameworks, bases de datos ni autenticación propia.
- No eliminar evidencias ni registros históricos.

## Estructura de la documentación

- `docs/ATLAS_ARCHITECTURE.md`: arquitectura, datos y automatizaciones.
- `docs/ATLAS_MAINTENANCE.md`: procedimientos de mantenimiento.
- `docs/ATLAS_PANEL_PRODUCTO.md`: vista de producto.
- `docs/ATLAS_*AUDITORIA*.md` y `docs/ATLAS_VALIDACION_*.md`: auditorías y validaciones con su fecha y su alcance.

## Alcance de los datos

Atlas muestra el último commit remoto de `main` y `beta` de SuelosAR. No incluye cambios locales sin commitear. Los archivos que existen solo en el equipo de compilación y no se versionan se listan aparte (`localOnlyPaths`).

## Licencia

Pendiente de definir por el titular del proyecto.

## Descripción original del repositorio

El README inicial de GitHub decía:

> # SuelosAR-Atlas
> Mapa conseptual para entender SUELOAR

Se conserva aquí tal cual, con sus erratas, como registro del origen del proyecto.
