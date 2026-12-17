# Pruebas Android en dispositivo físico: SuelosAR estable

Generado por `scripts/build-device-runs.mjs` desde `data/atlas_pruebas_dispositivo.json`. No editar a mano: cambiar el JSON y volver a generar.

Estado al 2026-12-17: 7 resultado(s) registrado(s) (6 PASS, 1 FAIL) de 7 verificaciones.

## Qué es esto y qué no es

- Son pruebas que **vos hacés en tu celular** con la **versión estable** de SuelosAR. Atlas no las ejecuta.
- Se registran **aparte** de las tareas MV de `docs/ATLAS_VALIDACIONES_MANUALES.md`. Un resultado acá **no cambia** el estado de ninguna tarea MV: si querés que una tarea se marque aprobada por esta prueba, lo confirmás de forma expresa.
- **No se mezclan con la beta ni con el emulador.** Solo se aceptan resultados del paquete `ar.com.suelosar`. Los del paquete `ar.com.suelosar.beta` y los que tengan nombre de versión de beta o QA se rechazan al validar.
- Un resultado solo se considera PASS o FAIL si vos lo comprobaste en el celular. Si una verificación no se hizo, queda sin registrar.

## Antes de empezar (una vez por sesión de pruebas)

1. Instalá SuelosAR **estable** en el celular (no la beta). Anotá desde qué canal la instalaste.
2. Confirmá que el nombre de la app dice «SuelosAR» (sin «Beta»).
3. Anotá la **versión exacta**: Ajustes → Aplicaciones → SuelosAR → Información de la app → Versión. Si además aparece un **código de versión** (número de compilación), anotalo; si no aparece, decilo: se registra como «no disponible».
4. Anotá el **modelo del celular** (Ajustes → Información del teléfono) y la **versión de Android**.
5. Tomá las capturas con nombres claros (por ejemplo, `PF-001_antes.png`, `PF-001_despues.png`).

## Cómo registrar un resultado

Cuando termines una verificación, mandame en el chat el bloque de abajo completado, una vez por verificación. Yo lo cargo en el registro y valido los datos antes de guardarlo.

```
ID de verificación: PF-00X
Resultado: PASS  (o FAIL)
Paquete: ar.com.suelosar
Versión exacta: (por ejemplo 1.8.1, como aparece en Información de la app)
Código de versión: (número, o «no disponible»)
Modelo del celular:
Versión de Android:
Fecha de ejecución: AAAA-MM-DD
Evidencia: (nombres de las capturas o descripción)
Observaciones: (obligatorias si es FAIL)
```

## Verificaciones

### PF-001 · PDF → mapa: los símbolos vuelven a verse al regresar del visor

- **Equivale a la verificación de Atlas:** MV-001
- **Pasos en el celular:**
  1. Abrí SuelosAR (versión estable) en el celular.
  2. Entrá a «Mapa de Suelos» y sacá una captura con los símbolos de localidades visibles.
  3. Abrí una carta PDF desde el mapa.
  4. Volvé al mapa con el botón atrás o el gesto de volver del sistema.
  5. Esperá 10 segundos y sacá otra captura.
- **PASS si:** Los símbolos de localidades y departamentos son los mismos en cantidad y ubicación que antes de abrir la carta.
- **FAIL si:** Algunos o todos los símbolos desaparecen y no vuelven en 10 segundos.
- **Evidencia que pido:** Las dos capturas (antes y después) y el modelo del celular.

### PF-002 · Mediciones: persisten al cerrar y reabrir la app

- **Equivale a la verificación de Atlas:** MV-002
- **Pasos en el celular:**
  1. Abrí el mapa y creá una medición de distancia con al menos tres puntos. Anotá el valor.
  2. Creá una medición de superficie con al menos tres puntos. Anotá el valor.
  3. Sacá una captura con las dos mediciones visibles.
  4. Cerrá SuelosAR desde la pantalla de aplicaciones recientes.
  5. Volvé a abrir SuelosAR y abrí el mapa.
  6. Comprobá que las dos mediciones siguen y tienen los mismos valores. Sacá una captura.
- **PASS si:** Las dos mediciones aparecen tras reabrir, con el mismo valor que antes del cierre.
- **FAIL si:** Una o ambas desaparecen, o cambia su valor.
- **Evidencia que pido:** Captura antes del cierre y captura después de reabrir, con los valores anotados.

### PF-003 · GPS: el permiso de ubicación y la posición se muestran en el mapa

- **Equivale a la verificación de Atlas:** MV-004
- **Pasos en el celular:**
  1. Verificá que el GPS del celular esté activado.
  2. Quitá el permiso de ubicación de SuelosAR: Ajustes → Aplicaciones → SuelosAR → Permisos → Ubicación → No permitir. Si ya está quitado, seguí.
  3. Abrí SuelosAR, entrá al mapa y tocá «Mi ubicación».
  4. Verificá que aparece el diálogo de permiso del sistema y que la app explica qué falta. Sacá una captura del diálogo.
  5. Concedé el permiso («Mientras se usa la app» o el equivalente de tu celular).
  6. Si estás en interior, salí al exterior y esperá hasta 30 segundos.
  7. Tocá «Mi ubicación» de nuevo y esperá a que el mapa se mueva. Sacá una captura del mapa centrado con el marcador de ubicación.
