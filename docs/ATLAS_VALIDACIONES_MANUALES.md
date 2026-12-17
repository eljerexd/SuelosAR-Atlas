# Validaciones manuales asistidas: SuelosAR Atlas

Generado por `scripts/build-manual-checklist.mjs` desde `data/atlas_validaciones_manuales.json`. No editar a mano: cambiar el JSON y volver a generar.

Estado al 2026-12-17: **8 de 13 comprobaciones pendientes**. Ninguna está aprobada.

## Qué es esto

Son comprobaciones que Atlas no puede hacer por sí mismo: requieren un dispositivo físico, una instalación real de Windows, un gesto del usuario, un permiso del navegador o un servicio externo. No se marcan como validadas ni se dejan como pendientes sin explicación: cada una tiene motivo, pasos, criterios y evidencia pedida.

Las verificaciones manuales se distinguen de las automatizadas en Atlas con la etiqueta «Manual». Una prueba automatizada que se ejecuta y pasa cuenta como validación automatizada; una comprobación manual solo cuenta cuando el usuario la confirma.

El checklist para marcar resultados está en `docs/ATLAS_CHECKLIST_MANUAL.md`.

## Resumen

| ID | Comprobación | Plataforma | Estado |
|---|---|---|---|
| MV-001 | PDF → mapa: los símbolos vuelven a verse al regresar del visor | Android | Pendiente |
| MV-002 | Mediciones: persisten al cerrar y reabrir la app (Android) | Android | Pendiente |
| MV-003 | Mediciones: persisten al cerrar y reabrir la app (Windows) | Windows | Aprobada |
| MV-004 | GPS: el permiso de ubicación y la posición se muestran en el mapa (Android) | Android | Pendiente |
| MV-005 | Accesibilidad: lector de pantalla recorre los controles principales (Android) | Android | Pendiente |
| MV-006 | Accesibilidad: navegación con Narrator y teclado (Windows) | Windows | Aprobada |
| MV-007 | Descarga por provincia desde Google Play (Android) | Android | Pendiente |
| MV-008 | Funcionamiento sin conexión: cartas y mapa descargados (Android) | Android | Pendiente |
| MV-009 | Instalador de Windows: instalar y desinstalar en un equipo de prueba | Windows | Aprobada |
| MV-010 | Actualizador de Windows: actualizar desde una versión anterior | Windows | Aprobada |
| MV-011 | Rollback: la instalación previa se recupera si la actualización falla | Windows | Aprobada |
| MV-012 | Atlas: el lector local conecta una carpeta real de SuelosAR | Navegador | Pendiente |
| MV-013 | Rendimiento: el mapa responde con los datos de una provincia cargada (Android) | Android | Pendiente |

## Cómo se registran los resultados

1. Hacé la comprobación siguiendo los pasos de la tarea.
2. En `docs/ATLAS_CHECKLIST_MANUAL.md`, marcá la casilla de la tarea: `[x]` aprobada, `[!]` fallida, `[ ]` pendiente o no realizada. Escribí observaciones y, si aplica, el nombre o ruta de la captura.
3. Devolvé el checklist completado en el chat.
4. Al recibirlo, se hace lo siguiente:
   - Cada respuesta se asocia con su ID.
   - Las aprobadas se registran con fecha y origen «validación manual del usuario».
   - Las fallidas no se marcan como validadas: se abre un problema para investigar.
   - Las respuestas ambiguas se devuelven con una pregunta de aclaración.
   - Se regenera este documento y se actualizan los indicadores de Atlas.

Si el checklist no tiene una marca clara en una tarea, esa tarea sigue pendiente.

Las pruebas Android hechas en un celular físico con la versión estable se registran aparte, en `docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md`. Esos resultados no cambian el estado de estas tareas, y no se mezclan con las pruebas de la beta ni del emulador.

## Supabase

Supabase funciona según la confirmación expresa del responsable del proyecto (2026-12-17) y figura como validado por esa confirmación. No genera ninguna tarea manual.

## Detalle de cada comprobación

### MV-001 · PDF → mapa: los símbolos vuelven a verse al regresar del visor

