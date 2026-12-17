#!/usr/bin/env node
// Registra una medición fechada de los indicadores de Atlas en data/atlas_snapshots.json.
// Toma las cifras de los mismos datos que muestra el panel (assets/product-model.mjs), así que no hay cifras escritas a mano.
// Una fecha se registra una sola vez: volver a correrlo el mismo día reemplaza esa medición.
// Uso: node scripts/record-atlas-snapshot.mjs [--date=AAAA-MM-DD] [--check]
//   --check  solo valida el archivo (sumas de 70 funcionalidades, fechas únicas). No escribe.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as product from "../assets/product-model.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => JSON.parse(readFileSync(join(root, rel), "utf8"));
const checkOnly = process.argv.includes("--check");
const dateArg = process.argv.find((a) => a.startsWith("--date="))?.slice(7);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const file = "data/atlas_snapshots.json";

const catalog = read("data/atlas_catalog.json");
const manual = read("data/atlas_validaciones_manuales.json");
const problems = read("data/atlas_problemas.json");
const history = read("data/atlas_historial.json");
const repo = existsSync(join(root, "data/generated/repo_status.json")) ? read("data/generated/repo_status.json") : null;
const stored = existsSync(join(root, file)) ? read(file) : { schemaVersion: 1, snapshots: [] };

function validate(snapshots) {
  const errors = [];
  const dates = new Set();
  for (const s of snapshots) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date)) errors.push(`fecha inválida: ${s.date}`);
    if (dates.has(s.date)) errors.push(`fecha repetida: ${s.date}`);
    dates.add(s.date);
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    if (sum(s.implementation) !== s.functionalities) errors.push(`${s.date}: implementación no suma ${s.functionalities}`);
    if (sum(s.validation) !== s.functionalities) errors.push(`${s.date}: validación no suma ${s.functionalities}`);
  }
  return errors;
}

if (checkOnly) {
  const errors = validate(stored.snapshots);
  for (const e of errors) console.log(`[error] ${e}`);
  console.log(`[snapshots] ${stored.snapshots.length} mediciones. Errores: ${errors.length}.`);
  process.exit(errors.length ? 1 : 0);
}

const d = product.dashboard({ catalog, manual, problems, history, repo });
const entry = {
  date: dateArg || today(),
  functionalities: d.functionalities,
  implementation: { completa: d.implementation.completa || 0, parcial: d.implementation.parcial || 0, no_implementado: d.implementation.no_implementado || 0 },
  validation: {
    no_probado: d.validation.no_probado || 0,
    automatizadas: d.validation.automatizadas || 0,
    ejecutadas: d.validation.ejecutadas || 0,
    funcional: d.validation.funcional || 0,
    produccion: d.validation.produccion || 0,
    fallida: d.validation.fallida || 0,
    inconclusa: d.validation.inconclusa || 0,
  },
  problemsOpen: d.problems.total,
  manualPending: d.manual.pendiente,
  atlasTests: history.lastAtlasVerification?.atlasTests || { total: 0, pass: 0, fail: 0 },
};
const snapshots = [...stored.snapshots.filter((s) => s.date !== entry.date), entry].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
const errors = validate(snapshots);
if (errors.length) {
  for (const e of errors) console.log(`[error] ${e}`);
  process.exit(1);
}
writeFileSync(join(root, file), JSON.stringify({ schemaVersion: 1, note: "Mediciones fechadas de los indicadores de Atlas. Las genera scripts/record-atlas-snapshot.mjs desde los datos; no editar a mano.", snapshots }, null, 2) + "\n");
console.log(`[snapshots] Medición ${entry.date} registrada. Total: ${snapshots.length}.`);
