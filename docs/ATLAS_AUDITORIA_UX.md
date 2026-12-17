# Auditoría UX de SuelosAR Atlas: cambios aplicados

Fecha: 2026-12-17. Alcance: mapa, lista, fichas, búsqueda, leyenda, cabecera, pie, móvil y Panel de bugs. No se modificaron SuelosAR, sus ramas, versiones ni datos del catálogo. No hay commits.

## Cambios aplicados

**Mapa**
- Escala mínima de legibilidad de 0,9 (antes 0,5). Si el primer nivel no entra a esa escala, la vista arranca centrada en la raíz y se recorre arrastrando. El texto del módulo pasa de unos 7 px a unos 11 px en 1366 px de ancho.
- Estados y tipos de línea en una fila visible bajo los filtros («Estado» y «Dependencia / Datos / Concepto / Plataforma / En desarrollo»).
- Barra de filtros en una sola fila: plataforma, Vista general, Expandir rama, Contraer todo y Procesos.
- Se mantienen: franja lateral por estado, check verde en Implementado, borde y conexión punteados azules solo para En desarrollo, y sin flechas.

**Ficha**
- Una línea «Implementación · Validación» en lugar de cuatro repeticiones del estado.
- Explicación corta y en lenguaje sencillo para los casos que generan dudas (por ejemplo, En desarrollo con implementación parcial).
- Los códigos internos (EN_DESARROLLO, etc.) se muestran con su nombre visible. Los datos del catálogo no cambiaron.
- Notas de implementación y validación, dependencias, archivos y la comparación Android/Windows, plegadas en «Información técnica» o «Comparación entre Android y Windows».

**Móvil**
- Cabecera de 173 px (antes unos 200 px), con una sola pastilla de proyecto local.
- Filtros y acciones detrás de un botón «Filtros y acciones».
- Hoja de la ficha de hasta 46 % de la pantalla: la lista sigue visible encima.
- Controles de 44 px o más. Sin desbordes horizontales.

**Cabecera y pie**
- Pastilla de proyecto local con texto corto («Local · No disponible»).
- GitHub y el botón de actualizar pasan al pie.
- El pie dice solo lo necesario: último commit de main y beta, sin cambios locales.
- Fechas en formato único dd/mm/aaaa hh:mm.

**Inicio**
- Escritorio: abre en el Mapa. Móvil: abre en la Lista.
- El Panel de bugs sigue como vista independiente, con su diseño sencillo.

**Colores**
- «Pendiente» usa un tono neutro claro (#d6d3d1). El rojo intenso (#f87171) queda para errores (`--err`), y el rojo de bugs sigue en el Panel.

**Panel de bugs**
- «Ver cerrados y corregidos» aparece solo si hay bugs ocultos.
- El pie muestra dos líneas de conteo y la explicación de cómo incorporar reportes, plegada.

**Texto**
- El tamaño mínimo de los metadatos sube de 11 px a 12 px.

## Pendiente (no implementado)

- Filas de la lista más compactas (L1): se dejan para una segunda pasada.
- La búsqueda muestra «15 coincidencias · mostrando 14» sin forma de ver la última. Se deja para una segunda pasada.
- La clave de estados y tipos de línea ocupa dos filas en escritorio de 1366 px, porque no cabe en una. El alto superior es similar al anterior, aunque mejor organizado.
- Los textos de tipo de línea del catálogo («discontinua», «punteada fina») siguen en data/atlas_catalog.json. La leyenda ya no los usa.
- No revisé las vistas Android y Windows, el proyecto local ni los diálogos de importar y exportar del Panel.