- **Funcionalidad relacionada:** Visor PDF (`cartas-visor`)
- **Plataforma:** Android
- **Motivo por el que no se automatiza:** Reproducir el defecto requiere un dispositivo o emulador Android con la app, abrir una carta desde el mapa y volver con el gesto del sistema. Las pruebas automatizadas de Windows no reproducen el caso en el mismo estado y no hay captura visual en escritorio.
- **Pasos exactos:**
  1. Instalar la versión beta de SuelosAR en el dispositivo o emulador Android.
  2. Abrir el mapa y anotar cuántos símbolos de localidades se ven (captura de pantalla).
  3. Abrir una carta PDF desde el mapa (el enlace a la carta de una unidad o localidad).
  4. Volver al mapa con el botón atrás del sistema.
  5. Esperar 10 segundos y capturar la pantalla de nuevo.
  6. Comparar con la captura inicial.
- **Resultado esperado:** Después de volver del visor, se ven los mismos símbolos de localidades y departamentos que antes de abrir la carta.
- **Se considera aprobado si:** Los símbolos vuelven a aparecer en la misma cantidad y ubicación que antes de abrir la carta.
- **Se considera fallido si:** Algunos o todos los símbolos desaparecen después de volver del visor y no vuelven en 10 segundos.
- **Evidencia solicitada:** Dos capturas (antes y después) y, si es posible, la versión de la app y el modelo del dispositivo o del emulador.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** —

### MV-002 · Mediciones: persisten al cerrar y reabrir la app (Android)

- **Funcionalidad relacionada:** Mediciones de distancia y superficie (`gis-mediciones`)
- **Plataforma:** Android
- **Motivo por el que no se automatiza:** La persistencia real depende del ciclo de vida del sistema Android (cerrar desde recientes). Las pruebas de integración lo cubren en el emulador, pero la interacción táctil y el cierre desde recientes son manuales.
- **Pasos exactos:**
  1. Abrir el mapa y crear una medición de distancia con al menos tres puntos.
  2. Crear una medición de superficie con al menos tres puntos.
  3. Cerrar la app desde la pantalla de recientes.
  4. Reabrir la app y abrir el mapa.
  5. Verificar que las dos mediciones siguen visibles con sus valores.
- **Resultado esperado:** Las dos mediciones siguen en el mapa con los mismos valores.
- **Se considera aprobado si:** Ambas mediciones aparecen tras reabrir, con el mismo valor que antes del cierre.
- **Se considera fallido si:** Una o ambas mediciones desaparecen, o cambia su valor.
- **Evidencia solicitada:** Captura antes del cierre y captura después de reabrir.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** —

### MV-003 · Mediciones: persisten al cerrar y reabrir la app (Windows)

- **Funcionalidad relacionada:** Mediciones de distancia y superficie (`gis-mediciones`)
- **Plataforma:** Windows
- **Motivo por el que no se automatiza:** La interacción con mouse y el cierre de la ventana de escritorio no se automatizan en este entorno (takeScreenshot no está soportado en Windows para estas pruebas).
- **Pasos exactos:**
  1. Abrir SuelosAR en Windows y abrir el mapa.
  2. Crear una medición de distancia y una de superficie, cada una con al menos tres puntos.
  3. Cerrar la ventana de la app.
  4. Volver a abrir la app y abrir el mapa.
  5. Verificar que las dos mediciones siguen visibles con sus valores.
- **Resultado esperado:** Las dos mediciones siguen en el mapa con los mismos valores.
- **Se considera aprobado si:** Ambas mediciones aparecen tras reabrir, con el mismo valor.
- **Se considera fallido si:** Una o ambas desaparecen, o cambia su valor.
- **Evidencia solicitada:** Captura antes del cierre y captura después de reabrir.
- **Estado:** Aprobada
- **Fecha y origen de la comprobación:** 2026-12-17 (validación manual del usuario)
- **Observaciones:** Confirmado por el responsable del proyecto en la sesión del 2026-12-17: "Windows todas pasan". Sin capturas ni notas adjuntas.

### MV-004 · GPS: el permiso de ubicación y la posición se muestran en el mapa (Android)

- **Funcionalidad relacionada:** GPS y ubicación (`gis-gps`)
- **Plataforma:** Android
- **Motivo por el que no se automatiza:** El diálogo de permiso del sistema y la posición real del GPS son del dispositivo; no se simulan en las pruebas automatizadas.
- **Pasos exactos:**
  1. Instalar la app en un dispositivo Android con GPS, o usar la ubicación simulada del emulador.
  2. Con el permiso de ubicación sin conceder, tocar el control de «Mi ubicación» del mapa.
  3. Verificar que aparece el diálogo de permiso del sistema y que la app explica qué falta.
  4. Conceder el permiso y volver a tocar «Mi ubicación».
  5. Verificar que el mapa centra la posición y muestra el marcador de ubicación.
