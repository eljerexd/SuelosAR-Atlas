// Comprueba que los conteos citados en docs/ATLAS_ARCHITECTURE.md coincidan con el catálogo.
// Sin dependencias. Uso: node scripts/check-doc-counts.mjs
// Regla de conteo (la misma que usa assets/atlas.js, nodeStats): las tarjetas cuentan solo
// hojas (nodos sin subelementos) con kind "funcionalidad" (o sin kind). Herramientas y
// elementos de estructura son hojas que se cuentan aparte; los nodos estructurales no suman.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(readFileSync(join(root, "data/atlas_catalog.json"), "utf8"));
const doc = readFileSync(join(root, "docs/ATLAS_ARCHITECTURE.md"), "utf8");

const all = [];
(function walk(node) {
  all.push(node);
  (node.children || []).forEach(walk);
})(catalog.root);

const leaves = all.filter((n) => !(n.children && n.children.length));
const kindCount = { funcionalidad: 0, herramienta: 0, estructura: 0 };
for (const leaf of leaves) kindCount[leaf.kind || "funcionalidad"] = (kindCount[leaf.kind || "funcionalidad"] || 0) + 1;
const structural = all.length - leaves.length;
const withStatus = all.filter((n) => n.status && catalog.statuses?.[n.status]).length;

const expected = [
  [`${kindCount.funcionalidad} funcionalidades`, "funcionalidades (hojas con kind funcionalidad)"],
  [`${kindCount.herramienta} herramientas`, "herramientas"],
  [`${kindCount.estructura} elementos de estructura`, "elementos de estructura"],
  [`${structural} nodos estructurales`, "nodos estructurales"],
  [`${withStatus} de ${all.length}`, "nodos con estado asignado"],
];
// Cifras que ya no corresponden al catálogo y no deben reaparecer en el documento vigente.
const stale = ["82 funcionalidades", "82, al 16 de diciembre", "96 de 96"];

const errors = [];
for (const [text, label] of expected) {
  if (!doc.includes(text)) errors.push(`ATLAS_ARCHITECTURE.md no cita "${text}" (${label}).`);
}
for (const text of stale) {
  if (doc.includes(text)) errors.push(`ATLAS_ARCHITECTURE.md contiene la cifra desactualizada "${text}".`);
}

console.log(`[counts] Catálogo: ${all.length} nodos, ${leaves.length} hojas (${kindCount.funcionalidad} funcionalidades, ${kindCount.herramienta} herramientas, ${kindCount.estructura} estructura), ${structural} estructurales.`);
for (const e of errors) console.error(`[error] ${e}`);
if (errors.length) process.exit(1);
console.log("[counts] Los conteos de ATLAS_ARCHITECTURE.md coinciden con el catálogo.");
