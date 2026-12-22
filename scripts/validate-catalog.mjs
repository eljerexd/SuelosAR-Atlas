#!/usr/bin/env node
// Validates data/atlas_catalog.json. Exit code 1 if there are errors.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(readFileSync(join(root, "data", "atlas_catalog.json"), "utf8"));
const errors = [];
const warnings = [];
const ids = new Map();

const statuses = Object.keys(catalog.statuses);
// funcionalidad: cuenta en las tarjetas. herramienta: QA, build o datos. estructura: carpetas o listas del proyecto.
const NODE_KINDS = ["funcionalidad", "herramienta", "estructura"];
const categories = Object.keys(catalog.categories);
// Dos dimensiones independientes para cada funcionalidad: implementación y validación.
const IMPL_STATES = Object.keys(catalog.dimensions?.implementation || {});
const VAL_STATES = Object.keys(catalog.dimensions?.validation || {});
if (!IMPL_STATES.length || !VAL_STATES.length) errors.push("Falta el bloque dimensions (implementation y validation) en el catálogo.");

function walk(node, depth, inherited) {
  const category = node.category || inherited;
  const where = node.id || "(sin id)";
  if (!node.id || !/^[a-z0-9-]+$/.test(node.id)) errors.push(`${where}: id vacío o no ASCII en minúsculas con guiones.`);
  if (ids.has(node.id)) errors.push(`${where}: id duplicado.`);
  ids.set(node.id, node);
  if (!node.title) errors.push(`${where}: falta title.`);
  if (!node.description) errors.push(`${where}: falta description.`);
  if (depth > 0) {
    if (!statuses.includes(node.status)) errors.push(`${where}: estado inválido "${node.status}".`);
    if (!categories.includes(category)) errors.push(`${where}: categoría inválida "${category}".`);
  }
  if (node.kind !== undefined) {
    if (!NODE_KINDS.includes(node.kind)) errors.push(`${where}: kind inválido "${node.kind}" (usar ${NODE_KINDS.join(", ")}).`);
    if (node.children?.length) warnings.push(`${where}: "kind" solo aplica a hojas; el nodo tiene subelementos.`);
  }
  if (node.status === "IMPLEMENTADO" && !node.evidence) {
    errors.push(`${where}: IMPLEMENTADO requiere "evidence" (commit, prueba o documento). Sin evidencia usar VALIDACION_PENDIENTE.`);
  }
  if (depth > 0 && !node.children?.length) {
    const isFunc = (node.kind || "funcionalidad") === "funcionalidad";
    if (isFunc) {
      if (!IMPL_STATES.includes(node.implementation)) errors.push(`${where}: implementation inválido "${node.implementation}" (usar ${IMPL_STATES.join(", ")}).`);
      if (node.validation === "no_aplica") errors.push(`${where}: validation "no_aplica" solo aplica a nodos de estructura (kind "estructura").`);
      if (!VAL_STATES.includes(node.validation)) errors.push(`${where}: validation inválido "${node.validation}" (usar ${VAL_STATES.join(", ")}).`);
      if (node.implementation === "parcial" && !node.implementationNote) errors.push(`${where}: implementation "parcial" requiere "implementationNote" con lo que falta.`);
      if (["ejecutadas", "funcional", "produccion", "fallida", "inconclusa"].includes(node.validation) && !node.validationNote) {
        errors.push(`${where}: validation "${node.validation}" requiere "validationNote" con la fuente, el alcance y el snapshot.`);
      }
      if (node.status === "IMPLEMENTADO" && node.implementation !== "completa") {
        errors.push(`${where}: IMPLEMENTADO requiere implementation "completa".`);
      }
      if (node.validationEvidence) {
        const ev = node.validationEvidence;
        if (ev.automated && typeof ev.automated.executed !== "boolean") {
          errors.push(`${where}: validationEvidence.automated.executed debe ser true o false (no inventar ejecución).`);
        }
        if (ev.userConfirmation?.confirmed) {
          const uc = ev.userConfirmation;
          if (!uc.date || !uc.source || !uc.scope) {
            errors.push(`${where}: validationEvidence.userConfirmation requiere date, source y scope.`);
          }
        }
      }
      if (node.validation === "funcional" && !node.validationEvidence?.userConfirmation?.confirmed && !node.validationEvidence?.localQa) {
        warnings.push(`${where}: validation "funcional" sin validationEvidence (QA local o confirmación del responsable): la fuente debe quedar explícita.`);
      }
    } else if (node.kind === "estructura" && (node.implementation !== undefined || node.validation !== undefined)) {
      // Estructura: puede declarar implementación, pero su validación funcional es siempre "no_aplica".
      // No cuenta como funcionalidad validada ni entra en los totales de funcionalidades.
      if (node.implementation !== undefined && !IMPL_STATES.includes(node.implementation)) errors.push(`${where}: implementation inválido "${node.implementation}".`);
      if (node.validation !== "no_aplica") errors.push(`${where}: un nodo de estructura solo admite validation "no_aplica".`);
      if (node.status === "IMPLEMENTADO" && node.implementation !== "completa") errors.push(`${where}: IMPLEMENTADO requiere implementation "completa".`);
    } else if (node.implementation !== undefined || node.validation !== undefined) {
      errors.push(`${where}: implementation y validation solo aplican a funcionalidades (kind "funcionalidad") y a estructura con "no_aplica".`);
    }
  }
  // La ficha recorre estos campos como listas: un texto suelto rompe la ficha sin avisar.
  for (const field of ["notes", "pending", "paths", "dependencies"]) {
    if (node[field] !== undefined && !Array.isArray(node[field])) errors.push(`${where}: ${field} debe ser una lista.`);
  }
  if (node.status === "PARCIAL" && !node.children && !(node.notes?.length || node.pending?.length)) {
    warnings.push(`${where}: PARCIAL sin notas ni pendientes; agregar qué falta.`);
  }
  for (const child of node.children || []) walk(child, depth + 1, category);
}