- **Resultado esperado:** Sin permiso, la app lo pide y lo explica. Con permiso, centra el mapa en la posición actual.
- **Se considera aprobado si:** El diálogo aparece al pedirlo, y con el permiso concedido el mapa centra la posición.
- **Se considera fallido si:** La app no pide el permiso, no explica la falta, o no centra la posición con el permiso concedido.
- **Evidencia solicitada:** Captura del diálogo de permiso y captura del mapa centrado.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** Diagnóstico en emulador (beta, 2026-12-17), sin cerrar. El permiso de ubicación se concede (ACCESS_FINE_LOCATION granted=true) y la app pide ubicación de alta precisión. Los fixes enviados con «adb emu geo fix» y «adb emu geo nmea» responden OK, pero el proveedor GPS del sistema no registra ninguna ubicación nueva: el contador de GNSS queda en 0 y la última ubicación es anterior a los envíos. Además, a las 13:27:06 el sistema registró un ANR de la beta («Input dispatching timed out… Waited 15003ms for MotionEvent»): el hilo principal no respondió a toques durante 15 s, y la app pidió «Wait» o «Close app». Tras «Wait» la app volvió a responder y el mapa quedó visible. Causa del ANR no aislada (puede ser la app o la carga del emulador). Por lo tanto, el centrado no pudo evaluarse en el emulador. Pendiente: comprobarlo en un celular físico con la versión estable (PF-003 en docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md).

### MV-005 · Accesibilidad: lector de pantalla recorre los controles principales (Android)

- **Funcionalidad relacionada:** Accesibilidad (`app-accesibilidad`)
- **Plataforma:** Android
- **Motivo por el que no se automatiza:** Recorrer la app con TalkBack requiere activar el lector de pantalla del sistema y escuchar el orden de lectura; no se automatiza.
- **Pasos exactos:**
  1. Activar TalkBack en el dispositivo o emulador.
  2. Abrir SuelosAR y recorrer con gestos de deslizamiento la pantalla de inicio, la pantalla de mapa y la de cartas.
  3. Verificar que cada control importante se anuncia con un nombre comprensible.
  4. Verificar que los botones de acción (por ejemplo, de medición y de ubicación) se anuncian con su función.
- **Resultado esperado:** Cada control se anuncia con un nombre y una función comprensibles, en un orden lógico.
- **Se considera aprobado si:** Los controles principales se anuncian con nombre y función, sin controles sin nombre.
- **Se considera fallido si:** Hay controles sin nombre, con nombre que no describe la acción, o el orden de lectura impide usar la pantalla.
- **Evidencia solicitada:** Lista de controles sin nombre o mal anunciados (si los hay), con la pantalla donde aparecen.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** —

### MV-006 · Accesibilidad: navegación con Narrator y teclado (Windows)

- **Funcionalidad relacionada:** Accesibilidad (`app-accesibilidad`)
- **Plataforma:** Windows
- **Motivo por el que no se automatiza:** Narrator y la navegación completa por teclado dependen del lector de pantalla del sistema operativo.
- **Pasos exactos:**
  1. Activar Narrator en Windows.
  2. Abrir SuelosAR y navegar con la tecla Tab por la pantalla principal y el mapa.
  3. Verificar que el foco se ve y que cada control se anuncia con su nombre.
- **Resultado esperado:** El foco es visible y cada control se anuncia con nombre.
- **Se considera aprobado si:** El foco es visible en todos los controles recorridos y se anuncian con nombre.
- **Se considera fallido si:** Hay controles sin foco visible o sin nombre, o no se puede llegar a un control con el teclado.
- **Evidencia solicitada:** Lista de controles con problema, si los hay.
- **Estado:** Aprobada
- **Fecha y origen de la comprobación:** 2026-12-17 (validación manual del usuario)
- **Observaciones:** Confirmado por el responsable del proyecto en la sesión del 2026-12-17: "Windows todas pasan". Sin capturas ni notas adjuntas.

### MV-007 · Descarga por provincia desde Google Play (Android)

