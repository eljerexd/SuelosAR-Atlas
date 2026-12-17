# Lector local de SuelosAR: instrucciones para la prueba con tu carpeta

Estado al 2026-12-17. La prueba con una carpeta real requiere un clic tuyo en el selector de carpetas del navegador; Atlas no puede hacerlo por sí mismo.

## Qué necesitás

- Google Chrome o Microsoft Edge de escritorio. El lector usa la File System Access API, que no existe en el panel de navegador de la app de Claude ni en navegadores móviles. Ahí el lector muestra «Proyecto no disponible», y eso es una limitación del entorno, no un defecto de Atlas.
- Abrir Atlas en el navegador (por ejemplo `http://localhost:4173` con `node scripts/serve.mjs`, o la página publicada si existe).

## Pasos

1. En la cabecera, tocá el indicador **Local** (botón «Proyecto local: …»). Se abre la ventana del proyecto local.
2. Tocá **Conectar proyecto local**. El navegador muestra su selector de carpetas: elegí la carpeta raíz de SuelosAR (`suelosar`).
3. Atlas analiza la carpeta en modo solo lectura. Estados que podés ver:
   - **Analizando**: en curso.
   - **Conectado** o **Actualizado**: el análisis terminó. «Actualizado» indica que la última revisión ya está al día.
   - **Permiso requerido**: el navegador retiró el permiso al reabrir la página. Tocá **Reconectar** y confirmá con un clic.
   - **Proyecto no disponible**: el navegador no ofrece el selector (ver «Qué necesitás»).
   - **No conectado**: todavía no elegiste carpeta.
4. Revisá el informe: rutas, tamaños, hashes, nombres de clases y conteos. El informe muestra cambios sin commit y commits locales aparte, y nunca los presenta como publicados.
5. Para forzar una revisión ahora, tocá **Actualizar ahora**. Si no lo tocás, Atlas revisa solo cada 15 minutos mientras la página esté abierta (constante `REVIEW_MS` en `assets/local-project.js`).
6. Para quitar el acceso, tocá **Desconectar**. Atlas elimina la referencia a la carpeta de su almacenamiento del navegador. Tu carpeta no se toca.
7. **Elegir otra carpeta** cambia la carpeta conectada.

## Qué garantiza Atlas (y qué no)

- Solo lectura: no escribe en la carpeta, no ejecuta código del proyecto, no modifica Git.
- No sube nada: el permiso y el inventario quedan en IndexedDB de ese navegador. Solo metadatos (rutas, tamaños, hashes, nombres de clases, conteos), nunca contenido.
- No lee `build/`, `.dart_tool/`, `node_modules/`, cachés, `keys/`, `.vscode/`, `.gradle/`, `.env`, `key.properties`, `local.properties`, `google-services.json`, claves ni keystores. Los sensibles solo se cuentan, sin mostrar sus nombres.
- `data/atlas_catalog.json` y los estados manuales nunca se modifican desde el lector.

## Qué queda por verificar con tu carpeta (no automatizable aquí)

- Que el selector aparezca y que el análisis termine con tu carpeta real.
- Que «Reconectar» funcione después de cerrar y reabrir el navegador.
- Que la revisión automática cada 15 minutos actualice el informe al cambiar un archivo.
- Que «Desconectar» deje de mostrar el informe.

Cuando hagas estas pruebas, anotá el resultado en `docs/ATLAS_TRABAJO_AUTONOMO_LOG.md` (o decime el resultado y lo registro yo). Hasta entonces, el lector se registra como **validado en código y en navegador sin carpeta real**, no como validado con tu carpeta.
