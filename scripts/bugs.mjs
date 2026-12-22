#!/usr/bin/env node
// Registro central de bugs de SuelosAR (data/atlas_bugs.json). Lo usan las auditorías, pruebas y validaciones
// para dejar asentado cada hallazgo, en lugar de dispersarlo en informes. Nunca escribe si la validación falla.
//
// Uso, desde la raíz de Atlas:
//   node scripts/bugs.mjs validar
//   node scripts/bugs.mjs listar [--grupo sin_cerrar|posibles|corregidos|cerrados|todos]
//   node scripts/bugs.mjs ocurrencia B-002 --origen prueba_dispositivo --plataforma android --version "1.8.1 (29)" --observado "..." [--tipo validacion] [--prueba PR-003] [--evidencia ruta]
//   node scripts/bugs.mjs estado B-002 corregido_pendiente_validacion --nota "..."
//   node scripts/bugs.mjs estado B-003 abierto --prioridad P2 --nota "..."     (confirmar un posible bug)
//   node scripts/bugs.mjs prioridad B-003 P2 --motivo "..."
//   node scripts/bugs.mjs importar ruta/al/archivo.json      (exportado desde el Panel)
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as M from "../assets/control-model.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILE = join(root, "data", "atlas_bugs.json");
const today = () => new Date().toLocaleDateString("sv-SE");

const [command, ...rest] = process.argv.slice(2);
const positional = [];
const flags = {};
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith("--")) flags[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true;
  else positional.push(rest[i]);
}

function fail(message) {
  console.error(`Error: ${message}`);
  process.exit(1);
}

function load() {
  return JSON.parse(readFileSync(FILE, "utf8"));
}

function save(data) {
  const errors = data.bugs.flatMap((b) => M.validateBug(b));
  if (errors.length) fail(`no se escribió nada. Corregir antes:\n  ${errors.join("\n  ")}`);
  data.updated = today();
  writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
}

function findBug(data, id) {
  const bug = data.bugs.find((b) => b.id === id);
  if (!bug) fail(`no existe ${id}.`);
  return bug;
}

function replaceBug(data, updated) {
  data.bugs = data.bugs.map((b) => (b.id === updated.id ? updated : b));
}

function applyOrFail(data, id, change) {
  const bug = findBug(data, id);
  const res = M.applyChange(bug, change, today());
  if (res.error) fail(res.error);
  replaceBug(data, res.bug);
  save(data);
  console.log(`${id}: actualizado.`);
}

switch (command) {
  case "validar": {
    const data = load();
    const errors = data.bugs.flatMap((b) => M.validateBug(b));
    if (errors.length) fail(`\n  ${errors.join("\n  ")}`);
    const g = M.groupCounts(data.bugs);
    console.log(`Bugs: ${data.bugs.length}. Sin cerrar: ${g.sin_cerrar}. Posibles: ${g.posibles}. Cerrados: ${g.cerrados}. Errores: 0.`);
    break;
  }
  case "listar": {
    const data = load();
    const list = M.filterBugs(data.bugs, { group: flags.grupo || "sin_cerrar" });
    for (const b of list) console.log(`${b.id}  ${b.priority || "--"}  ${M.STATE_LABEL[b.state].padEnd(34)}  ${b.title}`);
    console.log(`${list.length} registro(s).`);
    break;
  }
  case "ocurrencia": {
    const [id] = positional;
    if (!id) fail("indicar el id, por ejemplo B-002.");
    for (const k of ["origen", "plataforma", "observado"]) if (!flags[k] || flags[k] === true) fail(`falta --${k}.`);
    const data = load();
    applyOrFail(data, id, {
      type: "ocurrencia",
      occurrence: {
        date: today(),
        kind: flags.tipo === "validacion" ? "validacion" : "deteccion",
        origin: flags.origen,
        platform: flags.plataforma,
        appVersion: typeof flags.version === "string" ? flags.version : null,
        observed: flags.observado,
        runId: typeof flags.prueba === "string" ? flags.prueba : null,
        evidence: typeof flags.evidencia === "string" ? [{ type: "registro", ref: flags.evidencia, note: "" }] : [],
      },
    });
    break;
  }
  case "estado": {
    const [id, value] = positional;
    if (!id || !value) fail("uso: estado <id> <estado> --nota \"...\"");
    applyOrFail(load(), id, { type: "estado", value, note: typeof flags.nota === "string" ? flags.nota : "", priority: typeof flags.prioridad === "string" ? flags.prioridad : null });
    break;
  }
  case "prioridad": {
    const [id, value] = positional;
    if (!id || !value) fail("uso: prioridad <id> <P0-P3> --motivo \"...\"");
    applyOrFail(load(), id, { type: "prioridad", value, note: typeof flags.motivo === "string" ? flags.motivo : "" });
    break;
  }
  case "importar": {
    const [file] = positional;
    if (!file) fail("indicar el archivo exportado desde el Panel.");
    const payload = JSON.parse(readFileSync(file, "utf8"));
    const data = load();
    const { local, report } = M.importLocal(M.emptyLocal(), payload, data);
    for (const [id, entry] of Object.entries(local.bugs)) {
      const exists = data.bugs.find((b) => b.id === id);
      if (exists) replaceBug(data, entry.bug);
      else data.bugs.push(entry.bug);
    }
    let cerrados = 0;
    for (const [id, mark] of Object.entries(local.fixed || {})) {
      const bug = data.bugs.find((b) => b.id === id);
      const fixed = bug && M.applyFixMark(bug, mark);
      if (!fixed || fixed === bug) continue;
      delete fixed.fixedByUser;
      replaceBug(data, fixed);
      cerrados++;
    }
    if (cerrados) console.log(`Cerrados por marca de arreglado: ${cerrados}.`);
    if (report.errores.length) console.log(`Rechazados:\n  ${report.errores.join("\n  ")}`);
    for (const i of report.ignorados) console.log(`No aplicado: ${i}`);
    save(data);
    console.log(`Importado: ${report.nuevos} nuevo(s), ${report.ocurrencias} ocurrencia(s), ${report.comentarios} comentario(s).`);
    break;
  }
  default:
    console.log("Comandos: validar, listar, ocurrencia, estado, prioridad, importar. Ver el encabezado de scripts/bugs.mjs.");
    process.exit(command ? 1 : 0);
}
