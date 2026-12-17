#!/usr/bin/env node
// Valida data/atlas_pruebas_dispositivo.json y genera docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md
// (instrucciones para el celular y resultados registrados). Sin dependencias.
// Uso: node scripts/build-device-runs.mjs [--check]
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { validateDeviceRuns, latestResults, runCounts } from "../assets/device-runs-model.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const data = JSON.parse(readFileSync(join(root, "data/atlas_pruebas_dispositivo.json"), "utf8"));
const manual = JSON.parse(readFileSync(join(root, "data/atlas_validaciones_manuales.json"), "utf8"));

const errors = validateDeviceRuns(data, manual);
if (errors.length) {
  for (const e of errors) console.log(`[error] ${e}`);
  console.log(`[dispositivo] Errores: ${errors.length}.`);
  process.exit(1);
}

const FENCE = "```";
const latest = latestResults(data);
const counts = runCounts(data);

const resultRows = data.checks
  .map((c) => {
    const r = latest.get(c.id);
    return `| ${c.id} | ${c.title} | ${c.mvRef} | ${r ? r.result : "Sin registrar"} | ${r ? r.versionName : "—"} | ${r ? r.executedAt : "—"} |`;
  })
  .join("\n");

const instructions = data.checks
  .map((c) => {
    const steps = c.phoneSteps.map((s, i) => `${i + 1}. ${s}`).join("\n");
    return [
      `### ${c.id} · ${c.title}`,
      "",
      `- **Equivale a la verificación de Atlas:** ${c.mvRef}`,
      `- **Pasos en el celular:**`,
      steps.split("\n").map((l) => `  ${l}`).join("\n"),
      `- **PASS si:** ${c.passCriteria}`,
      `- **FAIL si:** ${c.failCriteria}`,
      `- **Evidencia que pido:** ${c.evidenceRequested}`,
      "",
    ].join("\n");
  })
  .join("\n");

const doc = `# Pruebas Android en dispositivo físico: SuelosAR estable

Generado por \`scripts/build-device-runs.mjs\` desde \`data/atlas_pruebas_dispositivo.json\`. No editar a mano: cambiar el JSON y volver a generar.

Estado al ${data.updated}: ${counts.total} resultado(s) registrado(s) (${counts.PASS} PASS, ${counts.FAIL} FAIL) de ${data.checks.length} verificaciones.

## Qué es esto y qué no es

- Son pruebas que **vos hacés en tu celular** con la **versión estable** de SuelosAR. Atlas no las ejecuta.
- Se registran **aparte** de las tareas MV de \`docs/ATLAS_VALIDACIONES_MANUALES.md\`. Un resultado acá **no cambia** el estado de ninguna tarea MV: si querés que una tarea se marque aprobada por esta prueba, lo confirmás de forma expresa.
- **No se mezclan con la beta ni con el emulador.** Solo se aceptan resultados del paquete \`${data.target.packageId}\`. Los del paquete \`ar.com.suelosar.beta\` y los que tengan nombre de versión de beta o QA se rechazan al validar.
- Un resultado solo se considera PASS o FAIL si vos lo comprobaste en el celular. Si una verificación no se hizo, queda sin registrar.

## Antes de empezar (una vez por sesión de pruebas)

1. Instalá SuelosAR **estable** en el celular (no la beta). Anotá desde qué canal la instalaste.
2. Confirmá que el nombre de la app dice «SuelosAR» (sin «Beta»).
3. Anotá la **versión exacta**: Ajustes → Aplicaciones → SuelosAR → Información de la app → Versión. Si además aparece un **código de versión** (número de compilación), anotalo; si no aparece, decilo: se registra como «no disponible».
4. Anotá el **modelo del celular** (Ajustes → Información del teléfono) y la **versión de Android**.
5. Tomá las capturas con nombres claros (por ejemplo, \`PF-001_antes.png\`, \`PF-001_despues.png\`).

## Cómo registrar un resultado

Cuando termines una verificación, mandame en el chat el bloque de abajo completado, una vez por verificación. Yo lo cargo en el registro y valido los datos antes de guardarlo.

${FENCE}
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
${FENCE}

## Verificaciones

${instructions}
## Resultados registrados

| ID | Verificación | MV equivalente | Último resultado | Versión | Fecha |
|---|---|---|---|---|---|
${resultRows}

Solo se listan resultados de la versión estable. Sin resultados, todas quedan como «Sin registrar».
`;

if (checkOnly) {
  console.log(`[dispositivo] ${data.checks.length} verificaciones, ${counts.total} resultados (${counts.PASS} PASS, ${counts.FAIL} FAIL). Errores: 0.`);
} else {
  writeFileSync(join(root, "docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md"), doc);
  console.log(`[dispositivo] Generado: docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md. ${data.checks.length} verificaciones, ${counts.total} resultados.`);
}
