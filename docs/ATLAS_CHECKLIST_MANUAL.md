# Checklist de validación manual: SuelosAR Atlas

Generado por `scripts/build-manual-checklist.mjs` desde `data/atlas_validaciones_manuales.json`. No editar a mano: cambiar el JSON y volver a generar.

Cómo usarlo: marcá una sola casilla por tarea. `[ ]` pendiente o no realizada, `[x]` aprobada, `[!]` fallida. Escribí observaciones y la evidencia (captura, ruta o descripción). Después devolvé este archivo en el chat.

Estado al 2026-12-17: 8 de 13 pendientes.

## [ ] MV-001 · PDF → mapa: los símbolos vuelven a verse al regresar del visor

- Plataforma: Android
- Pasos:
  1. Instalar la versión beta de SuelosAR en el dispositivo o emulador Android.
  2. Abrir el mapa y anotar cuántos símbolos de localidades se ven (captura de pantalla).
  3. Abrir una carta PDF desde el mapa (el enlace a la carta de una unidad o localidad).
  4. Volver al mapa con el botón atrás del sistema.
  5. Esperar 10 segundos y capturar la pantalla de nuevo.
  6. Comparar con la captura inicial.
- Aprobado si: Los símbolos vuelven a aparecer en la misma cantidad y ubicación que antes de abrir la carta.
- Fallido si: Algunos o todos los símbolos desaparecen después de volver del visor y no vuelven en 10 segundos.
- Evidencia: Dos capturas (antes y después) y, si es posible, la versión de la app y el modelo del dispositivo o del emulador.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [ ] MV-002 · Mediciones: persisten al cerrar y reabrir la app (Android)

- Plataforma: Android
- Pasos:
  1. Abrir el mapa y crear una medición de distancia con al menos tres puntos.
  2. Crear una medición de superficie con al menos tres puntos.
  3. Cerrar la app desde la pantalla de recientes.
  4. Reabrir la app y abrir el mapa.
  5. Verificar que las dos mediciones siguen visibles con sus valores.
- Aprobado si: Ambas mediciones aparecen tras reabrir, con el mismo valor que antes del cierre.
- Fallido si: Una o ambas mediciones desaparecen, o cambia su valor.
- Evidencia: Captura antes del cierre y captura después de reabrir.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [x] MV-003 · Mediciones: persisten al cerrar y reabrir la app (Windows)

- Plataforma: Windows
- Pasos:
  1. Abrir SuelosAR en Windows y abrir el mapa.
  2. Crear una medición de distancia y una de superficie, cada una con al menos tres puntos.
  3. Cerrar la ventana de la app.
  4. Volver a abrir la app y abrir el mapa.
  5. Verificar que las dos mediciones siguen visibles con sus valores.
- Aprobado si: Ambas mediciones aparecen tras reabrir, con el mismo valor.
- Fallido si: Una o ambas desaparecen, o cambia su valor.
- Evidencia: Captura antes del cierre y captura después de reabrir.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [ ] MV-004 · GPS: el permiso de ubicación y la posición se muestran en el mapa (Android)

- Plataforma: Android
- Pasos:
  1. Instalar la app en un dispositivo Android con GPS, o usar la ubicación simulada del emulador.
  2. Con el permiso de ubicación sin conceder, tocar el control de «Mi ubicación» del mapa.
  3. Verificar que aparece el diálogo de permiso del sistema y que la app explica qué falta.
  4. Conceder el permiso y volver a tocar «Mi ubicación».
  5. Verificar que el mapa centra la posición y muestra el marcador de ubicación.
- Aprobado si: El diálogo aparece al pedirlo, y con el permiso concedido el mapa centra la posición.
- Fallido si: La app no pide el permiso, no explica la falta, o no centra la posición con el permiso concedido.
- Evidencia: Captura del diálogo de permiso y captura del mapa centrado.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [ ] MV-005 · Accesibilidad: lector de pantalla recorre los controles principales (Android)

- Plataforma: Android
- Pasos:
  1. Activar TalkBack en el dispositivo o emulador.
  2. Abrir SuelosAR y recorrer con gestos de deslizamiento la pantalla de inicio, la pantalla de mapa y la de cartas.
  3. Verificar que cada control importante se anuncia con un nombre comprensible.
  4. Verificar que los botones de acción (por ejemplo, de medición y de ubicación) se anuncian con su función.
- Aprobado si: Los controles principales se anuncian con nombre y función, sin controles sin nombre.
- Fallido si: Hay controles sin nombre, con nombre que no describe la acción, o el orden de lectura impide usar la pantalla.
- Evidencia: Lista de controles sin nombre o mal anunciados (si los hay), con la pantalla donde aparecen.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [x] MV-006 · Accesibilidad: navegación con Narrator y teclado (Windows)

- Plataforma: Windows
- Pasos:
  1. Activar Narrator en Windows.
  2. Abrir SuelosAR y navegar con la tecla Tab por la pantalla principal y el mapa.
  3. Verificar que el foco se ve y que cada control se anuncia con su nombre.