walk(catalog.root, 0, "central");

for (const [id, node] of ids) {
  for (const dep of node.dependencies || []) {
    if (!ids.has(dep)) errors.push(`${id}: dependencia inexistente "${dep}".`);
  }
}

// Multiplataforma: disponibilidad, variantes, relaciones, procesos y ramas de plataforma.
const scopes = Object.keys(catalog.availability || {});
const kinds = Object.keys(catalog.relationKinds || {});
const platformNames = Object.keys(catalog.platforms || {});
for (const [id, node] of ids) {
  const p = node.platforms;
  if (!p) {
    errors.push(`${id}: falta "platforms" (usar scope "unverified" si no se verificó).`);
  } else {
    if (!scopes.includes(p.scope)) errors.push(`${id}: scope de plataforma inválido "${p.scope}".`);
    if (["shared", "android", "windows", "different"].includes(p.scope) && !(p.evidence?.length)) {
      errors.push(`${id}: scope "${p.scope}" requiere "evidence" (rutas del código revisado). Sin evidencia usar "unverified".`);
    }
    if (p.scope === "different" && !(p.android?.implementation && p.windows?.implementation)) {
      errors.push(`${id}: scope "different" requiere implementation para android y windows.`);
    }
    if (p.scope === "android" && p.windows) errors.push(`${id}: scope "android" no debe tener variante windows.`);
    if (p.scope === "windows" && p.android) errors.push(`${id}: scope "windows" no debe tener variante android.`);
  }
  if (node.platformBranch && !platformNames.includes(node.platformBranch)) {
    errors.push(`${id}: platformBranch inválido "${node.platformBranch}".`);
  }
  for (const inc of node.includes || []) {
    if (!ids.has(inc)) errors.push(`${id}: include inexistente "${inc}".`);
  }
  for (const rel of node.relations || []) {
    if (!ids.has(rel.to)) errors.push(`${id}: relación hacia nodo inexistente "${rel.to}".`);
    if (!kinds.includes(rel.kind)) errors.push(`${id}: tipo de relación inválido "${rel.kind}".`);
  }
}
for (const proc of catalog.processes || []) {
  if (!proc.steps?.length) errors.push(`proceso ${proc.id}: sin pasos.`);
  for (const step of proc.steps || []) {
    if (step.node && !ids.has(step.node)) errors.push(`proceso ${proc.id}: nodo inexistente "${step.node}".`);
    if (step.from && !ids.has(step.from)) errors.push(`proceso ${proc.id}: origen inexistente "${step.from}".`);
    if (step.kind && !kinds.includes(step.kind)) errors.push(`proceso ${proc.id}: tipo de relación inválido "${step.kind}".`);
    if (!step.text) errors.push(`proceso ${proc.id}: paso sin texto.`);
  }
}

const forbidden = /(token|secret|password|api[_-]?key|service[_-]role|https?:\/\/[^\s"]*(supabase|vercel|firebase))/i;
const raw = readFileSync(join(root, "data", "atlas_catalog.json"), "utf8");
const hit = raw.match(forbidden);
if (hit) errors.push(`El catálogo contiene un término sensible: "${hit[0]}". Revisar antes de publicar.`);

for (const w of warnings) console.warn(`[warn] ${w}`);
for (const e of errors) console.error(`[error] ${e}`);
console.log(`[atlas] Nodos: ${ids.size}. Errores: ${errors.length}. Advertencias: ${warnings.length}.`);
process.exit(errors.length ? 1 : 0);
