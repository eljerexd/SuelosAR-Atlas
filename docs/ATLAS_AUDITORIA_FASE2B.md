# Auditoría Fase 2b y 2c: implementación, validación y estados corregidos

Fecha: 2026-12-16. Fuente: SuelosAR, rama `beta`, HEAD `7388ea4` (solo lectura). No se modificó SuelosAR, no se ejecutó Flutter, no se cambiaron versiones ni ramas, y no hay commits ni pushes.

## Qué cambió

- Cada funcionalidad (70) tiene dos dimensiones: `implementation` y `validation`, con sus notas.
- Fase 2c: se corrigieron siete estados con la evidencia de la tabla de abajo. No se modificó ningún otro estado.
- `data/atlas_catalog.json` tiene el bloque `dimensions` con las etiquetas y los significados.
- `scripts/validate-catalog.mjs` valida las dimensiones y sus notas obligatorias.
- `assets/atlas.js`: la ficha muestra «Implementación y validación»; la vista general, el resumen separado.

## Criterios

- **Implementación completa:** el código de la funcionalidad existe y está conectado a la app, sin componente importante faltante identificado. No dice nada sobre pruebas.
- **Implementación parcial:** falta un componente real (por ejemplo, una carta regional fuera del catálogo, una firma de instalador, o un estado o una resolución que no existen). Exige nota.
- **No implementado:** no hay implementación relevante.
- **No probado:** no hay archivos de prueba ni validación registrada.
- **Pruebas automatizadas existentes:** hay archivos de prueba. No se ejecutaron en esta auditoría.
- **Pruebas ejecutadas:** hay un registro de ejecución con resultado. Si el snapshot no es `beta 7388ea4`, la nota lo dice.
- **Validación funcional:** hay un registro de QA en dispositivo, emulador o VM. Si la cobertura es parcial, la nota lo dice.
- **Validado en producción:** ninguna funcionalidad lo tiene.

## Cambios de estado (Fase 2c, autorizados)

Solo estos siete estados cambiaron. Nada más cambió: títulos, descripciones, evidencias y rutas quedan igual.

| Nodo | Antes | Después | Motivo |
|---|---|---|---|
| `gis-motor` | Parcial | Validación pendiente | La paridad está implementada en el código: ambos motores implementan SoilMapEngine. En la ruta de flutter_map, GisMapScreen dibuja polígonos, marcadores, mediciones, capa de referencia y resaltado de provincias. Falta validar la paridad visual y MapLibre en Windows. |
| `sync-supabase` | Parcial | Validación pendiente | Migraciones, RPC y contratos presentes. Lo pendiente es validar contra el Supabase hospedado. |
| `sync-vinculacion` | Parcial | Validación pendiente | El código de vinculación está presente. Lo pendiente es validar contra Supabase hospedado, en Windows y en dispositivos físicos. |
| `infra-pmtiles` | Parcial | Validación pendiente | El mecanismo de PMTiles e integridad está presente. El archivo de Buenos Aires no está versionado por diseño, no por faltante de código. |
| `dist-updater` | Parcial | Validación pendiente | El servicio de actualización está implementado. Lo pendiente (diferencial de extremo a extremo, rollback, UAC y progreso) es validación. |
| `sync-conflictos` | Validación pendiente | Parcial | No se asigna el estado conflict ni hay resolución manual; markAsConflicted está declarado sin implementación. La fusión es por última escritura. |
| `app-accesibilidad` | Validación pendiente | Parcial | Hay ajustes parciales (animaciones y etiquetas semánticas). No hay auditoría completa de accesibilidad. |

Para `gis-motor` se revisó la paridad antes de cambiar el estado. El resultado es que la paridad está implementada y solo falta validarla, así que aplica el caso «VALIDACION_PENDIENTE» del criterio autorizado.

## Estadísticas definitivas

Estados (funcionalidades, 70): Implementado: 0, Parcial: 8, En desarrollo: 1, Pendiente: 3, Investigar: 2, Validación pendiente: 56.

Implementación y validación (70):

| Dimensión | Nivel | Cantidad |
|---|---|---:|
| Implementación | No implementado | 5 |
| Implementación | Parcialmente implementado | 9 |
| Implementación | Implementación completa | 56 |
| Validación | No probado | 18 |
| Validación | Pruebas automatizadas existentes | 43 |
| Validación | Pruebas ejecutadas | 2 |
| Validación | Validación funcional | 7 |
| Validación | Validado en producción | 0 |

Cruce de estado y dimensión de implementación (cada funcionalidad cuenta una vez):

| Estado | No implementado | Parcialmente implementado | Implementación completa | Total |
|---|---:|---:|---:|---:|
| Validación pendiente | 0 | 0 | 56 | 56 |
| Parcial | 0 | 8 | 0 | 8 |
| En desarrollo | 0 | 1 | 0 | 1 |
| Pendiente | 3 | 0 | 0 | 3 |
| Investigar | 2 | 0 | 0 | 2 |

Coherencia: ninguna discrepancia entre estado e implementación. Los 56 VALIDACION_PENDIENTE tienen implementación completa; los 8 PARCIAL y el EN_DESARROLLO tienen implementación parcial; los PENDIENTE e INVESTIGAR no tienen implementación.

Pendientes de validación (sin validación funcional ni de producción): 63 de 70. Implementadas con validación pendiente: 51 de 56.

## Funcionalidades (70)