- **Funcionalidad relacionada:** Descarga por provincia (`app-descarga`)
- **Plataforma:** Android
- **Motivo por el que no se automatiza:** La descarga on-demand depende de Google Play, de la red y de la cuenta del dispositivo. No puede probarse desde un entorno de desarrollo sin el canal de distribución.
- **Pasos exactos:**
  1. Instalar la versión de prueba desde el canal de Google Play, con una cuenta de prueba autorizada.
  2. Abrir la sección de descarga por provincia.
  3. Descargar una provincia y esperar a que termine.
  4. Abrir el mapa y verificar que la capa de esa provincia está disponible.
- **Resultado esperado:** La provincia se descarga y su capa se muestra en el mapa.
- **Se considera aprobado si:** La descarga termina y la capa aparece en el mapa.
- **Se considera fallido si:** La descarga falla, queda en espera sin progreso, o la capa no aparece tras terminar.
- **Evidencia solicitada:** Captura del progreso y del mapa con la capa visible; mensaje de error si aparece.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** —

### MV-008 · Funcionamiento sin conexión: cartas y mapa descargados (Android)

- **Funcionalidad relacionada:** Almacenamiento (`app-almacenamiento`)
- **Plataforma:** Android
- **Motivo por el que no se automatiza:** Cortar la red del dispositivo es una acción física o de sistema; no se simula en las pruebas automatizadas.
- **Pasos exactos:**
  1. Con la app abierta y una carta ya descargada, activar el modo avión.
  2. Abrir una carta descargada desde la biblioteca.
  3. Abrir el mapa y verificar que las capas descargadas se ven.
  4. Crear una medición y cerrar la app.
  5. Reabrir la app sin red y verificar que la medición sigue.
- **Resultado esperado:** Las cartas y capas descargadas se usan sin red, y las mediciones se conservan.
- **Se considera aprobado si:** Las cartas y capas descargadas abren sin red y la medición se conserva.
- **Se considera fallido si:** Una carta descargada no abre sin red, la capa no se muestra, o la medición se pierde.
- **Evidencia solicitada:** Captura con el modo avión activado y la carta o capa abierta.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** —

### MV-009 · Instalador de Windows: instalar y desinstalar en un equipo de prueba

- **Funcionalidad relacionada:** Instalador Inno Setup (`dist-inno`)
- **Plataforma:** Windows
- **Motivo por el que no se automatiza:** El instalador modifica el sistema (archivos, accesos directos, registro) y pide permisos de administrador (UAC). Debe ejecutarse en una máquina virtual o equipo de prueba, no en el equipo de trabajo.
- **Pasos exactos:**
  1. Usar una máquina virtual o un equipo de prueba sin SuelosAR instalado.
  2. Ejecutar el instalador de la versión candidata.
  3. Aceptar el aviso UAC y completar la instalación.
  4. Abrir SuelosAR y verificar que inicia y muestra el mapa.
  5. Desinstalar desde Configuración de Windows y verificar que se eliminan los accesos directos.
- **Resultado esperado:** La instalación, el primer inicio y la desinstalación completan sin errores.
- **Se considera aprobado si:** Instala, inicia, y desinstala sin errores ni accesos directos residuales.
- **Se considera fallido si:** Falla la instalación, el inicio, o la desinstalación deja archivos o accesos directos.
- **Evidencia solicitada:** Captura de la pantalla final del instalador y del primer inicio; descripción de accesos directos que queden tras desinstalar.
- **Estado:** Aprobada
- **Fecha y origen de la comprobación:** 2026-12-17 (validación manual del usuario)
- **Observaciones:** Confirmado por el responsable del proyecto en la sesión del 2026-12-17: "Windows todas pasan". Sin capturas ni notas adjuntas.

### MV-010 · Actualizador de Windows: actualizar desde una versión anterior

- **Funcionalidad relacionada:** Actualizador de Windows (`dist-updater`)
- **Plataforma:** Windows
- **Motivo por el que no se automatiza:** Requiere una instalación previa real, el aviso UAC y observar el progreso y el reinicio. Las pruebas automatizadas cubren la lógica, no la interfaz ni el permiso del sistema.
- **Pasos exactos:**
  1. En una máquina virtual o equipo de prueba, instalar una versión anterior de SuelosAR.
  2. Abrir la app y aceptar el aviso de actualización disponible.
  3. Observar el progreso de la descarga y la instalación.
  4. Aceptar el aviso UAC si aparece.
  5. Verificar que la app abre con la nueva versión.