- **PASS si:** Sin permiso, el diálogo aparece y la app lo explica. Con permiso, el mapa centra la posición y muestra el marcador.
- **FAIL si:** La app no pide el permiso, no explica la falta, o con el permiso concedido no centra la posición.
- **Evidencia que pido:** Captura del diálogo de permiso y captura del mapa centrado, más el tiempo de espera hasta centrar.

### PF-004 · Accesibilidad: TalkBack recorre los controles principales

- **Equivale a la verificación de Atlas:** MV-005
- **Pasos en el celular:**
  1. Activá TalkBack: Ajustes → Accesibilidad → TalkBack.
  2. Abrí SuelosAR y recorré con gestos de deslizamiento la pantalla de inicio, el mapa y las cartas.
  3. Anotá cada control importante que no se anuncie con nombre, o cuyo nombre no describa su función (por ejemplo, medición y ubicación).
  4. Al terminar, desactivá TalkBack para volver a la configuración normal.
- **PASS si:** Los controles principales se anuncian con nombre y función, sin controles sin nombre.
- **FAIL si:** Hay controles sin nombre, con nombre que no describe la acción, o el orden de lectura impide usar la pantalla.
- **Evidencia que pido:** Lista de controles sin nombre o mal anunciados, con la pantalla donde aparecen (o «ninguno»).

### PF-005 · Descarga por provincia (instalación estable)

- **Equivale a la verificación de Atlas:** MV-007
- **Pasos en el celular:**
  1. Confirmá desde qué canal instalaste SuelosAR estable (por ejemplo, Google Play). Anotalo en las observaciones.
  2. Abrí la sección de descarga por provincia y elegí una provincia. Se recomienda Wi-Fi.
  3. Esperá a que la descarga termine y sacá una captura del progreso o del mensaje final.
  4. Abrí el mapa y verificá que la capa de esa provincia aparece. Sacá una captura.
- **PASS si:** La descarga termina y la capa de la provincia aparece en el mapa.
- **FAIL si:** La descarga falla, queda sin progreso, o la capa no aparece al terminar.
- **Evidencia que pido:** Captura del progreso, captura del mapa con la capa visible y el mensaje de error si aparece.

### PF-006 · Funcionamiento sin conexión: cartas y mapa descargados

- **Equivale a la verificación de Atlas:** MV-008
- **Pasos en el celular:**
  1. Con una carta y una capa de provincia ya descargadas, activá el modo avión.
  2. Abrí una carta descargada desde la biblioteca.
  3. Abrí el mapa y verificá que las capas descargadas se ven.
  4. Creá una medición de distancia con tres puntos y anotá el valor.
  5. Cerrá SuelosAR desde recientes, reabrila sin red y comprobá que la medición sigue con el mismo valor.
  6. Al terminar, desactivá el modo avión.
- **PASS si:** Las cartas y capas descargadas abren sin red, y la medición se conserva con el mismo valor.
- **FAIL si:** Una carta descargada no abre sin red, la capa no se muestra, o la medición se pierde.
- **Evidencia que pido:** Captura con el modo avión activado y la carta o capa abierta; captura de la medición tras reabrir.

### PF-007 · Rendimiento: el mapa responde con una provincia cargada

- **Equivale a la verificación de Atlas:** MV-013
- **Pasos en el celular:**
  1. Abrí el mapa con una provincia cargada.
  2. Durante un minuto, hacé zoom y desplazamiento de forma continua.
  3. Anotá si hubo pausas que impidieran usar el mapa o cierres inesperados.
  4. Anotá el modelo del celular y la versión de Android (Ajustes → Información del teléfono).
- **PASS si:** El mapa responde sin pausas que impidan usarlo y sin cierres durante el minuto.
- **FAIL si:** Hay cierres inesperados, o pausas que impiden usar el mapa.
- **Evidencia que pido:** Descripción del celular, de la versión de Android y de lo observado; captura si aparece un error.

## Resultados registrados

| ID | Verificación | MV equivalente | Último resultado | Versión | Fecha |
|---|---|---|---|---|---|
| PF-001 | PDF → mapa: los símbolos vuelven a verse al regresar del visor | MV-001 | PASS | 1.8.1 | 2026-12-17 |
| PF-002 | Mediciones: persisten al cerrar y reabrir la app | MV-002 | PASS | 1.8.1 | 2026-12-17 |
| PF-003 | GPS: el permiso de ubicación y la posición se muestran en el mapa | MV-004 | PASS | 1.8.1 | 2026-12-17 |
| PF-004 | Accesibilidad: TalkBack recorre los controles principales | MV-005 | PASS | 1.8.1 | 2026-12-17 |
| PF-005 | Descarga por provincia (instalación estable) | MV-007 | FAIL | 1.8.1 | 2026-12-17 |
| PF-006 | Funcionamiento sin conexión: cartas y mapa descargados | MV-008 | PASS | 1.8.1 | 2026-12-17 |
| PF-007 | Rendimiento: el mapa responde con una provincia cargada | MV-013 | PASS | 1.8.1 | 2026-12-17 |

Solo se listan resultados de la versión estable. Sin resultados, todas quedan como «Sin registrar».