| ID | Funcionalidad | Estado | Implementación | Validación |
|---|---|---|---|---|
| `an-eventos` | Eventos | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `an-firebase` | Firebase Analytics y Crashlytics | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `an-windows` | Métricas de instalaciones Windows | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `and-interfaz` | Interfaz y experiencia móvil | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `and-limites` | Limitaciones de la versión Android | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `app-almacenamiento` | Almacenamiento | Validación pendiente | Implementación completa | No probado |
| `app-config` | Configuración | Validación pendiente | Implementación completa | No probado |
| `app-descarga` | Descarga por provincia | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `app-gis` | Pantalla GIS | Validación pendiente | Implementación completa | No probado |
| `app-inicio` | Inicio | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `app-navegacion` | Navegación | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `app-notificaciones` | Avisos dentro de la app | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `app-reporte` | Reporte de problemas por correo | Validación pendiente | Implementación completa | No probado |
| `cartas-biblioteca` | Biblioteca de PDF | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `cartas-buscador` | Buscador | Validación pendiente | Implementación completa | No probado |
| `cartas-catalogo` | Catálogo de cartas | Validación pendiente | Implementación completa | No probado |
| `cartas-favoritos` | Favoritos de cartas | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `cartas-filtros` | Filtros por provincia | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `cartas-series` | Resolución de series | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `cartas-visor` | Visor PDF | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `dist-android` | Android (APK/AAB) | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `dist-github` | GitHub Releases | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `dist-indicador` | Indicador y avisos de actualización de Windows | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `dist-manifiesto` | Manifiesto de instalación de Windows | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `dist-play` | Google Play Feature Delivery | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `dist-updater` | Actualizador de Windows | Validación pendiente | Implementación completa | Pruebas ejecutadas |
| `gis-busqueda` | Búsqueda de localidades, unidades y series | Validación pendiente | Implementación completa | No probado |
| `gis-cache` | Caché y rendimiento | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-capas` | Capas cartográficas | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-export` | Exportación de mediciones | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-favoritos` | Favoritos de unidades del mapa | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-gps` | GPS y ubicación | Validación pendiente | Implementación completa | No probado |
| `gis-lotes` | Análisis de lotes | Validación pendiente | Implementación completa | No probado |
| `gis-marcadores` | Marcadores personales | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-mediciones` | Mediciones de distancia y superficie | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-metadatos` | Metadatos de unidades | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-motor` | Motor cartográfico | Validación pendiente | Implementación completa | Pruebas ejecutadas |
| `gis-pmtiles` | PMTiles | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `gis-poligonos` | Polígonos de suelos | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `infra-cache` | Cachés | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `infra-pmtiles` | Archivos PMTiles e integridad SHA-256 | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `infra-prefs` | Preferencias locales (SharedPreferences) | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `sync-arranque` | Compuertas de arranque de sincronización | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `sync-cola` | Cola persistente y sincronización incremental | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `sync-datos` | Marcadores, mediciones y favoritos de unidad | Validación pendiente | Implementación completa | Validación funcional |
| `sync-diagnostico` | Diagnóstico | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `sync-dispositivos` | Dispositivos asociados | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `sync-grupos` | Grupos de sincronización | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `sync-identidad` | Identidad de dispositivo | Validación pendiente | Implementación completa | Validación funcional |
| `sync-migracion` | Migración de datos locales e historial inicial | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `sync-supabase` | Supabase (esquema y RPC) | Validación pendiente | Implementación completa | Validación funcional |
| `sync-vinculacion` | Vinculación por código | Validación pendiente | Implementación completa | Validación funcional |
| `win-fallback` | Fallback gráfico a flutter_map | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `win-interfaz` | Interfaz de escritorio | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `win-recursos` | Recursos incluidos en el paquete | Validación pendiente | Implementación completa | Validación funcional |
| `win-selector` | Selección del motor GIS | Validación pendiente | Implementación completa | Pruebas automatizadas existentes |
| `app-accesibilidad` | Accesibilidad | Parcial | Parcialmente implementado | No probado |
| `cartas-vinculacion` | Vinculación unidades ↔ documentos | Parcial | Parcialmente implementado | No probado |
| `dist-inno` | Instalador Inno Setup | Parcial | Parcialmente implementado | Validación funcional |
| `dist-rollback` | Validación y rollback | Parcial | Parcialmente implementado | No probado |
| `infra-metadatos` | Metadatos JSON | Parcial | Parcialmente implementado | No probado |
| `prov-cba` | Córdoba | Parcial | Parcialmente implementado | Pruebas automatizadas existentes |
| `prov-sf` | Santa Fe | Parcial | Parcialmente implementado | Pruebas automatizadas existentes |
| `sync-conflictos` | Resolución de conflictos | Parcial | Parcialmente implementado | Pruebas automatizadas existentes |
| `dist-diferenciales` | Paquetes diferenciales | En desarrollo | Parcialmente implementado | Validación funcional |
| `ba-villarino` | Villarino y Patagones | Pendiente | No implementado | No probado |
| `cartas-faltante` | Documentación faltante | Pendiente | No implementado | No probado |
| `sync-no-verificado` | Datos que no se sincronizan | Pendiente | No implementado | No probado |
| `prov-lp` | La Pampa | Investigar | No implementado | No probado |
| `prov-otras` | Otras provincias | Investigar | No implementado | No probado |

## Qué no se verificó

- No se ejecutó ninguna prueba en esta pasada. «Pruebas ejecutadas» solo recoge los registros de QA existentes, que corresponden a otros snapshots (rama `main`, commit `7a8ba41`, build `1.8.2+27`) o a un simulador local.
- No hay validación en producción ni en Supabase hospedado.
- No hay validación en teléfonos físicos ni en Windows real para las funcionalidades que dependen de ello.
- La paridad entre motores se revisó en el código, no con una comparación visual.
