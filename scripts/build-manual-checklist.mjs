#!/usr/bin/env node
// Genera docs/ATLAS_VALIDACIONES_MANUALES.md y docs/ATLAS_CHECKLIST_MANUAL.md desde
// data/atlas_validaciones_manuales.json, y valida ese archivo contra data/atlas_catalog.json.
// Sin dependencias. Sale con código 1 si hay errores. Uso: node scripts/build-manual-checklist.mjs [--check]
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const manual = JSON.parse(readFileSync(join(root, "data/atlas_validaciones_manuales.json"), "utf8"));
const catalog = JSON.parse(readFileSync(join(root, "data/atlas_catalog.json"), "utf8"));

const PLATFORM_LABEL = { android: "Android", windows: "Windows", ambas: "Android y Windows", navegador: "Navegador" };
const REQUIRED = ["id", "title", "platform", "reason", "steps", "expected", "approvalCriteria", "failureCriteria", "evidenceRequested", "status"];

export function validateManual(manualData, catalogData) {
  const errors = [];
  const ids = new Set();
  const nodes = new Map();
  (function walk(n) {
    nodes.set(n.id, n);
    (n.children || []).forEach(walk);
  })(catalogData.root);
  const statuses = Object.keys(manualData.statuses || {});
  for (const t of manualData.tasks || []) {
    const where = t.id || "(sin id)";
    for (const key of REQUIRED) {
      if (t[key] === undefined || t[key] === null || t[key] === "" || (Array.isArray(t[key]) && !t[key].length)) {
        errors.push(`${where}: falta el campo "${key}".`);
      }
    }
    if (ids.has(t.id)) errors.push(`${where}: id duplicado.`);
    ids.add(t.id);
    if (!/^MV-\d{3}$/.test(t.id || "")) errors.push(`${where}: el id debe tener la forma MV-001.`);
    if (!PLATFORM_LABEL[t.platform]) errors.push(`${where}: plataforma inválida "${t.platform}".`);
    if (t.nodeId !== null && t.nodeId !== undefined && !nodes.has(t.nodeId)) errors.push(`${where}: nodeId "${t.nodeId}" no existe en el catálogo.`);
    if (t.nodeId === null && t.scope !== "atlas") errors.push(`${where}: sin nodeId la tarea debe declarar scope "atlas".`);
    if (!statuses.includes(t.status)) errors.push(`${where}: estado inválido "${t.status}".`);
    if (t.status === "aprobada") {
      if (!t.checkedAt) errors.push(`${where}: aprobada requiere checkedAt (fecha de la comprobación).`);
      if (t.origin !== "validación manual del usuario") errors.push(`${where}: aprobada requiere origin "validación manual del usuario".`);
    }
    if (t.status === "fallida" && !(typeof t.result === "string" && t.result.trim())) errors.push(`${where}: fallida requiere describir el resultado (campo "result").`);
    if (t.nodeId && /supabase/i.test(t.nodeId)) errors.push(`${where}: Supabase está confirmado por el responsable; no genera tareas manuales.`);
  }
  return errors;
}

const errors = validateManual(manual, catalog);
if (errors.length) {
  for (const e of errors) console.log(`[error] ${e}`);
  console.log(`[manual] Errores: ${errors.length}.`);
  process.exit(1);
}

const STATUS = manual.statuses;
const tasks = manual.tasks;
const pendingCount = tasks.filter((t) => t.status === "pendiente").length;
// Marca del encabezado: refleja el estado registrado en el JSON. Sin resultado registrado, queda sin marcar (pendiente).
const check = (t) => (t.status === "aprobada" ? "[x]" : t.status === "fallida" ? "[!]" : "[ ]");
const dateText = (t) => (t.checkedAt ? `${t.checkedAt} (${t.origin})` : "—");

function nodeTitle(id) {
  if (!id) return "Herramienta de Atlas (no es una funcionalidad de SuelosAR)";
  const find = (n) => (n.id === id ? n : (n.children || []).map(find).find(Boolean));
  return find(catalog.root)?.title || id;
}

const summary = tasks
  .map((t) => `| ${t.id} | ${t.title} | ${PLATFORM_LABEL[t.platform]} | ${STATUS[t.status].label} |`)
  .join("\n");