- **Resultado esperado:** La actualización completa, la app abre con la versión nueva, y el progreso es visible.
- **Se considera aprobado si:** Se actualiza y abre con la versión nueva, con progreso visible.
- **Se considera fallido si:** Falla la actualización, no muestra progreso, o la app no abre tras actualizar.
- **Evidencia solicitada:** Captura del aviso, del progreso y de la versión mostrada al final (Acerca de).
- **Estado:** Aprobada
- **Fecha y origen de la comprobación:** 2026-12-17 (validación manual del usuario)
- **Observaciones:** Confirmado por el responsable del proyecto en la sesión del 2026-12-17: "Windows todas pasan". Sin capturas ni notas adjuntas.

### MV-011 · Rollback: la instalación previa se recupera si la actualización falla

- **Funcionalidad relacionada:** Validación y rollback (`dist-rollback`)
- **Plataforma:** Windows
- **Motivo por el que no se automatiza:** Forzar un fallo de actualización altera la instalación; solo debe hacerse en una máquina virtual de prueba.
- **Pasos exactos:**
  1. En una máquina virtual con una versión anterior instalada, preparar un fallo controlado de la actualización (según la guía de QA del proyecto).
  2. Ejecutar la actualización.
  3. Verificar que la versión anterior vuelve a abrir.
- **Resultado esperado:** Tras el fallo, la app vuelve a la versión anterior y abre.
- **Se considera aprobado si:** La versión anterior abre sin errores tras el fallo.
- **Se considera fallido si:** La app no abre tras el fallo, o queda en un estado intermedio.
- **Evidencia solicitada:** Captura de la versión mostrada tras el fallo y descripción de cualquier mensaje.
- **Estado:** Aprobada
- **Fecha y origen de la comprobación:** 2026-12-17 (validación manual del usuario)
- **Observaciones:** Confirmado por el responsable del proyecto en la sesión del 2026-12-17: "Windows todas pasan". Sin capturas ni notas adjuntas.

### MV-012 · Atlas: el lector local conecta una carpeta real de SuelosAR

- **Funcionalidad relacionada:** Herramienta de Atlas (no es una funcionalidad de SuelosAR)
- **Plataforma:** Navegador
- **Motivo por el que no se automatiza:** El selector de carpetas del navegador solo se abre con un clic del usuario. Solo está disponible en Chrome o Edge de escritorio.
- **Pasos exactos:**
  1. Abrir Atlas en Chrome o Edge de escritorio (por ejemplo, con node scripts/serve.mjs).
  2. Tocar el indicador «Local» y luego «Conectar proyecto local».
  3. Elegir la carpeta raíz de SuelosAR en el selector.
  4. Esperar el estado «Actualizado» y revisar el informe.
  5. Tocar «Desconectar» y verificar que el informe desaparece sin borrar la carpeta.
- **Resultado esperado:** La carpeta se conecta en modo solo lectura, el informe aparece, y «Desconectar» quita la referencia.
- **Se considera aprobado si:** Conecta, muestra el informe, y «Desconectar» quita la referencia sin tocar la carpeta.
- **Se considera fallido si:** No conecta, el informe no aparece, o la carpeta se modifica.
- **Evidencia solicitada:** Captura del estado «Actualizado» y confirmación de que la carpeta sigue igual.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** —

### MV-013 · Rendimiento: el mapa responde con los datos de una provincia cargada (Android)

- **Funcionalidad relacionada:** Caché y rendimiento (`gis-cache`)
- **Plataforma:** Android
- **Motivo por el que no se automatiza:** La fluidez percibida y el consumo de memoria en un dispositivo real no se miden en las pruebas automatizadas.
- **Pasos exactos:**
  1. Abrir el mapa con una provincia cargada en un dispositivo Android de gama media.
  2. Hacer zoom y desplazamiento durante un minuto.
  3. Anotar si hay pausas visibles o cierres inesperados.
- **Resultado esperado:** El mapa responde sin pausas largas y sin cierres.
- **Se considera aprobado si:** Sin cierres y sin pausas que impidan usar el mapa durante el minuto de prueba.
- **Se considera fallido si:** Cierres, o pausas que impiden usar el mapa.
- **Evidencia solicitada:** Descripción del dispositivo, la versión y lo observado; captura si aparece un error.
- **Estado:** Pendiente
- **Fecha y origen de la comprobación:** —
- **Observaciones:** —
