# Auditoría de SuelosAR desde Atlas

Fecha: 2026-12-17. Alcance: auditoría documental y de existencia, en solo lectura, sobre el repositorio original de SuelosAR (rama `beta`, versión `1.8.1+35`). No modifica SuelosAR, no ejecuta su código y no cambia estados de Atlas.

## Qué se verificó

| Control | Resultado |
|---|---|
| Funcionalidades auditadas (hojas del catálogo) | 70 de 70 |
| Rutas de implementación citadas en el catálogo | Todas existen en SuelosAR (0 faltantes) |
| Archivos de prueba citados en la evidencia | 76 archivos distintos; todos existen (0 faltantes) |
| Funcionalidades con al menos una prueba citada | 52 |
| Funcionalidades sin prueba citada | 18: gis-busqueda, gis-gps, gis-lotes, cartas-catalogo, cartas-buscador, cartas-vinculacion, cartas-faltante, ba-villarino, prov-lp, prov-otras, sync-no-verificado, app-gis, app-config, app-almacenamiento, app-accesibilidad, app-reporte, infra-metadatos, dist-rollback |
| Coincidencia con el indicador «no probado» | Las 18 sin prueba citada coinciden con las 18 marcadas «no probado» |
| Estado del repositorio original | 30 entradas en `git status` (sin cambios nuevos), rama `beta`, versión `1.8.1+35` |

## Qué no verifica esta auditoría

- **No ejecuta las pruebas de SuelosAR.** Que el archivo de prueba exista no significa que pase. Las pruebas ejecutadas en esta jornada se registran aparte en el historial (A-14 y las anteriores).
- **No prueba el funcionamiento en dispositivo.** Las verificaciones manuales (MV-001 a MV-013) siguen pendientes y solo las puede confirmar el usuario.
- **No cambia estados.** Un nodo solo pasa a «funcional» con confirmación del usuario, con fecha y origen.

## Hallazgos que siguen abiertos

- P-002 (ciclo de vida de MapLibre en Android): en la misma jornada, la prueba de reanudación falló (símbolos 36 antes y 0 después). La prueba de localidades tras zoom y paneo sí pasó (32 áreas).
- P-001 (símbolos del PDF que se pierden al pasar al mapa): sin corregir.
- P-003 (resaltado de provincia solo en Android): decisión pendiente del usuario.

## Cómo repetir la comprobación

Desde la carpeta de Atlas, con SuelosAR en `<carpeta-de-suelosar>`. El comando solo lee archivos:

```
node scripts/validate-catalog.mjs
```

La comprobación de rutas y pruebas citadas se repite leyendo el catálogo y verificando la existencia de cada ruta bajo la carpeta de SuelosAR. No requiere ejecutar Flutter.