const detail = tasks
  .map((t) => {
    const steps = t.steps.map((s, i) => `${i + 1}. ${s}`).join("\n");
    return [
      `### ${t.id} · ${t.title}`,
      "",
      `- **Funcionalidad relacionada:** ${nodeTitle(t.nodeId)}${t.nodeId ? ` (\`${t.nodeId}\`)` : ""}`,
      `- **Plataforma:** ${PLATFORM_LABEL[t.platform]}`,
      `- **Motivo por el que no se automatiza:** ${t.reason}`,
      `- **Pasos exactos:**`,
      steps.split("\n").map((l) => `  ${l}`).join("\n"),
      `- **Resultado esperado:** ${t.expected}`,
      `- **Se considera aprobado si:** ${t.approvalCriteria}`,
      `- **Se considera fallido si:** ${t.failureCriteria}`,
      `- **Evidencia solicitada:** ${t.evidenceRequested}`,
      `- **Estado:** ${STATUS[t.status].label}`,
      `- **Fecha y origen de la comprobación:** ${dateText(t)}`,
      `- **Observaciones:** ${t.observations || "—"}`,
      "",
    ].join("\n");
  })
  .join("\n");

const generatedNote = "Generado por `scripts/build-manual-checklist.mjs` desde `data/atlas_validaciones_manuales.json`. No editar a mano: cambiar el JSON y volver a generar.";

const validationDoc = `# Validaciones manuales asistidas: SuelosAR Atlas

${generatedNote}

Estado al ${manual.updated}: **${pendingCount} de ${tasks.length} comprobaciones pendientes**. Ninguna está aprobada.

## Qué es esto

Son comprobaciones que Atlas no puede hacer por sí mismo: requieren un dispositivo físico, una instalación real de Windows, un gesto del usuario, un permiso del navegador o un servicio externo. No se marcan como validadas ni se dejan como pendientes sin explicación: cada una tiene motivo, pasos, criterios y evidencia pedida.

Las verificaciones manuales se distinguen de las automatizadas en Atlas con la etiqueta «Manual». Una prueba automatizada que se ejecuta y pasa cuenta como validación automatizada; una comprobación manual solo cuenta cuando el usuario la confirma.

El checklist para marcar resultados está en \`docs/ATLAS_CHECKLIST_MANUAL.md\`.

## Resumen

| ID | Comprobación | Plataforma | Estado |
|---|---|---|---|
${summary}

## Cómo se registran los resultados

1. Hacé la comprobación siguiendo los pasos de la tarea.
2. En \`docs/ATLAS_CHECKLIST_MANUAL.md\`, marcá la casilla de la tarea: \`[x]\` aprobada, \`[!]\` fallida, \`[ ]\` pendiente o no realizada. Escribí observaciones y, si aplica, el nombre o ruta de la captura.
3. Devolvé el checklist completado en el chat.
4. Al recibirlo, se hace lo siguiente:
   - Cada respuesta se asocia con su ID.
   - Las aprobadas se registran con fecha y origen «validación manual del usuario».
   - Las fallidas no se marcan como validadas: se abre un problema para investigar.
   - Las respuestas ambiguas se devuelven con una pregunta de aclaración.
   - Se regenera este documento y se actualizan los indicadores de Atlas.

Si el checklist no tiene una marca clara en una tarea, esa tarea sigue pendiente.

Las pruebas Android hechas en un celular físico con la versión estable se registran aparte, en \`docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md\`. Esos resultados no cambian el estado de estas tareas, y no se mezclan con las pruebas de la beta ni del emulador.

## Supabase

Supabase funciona según la confirmación expresa del responsable del proyecto (2026-12-17) y figura como validado por esa confirmación. No genera ninguna tarea manual.

## Detalle de cada comprobación

${detail}`;

const checklistDoc = `# Checklist de validación manual: SuelosAR Atlas

${generatedNote}

Cómo usarlo: marcá una sola casilla por tarea. \`[ ]\` pendiente o no realizada, \`[x]\` aprobada, \`[!]\` fallida. Escribí observaciones y la evidencia (captura, ruta o descripción). Después devolvé este archivo en el chat.

Estado al ${manual.updated}: ${pendingCount} de ${tasks.length} pendientes.

${tasks
  .map(
    (t) => `## ${check(t)} ${t.id} · ${t.title}

- Plataforma: ${PLATFORM_LABEL[t.platform]}
- Pasos:
${t.steps.map((s, i) => `  ${i + 1}. ${s}`).join("\n")}
- Aprobado si: ${t.approvalCriteria}
- Fallido si: ${t.failureCriteria}
- Evidencia: ${t.evidenceRequested}
- Resultado (marcá una; si no marcás ninguna, queda pendiente): [ ] Aprobada   [ ] Fallida   [ ] No realizada
- Observaciones:

- Evidencia (ruta o descripción):

`
  )
  .join("\n")}`;

if (checkOnly) {
  console.log(`[manual] ${tasks.length} tareas, ${pendingCount} pendientes. Errores: 0.`);
} else {
  writeFileSync(join(root, "docs/ATLAS_VALIDACIONES_MANUALES.md"), validationDoc);
  writeFileSync(join(root, "docs/ATLAS_CHECKLIST_MANUAL.md"), checklistDoc);
  console.log(`[manual] Generados: docs/ATLAS_VALIDACIONES_MANUALES.md y docs/ATLAS_CHECKLIST_MANUAL.md. ${tasks.length} tareas, ${pendingCount} pendientes.`);
}