- Aprobado si: El foco es visible en todos los controles recorridos y se anuncian con nombre.
- Fallido si: Hay controles sin foco visible o sin nombre, o no se puede llegar a un control con el teclado.
- Evidencia: Lista de controles con problema, si los hay.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [ ] MV-007 · Descarga por provincia desde Google Play (Android)

- Plataforma: Android
- Pasos:
  1. Instalar la versión de prueba desde el canal de Google Play, con una cuenta de prueba autorizada.
  2. Abrir la sección de descarga por provincia.
  3. Descargar una provincia y esperar a que termine.
  4. Abrir el mapa y verificar que la capa de esa provincia está disponible.
- Aprobado si: La descarga termina y la capa aparece en el mapa.
- Fallido si: La descarga falla, queda en espera sin progreso, o la capa no aparece tras terminar.
- Evidencia: Captura del progreso y del mapa con la capa visible; mensaje de error si aparece.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [ ] MV-008 · Funcionamiento sin conexión: cartas y mapa descargados (Android)

- Plataforma: Android
- Pasos:
  1. Con la app abierta y una carta ya descargada, activar el modo avión.
  2. Abrir una carta descargada desde la biblioteca.
  3. Abrir el mapa y verificar que las capas descargadas se ven.
  4. Crear una medición y cerrar la app.
  5. Reabrir la app sin red y verificar que la medición sigue.
- Aprobado si: Las cartas y capas descargadas abren sin red y la medición se conserva.
- Fallido si: Una carta descargada no abre sin red, la capa no se muestra, o la medición se pierde.
- Evidencia: Captura con el modo avión activado y la carta o capa abierta.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [x] MV-009 · Instalador de Windows: instalar y desinstalar en un equipo de prueba

- Plataforma: Windows
- Pasos:
  1. Usar una máquina virtual o un equipo de prueba sin SuelosAR instalado.
  2. Ejecutar el instalador de la versión candidata.
  3. Aceptar el aviso UAC y completar la instalación.
  4. Abrir SuelosAR y verificar que inicia y muestra el mapa.
  5. Desinstalar desde Configuración de Windows y verificar que se eliminan los accesos directos.
- Aprobado si: Instala, inicia, y desinstala sin errores ni accesos directos residuales.
- Fallido si: Falla la instalación, el inicio, o la desinstalación deja archivos o accesos directos.
- Evidencia: Captura de la pantalla final del instalador y del primer inicio; descripción de accesos directos que queden tras desinstalar.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [x] MV-010 · Actualizador de Windows: actualizar desde una versión anterior

- Plataforma: Windows
- Pasos:
  1. En una máquina virtual o equipo de prueba, instalar una versión anterior de SuelosAR.
  2. Abrir la app y aceptar el aviso de actualización disponible.
  3. Observar el progreso de la descarga y la instalación.
  4. Aceptar el aviso UAC si aparece.
  5. Verificar que la app abre con la nueva versión.
- Aprobado si: Se actualiza y abre con la versión nueva, con progreso visible.
- Fallido si: Falla la actualización, no muestra progreso, o la app no abre tras actualizar.
- Evidencia: Captura del aviso, del progreso y de la versión mostrada al final (Acerca de).
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [x] MV-011 · Rollback: la instalación previa se recupera si la actualización falla

- Plataforma: Windows
- Pasos:
  1. En una máquina virtual con una versión anterior instalada, preparar un fallo controlado de la actualización (según la guía de QA del proyecto).
  2. Ejecutar la actualización.
  3. Verificar que la versión anterior vuelve a abrir.
- Aprobado si: La versión anterior abre sin errores tras el fallo.
- Fallido si: La app no abre tras el fallo, o queda en un estado intermedio.
- Evidencia: Captura de la versión mostrada tras el fallo y descripción de cualquier mensaje.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [ ] MV-012 · Atlas: el lector local conecta una carpeta real de SuelosAR

- Plataforma: Navegador
- Pasos:
  1. Abrir Atlas en Chrome o Edge de escritorio (por ejemplo, con node scripts/serve.mjs).
  2. Tocar el indicador «Local» y luego «Conectar proyecto local».
  3. Elegir la carpeta raíz de SuelosAR en el selector.
  4. Esperar el estado «Actualizado» y revisar el informe.
  5. Tocar «Desconectar» y verificar que el informe desaparece sin borrar la carpeta.
- Aprobado si: Conecta, muestra el informe, y «Desconectar» quita la referencia sin tocar la carpeta.
- Fallido si: No conecta, el informe no aparece, o la carpeta se modifica.
- Evidencia: Captura del estado «Actualizado» y confirmación de que la carpeta sigue igual.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):


## [ ] MV-013 · Rendimiento: el mapa responde con los datos de una provincia cargada (Android)

- Plataforma: Android
- Pasos:
  1. Abrir el mapa con una provincia cargada en un dispositivo Android de gama media.
  2. Hacer zoom y desplazamiento durante un minuto.
  3. Anotar si hay pausas visibles o cierres inesperados.
- Aprobado si: Sin cierres y sin pausas que impidan usar el mapa durante el minuto de prueba.
- Fallido si: Cierres, o pausas que impiden usar el mapa.
- Evidencia: Descripción del dispositivo, la versión y lo observado; captura si aparece un error.
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):

