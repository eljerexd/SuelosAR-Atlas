# Evidencia por funcionalidad (generado desde el catálogo)

Generado el 2026-12-17 desde `data/atlas_catalog.json`. Cada fila sale del catálogo; no se editó a mano. Implementación y validación son dimensiones separadas.

Lectura de columnas: **implementación** = completa / parcial / no_implementado. **validación** = no_probado (sin pruebas identificadas), automatizadas (existen archivos de prueba, no ejecutadas), ejecutadas (registro de ejecución de otro commit o suite), funcional (QA registrada, local o en dispositivo o emulador, o confirmación directa del responsable en el caso de sync-supabase), produccion (uso real verificado; ninguna hoy). Los pendientes de evidencia se indican por fila.

| # | id | Funcionalidad | Módulo | Implementación | Validación | Alcance | Evidencia que falta |
|---|---|---|---|---|---|---|---|
| 1 | `gis-motor` | Motor cartográfico | 01. Mapa GIS | completa | ejecutadas | different | ejecución sin QA funcional en dispositivo; sin validación en producción |
| 2 | `gis-pmtiles` | PMTiles | 01. Mapa GIS | completa | automatizadas | different | pruebas existentes sin ejecutar; sin validación en producción |
| 3 | `gis-poligonos` | Polígonos de suelos | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 4 | `gis-metadatos` | Metadatos de unidades | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 5 | `gis-capas` | Capas cartográficas | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 6 | `gis-busqueda` | Búsqueda de localidades, unidades y series | 01. Mapa GIS | completa | no_probado | shared | sin pruebas identificadas; sin validación en producción |
| 7 | `gis-gps` | GPS y ubicación | 01. Mapa GIS | completa | no_probado | shared | sin pruebas identificadas; sin validación en producción |
| 8 | `gis-mediciones` | Mediciones de distancia y superficie | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 9 | `gis-marcadores` | Marcadores personales | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 10 | `gis-favoritos` | Favoritos de unidades del mapa | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 11 | `gis-lotes` | Análisis de lotes | 01. Mapa GIS | completa | no_probado | shared | sin pruebas identificadas; sin validación en producción |
| 12 | `gis-export` | Exportación de mediciones | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 13 | `gis-cache` | Caché y rendimiento | 01. Mapa GIS | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 14 | `cartas-biblioteca` | Biblioteca de PDF | 02. Cartas de suelo | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 15 | `cartas-catalogo` | Catálogo de cartas | 02. Cartas de suelo | completa | no_probado | shared | sin pruebas identificadas; sin validación en producción |
| 16 | `cartas-buscador` | Buscador | 02. Cartas de suelo | completa | no_probado | shared | sin pruebas identificadas; sin validación en producción |
| 17 | `cartas-filtros` | Filtros por provincia | 02. Cartas de suelo | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 18 | `cartas-visor` | Visor PDF | 02. Cartas de suelo | completa | automatizadas | different | pruebas existentes sin ejecutar; sin validación en producción |
| 19 | `cartas-series` | Resolución de series | 02. Cartas de suelo | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 20 | `cartas-vinculacion` | Vinculación unidades ↔ documentos | 02. Cartas de suelo | parcial | no_probado | shared | implementación: parcial; sin pruebas identificadas; sin validación en producción |
| 21 | `cartas-favoritos` | Favoritos de cartas | 02. Cartas de suelo | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 22 | `cartas-faltante` | Documentación faltante | 02. Cartas de suelo | no_implementado | no_probado | na | implementación: no_implementado; sin pruebas identificadas; sin validación en producción |
| 23 | `ba-villarino` | Villarino y Patagones | 03. Provincias y cobertura › Buenos Aires | no_implementado | no_probado | unverified | implementación: no_implementado; sin pruebas identificadas; sin validación en producción; plataforma sin verificar |
| 24 | `prov-sf` | Santa Fe | 03. Provincias y cobertura | parcial | automatizadas | different | implementación: parcial; pruebas existentes sin ejecutar; sin validación en producción |
| 25 | `prov-cba` | Córdoba | 03. Provincias y cobertura | parcial | automatizadas | different | implementación: parcial; pruebas existentes sin ejecutar; sin validación en producción |
| 26 | `prov-lp` | La Pampa | 03. Provincias y cobertura | no_implementado | no_probado | unverified | implementación: no_implementado; sin pruebas identificadas; sin validación en producción; plataforma sin verificar |
| 27 | `prov-otras` | Otras provincias | 03. Provincias y cobertura | no_implementado | no_probado | unverified | implementación: no_implementado; sin pruebas identificadas; sin validación en producción; plataforma sin verificar |
| 28 | `sync-supabase` | Supabase (esquema y RPC) | 04. Sincronización | completa | funcional | shared | sin validación en producción |
| 29 | `sync-identidad` | Identidad de dispositivo | 04. Sincronización | completa | funcional | shared | sin validación en producción |
| 30 | `sync-grupos` | Grupos de sincronización | 04. Sincronización | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 31 | `sync-vinculacion` | Vinculación por código | 04. Sincronización | completa | funcional | shared | sin validación en producción |
| 32 | `sync-dispositivos` | Dispositivos asociados | 04. Sincronización | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 33 | `sync-datos` | Marcadores, mediciones y favoritos de unidad | 04. Sincronización | completa | funcional | shared | sin validación en producción |
| 34 | `sync-cola` | Cola persistente y sincronización incremental | 04. Sincronización | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 35 | `sync-conflictos` | Resolución de conflictos | 04. Sincronización | parcial | automatizadas | shared | implementación: parcial; pruebas existentes sin ejecutar; sin validación en producción |
| 36 | `sync-diagnostico` | Diagnóstico | 04. Sincronización | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 37 | `sync-no-verificado` | Datos que no se sincronizan | 04. Sincronización | no_implementado | no_probado | shared | implementación: no_implementado; sin pruebas identificadas; sin validación en producción |
| 38 | `sync-arranque` | Compuertas de arranque de sincronización | 04. Sincronización | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 39 | `sync-migracion` | Migración de datos locales e historial inicial | 04. Sincronización | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 40 | `app-inicio` | Inicio | 05. Aplicación y experiencia de usuario | completa | automatizadas | different | pruebas existentes sin ejecutar; sin validación en producción |
| 41 | `app-navegacion` | Navegación | 05. Aplicación y experiencia de usuario | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 42 | `app-gis` | Pantalla GIS | 05. Aplicación y experiencia de usuario | completa | no_probado | different | sin pruebas identificadas; sin validación en producción |
| 43 | `app-config` | Configuración | 05. Aplicación y experiencia de usuario | completa | no_probado | different | sin pruebas identificadas; sin validación en producción |
| 44 | `app-almacenamiento` | Almacenamiento | 05. Aplicación y experiencia de usuario | completa | no_probado | shared | sin pruebas identificadas; sin validación en producción |
| 45 | `app-descarga` | Descarga por provincia | 05. Aplicación y experiencia de usuario | completa | automatizadas | android | pruebas existentes sin ejecutar; sin validación en producción |
| 46 | `app-accesibilidad` | Accesibilidad | 05. Aplicación y experiencia de usuario | parcial | no_probado | unverified | implementación: parcial; sin pruebas identificadas; sin validación en producción; plataforma sin verificar |
| 47 | `app-notificaciones` | Avisos dentro de la app | 05. Aplicación y experiencia de usuario | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 48 | `app-reporte` | Reporte de problemas por correo | 05. Aplicación y experiencia de usuario | completa | no_probado | unverified | sin pruebas identificadas; sin validación en producción; plataforma sin verificar |
| 49 | `infra-prefs` | Preferencias locales (SharedPreferences) | 06. Infraestructura y datos | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 50 | `infra-metadatos` | Metadatos JSON | 06. Infraestructura y datos | parcial | no_probado | shared | implementación: parcial; sin pruebas identificadas; sin validación en producción |
| 51 | `infra-pmtiles` | Archivos PMTiles e integridad SHA-256 | 06. Infraestructura y datos | completa | automatizadas | different | pruebas existentes sin ejecutar; sin validación en producción |
| 52 | `infra-cache` | Cachés | 06. Infraestructura y datos | completa | automatizadas | shared | pruebas existentes sin ejecutar; sin validación en producción |
| 53 | `dist-android` | Android (APK/AAB) | 07. Distribución y actualizaciones | completa | automatizadas | android | pruebas existentes sin ejecutar; sin validación en producción |
| 54 | `dist-play` | Google Play Feature Delivery | 07. Distribución y actualizaciones | completa | automatizadas | android | pruebas existentes sin ejecutar; sin validación en producción |
| 55 | `dist-inno` | Instalador Inno Setup | 07. Distribución y actualizaciones | parcial | funcional | windows | implementación: parcial; sin validación en producción |
| 56 | `dist-updater` | Actualizador de Windows | 07. Distribución y actualizaciones | completa | ejecutadas | windows | ejecución sin QA funcional en dispositivo; sin validación en producción |
| 57 | `dist-github` | GitHub Releases | 07. Distribución y actualizaciones | completa | automatizadas | windows | pruebas existentes sin ejecutar; sin validación en producción |
| 58 | `dist-diferenciales` | Paquetes diferenciales | 07. Distribución y actualizaciones | parcial | funcional | windows | implementación: parcial; sin validación en producción |
| 59 | `dist-rollback` | Validación y rollback | 07. Distribución y actualizaciones | parcial | no_probado | windows | implementación: parcial; sin pruebas identificadas; sin validación en producción |
| 60 | `dist-manifiesto` | Manifiesto de instalación de Windows | 07. Distribución y actualizaciones | completa | automatizadas | windows | pruebas existentes sin ejecutar; sin validación en producción |
| 61 | `dist-indicador` | Indicador y avisos de actualización de Windows | 07. Distribución y actualizaciones | completa | automatizadas | windows | pruebas existentes sin ejecutar; sin validación en producción |
| 62 | `an-firebase` | Firebase Analytics y Crashlytics | 08. Analítica | completa | automatizadas | android | pruebas existentes sin ejecutar; sin validación en producción |
| 63 | `an-windows` | Métricas de instalaciones Windows | 08. Analítica | completa | automatizadas | windows | pruebas existentes sin ejecutar; sin validación en producción |
| 64 | `an-eventos` | Eventos | 08. Analítica | completa | automatizadas | different | pruebas existentes sin ejecutar; sin validación en producción |
| 65 | `and-interfaz` | Interfaz y experiencia móvil | 11. Android (versión móvil) | completa | automatizadas | android | pruebas existentes sin ejecutar; sin validación en producción |
| 66 | `and-limites` | Limitaciones de la versión Android | 11. Android (versión móvil) | completa | automatizadas | android | pruebas existentes sin ejecutar; sin validación en producción |
| 67 | `win-interfaz` | Interfaz de escritorio | 12. Windows (escritorio) | completa | automatizadas | windows | pruebas existentes sin ejecutar; sin validación en producción |
| 68 | `win-selector` | Selección del motor GIS | 12. Windows (escritorio) | completa | automatizadas | windows | pruebas existentes sin ejecutar; sin validación en producción |
| 69 | `win-fallback` | Fallback gráfico a flutter_map | 12. Windows (escritorio) | completa | automatizadas | windows | pruebas existentes sin ejecutar; sin validación en producción |
| 70 | `win-recursos` | Recursos incluidos en el paquete | 12. Windows (escritorio) | completa | funcional | windows | sin validación en producción |
