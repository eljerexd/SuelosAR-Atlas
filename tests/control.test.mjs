// Pruebas del Panel de bugs de SuelosAR (datos, reglas y módulo de interfaz). Sin dependencias.
// Ejecutar: node --test tests/control.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");
const json = (rel) => JSON.parse(read(rel));
const M = await import("../assets/control-model.mjs");

const catalog = json("data/atlas_catalog.json");
const official = json("data/atlas_bugs.json");
const problems = json("data/atlas_problemas.json");
const conflicts = json("data/atlas_conflictos.json");
const bugs = official.bugs;
const TODAY = "2026-12-18";
// Id que le toca al próximo registro, según los que haya en el archivo oficial.
const NEXT = "B-" + String(Math.max(...bugs.map((b) => Number(b.id.slice(2)))) + 1).padStart(3, "0");
const byId = (id, list = bugs) => list.find((b) => b.id === id);
const clone = (x) => JSON.parse(JSON.stringify(x));

// ---------- Archivo oficial: se conserva todo ----------

test("el archivo oficial es schemaVersion 3 y todos sus bugs pasan la validación", () => {
  assert.equal(official.schemaVersion, 3);
  assert.deepEqual(bugs.flatMap((b) => M.validateBug(b)), []);
  assert.equal(new Set(bugs.map((b) => b.id)).size, bugs.length, "ids repetidos");
});

test("los bugs originales siguen con sus evidencias, ids y fechas", () => {
  assert.deepEqual(bugs.map((b) => b.id).slice(0, 4), ["B-001", "B-002", "B-003", "B-004"]);
  assert.ok(byId("B-001").evidence.length >= 4, "B-001 perdió evidencias");
  assert.ok(byId("B-002").evidence.length >= 4, "B-002 perdió evidencias");
  assert.equal(byId("B-001").detectedAt, "2026-12-17");
});

test("las leyendas del archivo coinciden con las constantes del modelo", () => {
  assert.deepEqual(Object.keys(official.priorities), M.PRIORITIES);
  assert.deepEqual(Object.keys(official.states).sort(), [...M.STATES].sort());
  assert.deepEqual(Object.keys(official.origins).sort(), [...M.ORIGINS].sort());
});

test("un posible bug no tiene prioridad; un bug confirmado sí", () => {
  for (const b of bugs) {
    if (b.state === "posible") assert.equal(b.priority, null, b.id);
    else assert.ok(M.PRIORITIES.includes(b.priority), b.id);
  }
});

test("P-001 y P-002 son un solo bug (B-002) y los problemas migrados quedan marcados", () => {
  const withLegacy = bugs.filter((b) => (b.legacyIds || []).some((x) => x === "P-001" || x === "P-002"));
  assert.deepEqual(withLegacy.map((b) => b.id), ["B-002"]);
  const migrated = Object.fromEntries(problems.problems.filter((p) => p.migratedTo).map((p) => [p.id, p.migratedTo]));
  assert.deepEqual(migrated, { "P-001": "B-002", "P-002": "B-002", "P-003": "B-003", "P-004": "B-004" });
  assert.equal(problems.problems.length, 10, "la lista de problemas conserva sus diez entradas");
});

test("B-002 no se cierra: el PASS del celular está en conflicto (C-08)", () => {
  assert.equal(byId("B-002").state, "abierto");
  assert.ok(conflicts.conflicts.some((c) => c.id === "C-08"));
});

test("las causas no confirmadas se tratan como hipótesis y los bugs sin evidencia no afirman causa", () => {
  assert.equal(byId("B-002").confirmedCause, null);
  for (const b of bugs) if (b.confirmedCause) assert.ok(b.evidence.length > 0, b.id);
});

test("las funcionalidades asociadas a un bug existen en el catálogo", () => {
  const ids = new Set();
  const walk = (n) => { ids.add(n.id); (n.children || []).forEach(walk); };
  walk(catalog.root);
  for (const b of bugs) for (const id of b.functionalityIds) assert.ok(ids.has(id), `${b.id} → ${id}`);
});

// ---------- Orden y filtros ----------

test("el orden es por prioridad, luego por fecha (más reciente primero), y los posibles al final", () => {
  const list = [
    { id: "B-010", priority: "P2", detectedAt: "2026-01-01", state: "abierto", platforms: ["android"] },
    { id: "B-011", priority: "P0", detectedAt: "2026-01-01", state: "abierto", platforms: ["android"] },
    { id: "B-012", priority: "P2", detectedAt: "2026-03-01", state: "abierto", platforms: ["android"] },
    { id: "B-013", priority: null, detectedAt: "2026-06-01", state: "posible", platforms: ["windows"] },
  ];
  assert.deepEqual(M.sortBugs(list).map((b) => b.id), ["B-011", "B-012", "B-010", "B-013"]);
});

test("los cerrados se consultan con su filtro y no aparecen por defecto", () => {
  const closed = clone(byId("B-001"));
  closed.state = "cerrado";
  closed.closure = { date: TODAY, evidence: [{ type: "captura", ref: "x", note: "" }] };
  const all = [...bugs.filter((b) => b.id !== "B-001"), closed];
  assert.ok(!M.filterBugs(all).some((b) => b.id === "B-001"));
  assert.deepEqual(M.filterBugs(all, { group: "cerrados" }).map((b) => b.id), ["B-001"]);
});

// ---------- Reporte rápido ----------

test("reportar exige solo título, descripción y prioridad; fecha y estado se asignan solos", () => {
  const r = M.buildQuickBug({ title: "Ícono roto", description: "En la barra no se ve.", priority: "P1" }, { id: NEXT, today: TODAY });
  assert.equal(r.errors, undefined);
  assert.equal(r.bug.state, "abierto");
  assert.equal(r.bug.detectedAt, TODAY);
  assert.equal(r.bug.possibleCause, null, "la causa no se pide");
  assert.deepEqual(M.validateBug(r.bug), []);
});

test("sin título, descripción o prioridad el reporte se rechaza con mensajes claros", () => {
  const r = M.buildQuickBug({ title: " ", description: "", priority: "" }, { id: NEXT, today: TODAY });
  assert.equal(r.errors.length, 3);
  assert.match(r.errors.join(), /prioridad/);
});

test("la plataforma y la captura son opcionales", () => {
  const sin = M.buildQuickBug({ title: "t", description: "d", priority: "P3" }, { id: NEXT, today: TODAY });
  assert.deepEqual(sin.bug.platforms, []);
  assert.deepEqual(sin.bug.evidence, []);
  const con = M.buildQuickBug({ title: "t", description: "d", priority: "P3", platform: "windows", evidenceRef: "captura.png" }, { id: NEXT, today: TODAY });
  assert.deepEqual(con.bug.platforms, ["windows"]);
  assert.equal(con.bug.evidence[0].ref, "captura.png");
  assert.match(M.buildQuickBug({ title: "t", description: "d", priority: "P3", platform: "ios" }, { id: NEXT, today: TODAY }).errors.join(), /plataforma/);
});

test("el siguiente id sigue a los existentes", () => {
  assert.equal(M.nextBugId(bugs), NEXT);
});

// ---------- Reglas de cambio (usadas por el script) ----------

// Copia de B-001 explícitamente abierta: las pruebas no dependen del estado actual del registro oficial.
const b001Abierto = () => ({ ...clone(byId("B-001")), state: "abierto", closure: null });

test("cerrar exige corregido y una validación con evidencia", () => {
  const b = b001Abierto();
  assert.match(M.applyChange(b, { type: "estado", value: "cerrado", note: "" }, TODAY).error, /marcarlo como corregido/);
  const fixed = M.applyChange(b, { type: "estado", value: "corregido_pendiente_validacion", note: "Se cambió el cierre." }, TODAY).bug;
  const noEvidence = M.applyChange(fixed, { type: "ocurrencia", occurrence: { date: TODAY, kind: "validacion", origin: "validacion_manual", platform: "android", observed: "Aparece la capa." } }, TODAY).bug;
  assert.match(M.applyChange(noEvidence, { type: "estado", value: "cerrado", note: "" }, TODAY).error, /validación con evidencia/);
  const withEvidence = M.applyChange(noEvidence, { type: "ocurrencia", occurrence: { date: TODAY, kind: "validacion", origin: "validacion_manual", platform: "android", observed: "Capa visible.", evidence: [{ type: "captura", ref: "c.png", note: "" }] } }, TODAY).bug;
  const closed = M.applyChange(withEvidence, { type: "estado", value: "cerrado", note: "" }, TODAY);
  assert.equal(closed.error, undefined);
  assert.equal(closed.bug.closure.occurrenceId, withEvidence.occurrences.at(-1).id);
  assert.deepEqual(M.validateBug(closed.bug), []);
});

test("cerrar como no reproducido exige estar abierto, evidencia y motivo; no pide validación de arreglo", () => {
  const b = clone(byId("B-001"));
  b.state = "abierto";
  assert.match(M.applyChange(b, { type: "estado", value: "cerrado", note: "x" }, TODAY).error, /corregido/);
  assert.match(M.applyChange(b, { type: "estado", value: "cerrado", motivo: "no_reproducido", note: "" }, TODAY).error, /Explicar/);
  assert.match(M.applyChange({ ...b, evidence: [] }, { type: "estado", value: "cerrado", motivo: "no_reproducido", note: "No aparece." }, TODAY).error, /evidencia/);
  const ok = M.applyChange(b, { type: "estado", value: "cerrado", motivo: "no_reproducido", note: "No aparece en tres instalaciones seguidas y la capa se ve en el mapa." }, TODAY);
  assert.equal(ok.error, undefined);
  assert.equal(ok.bug.state, "cerrado");
  assert.equal(ok.bug.closure.reason, "no_reproducido");
  assert.deepEqual(M.validateBug(ok.bug), []);
});

test("confirmar un posible bug exige prioridad y motivo en el mismo cambio; la prioridad no se asigna antes", () => {
  const posible = byId("B-003");
  assert.match(M.applyChange(posible, { type: "prioridad", value: "P2", note: "x" }, TODAY).error, /Cambiar primero el estado/);
  assert.match(M.applyChange(posible, { type: "estado", value: "abierto", note: "Confirmado", priority: null }, TODAY).error, /elegir su prioridad/);
  assert.match(M.applyChange(posible, { type: "estado", value: "abierto", note: "", priority: "P2" }, TODAY).error, /Explicar/);
  const ok = M.applyChange(posible, { type: "estado", value: "abierto", note: "Confirmado en Windows", priority: "P2" }, TODAY);
  assert.equal(ok.bug.state, "abierto");
  assert.deepEqual(M.validateBug(ok.bug), []);
});

test("un cambio agrega historial y no modifica el original", () => {
  const original = clone(byId("B-001"));
  const res = M.applyChange(byId("B-001"), { type: "comentario", text: "Revisado." }, TODAY);
  assert.equal(res.bug.comments.length, original.comments.length + 1);
  assert.deepEqual(byId("B-001"), original);
});

test("las ocurrencias se numeran sin repetir", () => {
  assert.equal(M.nextOccurrenceNumber({ occurrences: [{ id: "O-1" }, { id: "O-7" }] }), 8);
});

// ---------- Registro local frente al oficial ----------

test("un reporte local aparece en la lista sin tocar el archivo oficial", () => {
  const r = M.buildQuickBug({ title: "Nuevo", description: "d", priority: "P2" }, { id: NEXT, today: TODAY });
  const local = { schemaVersion: 3, bugs: { [NEXT]: { bug: r.bug, baseHash: null } } };
  const eff = M.effectiveBugs(official, local).bugs;
  assert.equal(eff.length, bugs.length + 1);
  assert.equal(eff.find((b) => b.id === NEXT).local, true);
  assert.equal(official.bugs.length, eff.length - 1, "el archivo oficial no cambió");
});

test("si el archivo oficial cambió después de una copia local, se avisa", () => {
  const local = { schemaVersion: 3, bugs: { "B-001": { bug: clone(byId("B-001")), baseHash: "distinto" } } };
  assert.ok(M.effectiveBugs(official, local).notices.some((n) => /B-001/.test(n)));
});

test("importar: agrega reportes nuevos, no duplica ocurrencias y no cambia estado oficial", () => {
  const payload = {
    schemaVersion: 3, origen: "atlas-local",
    bugs: [
      { ...b001Abierto(), occurrences: [{ id: "O-9", date: TODAY, kind: "deteccion", origin: "prueba_dispositivo", platform: "android", observed: "Nueva.", evidence: [] }], state: "corregido_pendiente_validacion", priority: "P0" },
      { ...M.buildQuickBug({ title: "Importado", description: "d", priority: "P2" }, { id: NEXT, today: TODAY }).bug },
    ],
  };
  const first = M.importLocal(M.emptyLocal(), payload, official);
  assert.equal(first.report.nuevos, 1);
  assert.equal(first.report.ocurrencias, 1);
  assert.ok(first.report.ignorados.some((x) => /B-001/.test(x)));
  assert.equal(first.local.bugs["B-001"].bug.state, byId("B-001").state, "la copia local no cambia el estado oficial");
  assert.equal(M.importLocal(first.local, payload, official).report.ocurrencias, 0, "importar dos veces no duplica");
});

test("importar rechaza un id usado por otro título y un archivo sin lista", () => {
  assert.match(M.importLocal(M.emptyLocal(), { schemaVersion: 3, bugs: [{ ...clone(byId("B-001")), title: "Otro" }] }, official).report.errores.join(), /otro título/);
  assert.match(M.importLocal(M.emptyLocal(), {}, official).report.errores.join(), /lista de bugs/);
});

test("el script valida el archivo oficial sin errores", () => {
  const r = spawnSync(process.execPath, [join(root, "scripts/bugs.mjs"), "validar"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /Errores: 0/);
});

// ---------- Interfaz ----------

test("control.js no usa innerHTML ni escribe en archivos de datos", () => {
  const src = read("assets/control.js").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(src, /innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotMatch(src, /method:\s*["'](PUT|POST|PATCH|DELETE)/);
  assert.match(src, /localStorage\.setItem\(KEY/);
  assert.match(src, /atlas\.bugs-locales\.v1/);
});

test("la interfaz tiene solo el encabezado, el botón de reporte y la lista (y el pie de guardado)", () => {
  const src = read("assets/control.js");
  assert.match(src, /"BUGS — SUELOSAR"/);
  assert.match(src, /"\+ Reportar bug"/);
  assert.match(src, /Ver cerrados y corregidos/);
  assert.match(src, /Pendiente de investigar/);
  assert.match(src, /No está en el registro oficial|No hay sincronización automática/);
});

test("el formulario de reporte pide solo título, descripción y prioridad como obligatorios", () => {
  const src = read("assets/control.js");
  for (const label of ["Título del error *", "Descripción del error *", "Prioridad *"]) assert.ok(src.includes(label), label);
  assert.equal((src.match(/ \*"/g) || []).length, 3, "solo tres campos obligatorios");
  assert.match(src, /name: "platform"/);
  assert.match(src, /Captura \(opcional\)/);
});

test("cada clase bt-* de control.js tiene una regla en atlas.css", () => {
  const js = read("assets/control.js");
  const css = read("assets/atlas.css");
  const used = new Set();
  for (const m of js.matchAll(/["'`](bt-[a-z0-9_-]+)/g)) used.add(m[1]);
  const missing = [...used].filter((c) => c !== "bt-d-" && !css.includes("." + c));
  assert.deepEqual(missing, [], "clases sin estilo");
});

test("las prioridades muestran color y texto, nunca solo color", () => {
  const js = read("assets/control.js");
  assert.match(js, /M\.PRIORITY_LABEL\[priority\]/);
  assert.match(js, /"Sin prioridad"/);
});

test("el módulo de reglas no toca el DOM (puede correr en Node)", () => {
  const src = read("assets/control-model.mjs").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(src, /\bdocument\.|\bwindow\.|localStorage/);
});

test("«Marcar como arreglado» cierra el bug, se puede deshacer y se cae si vuelve a detectarse", () => {
  const official = { bugs: [M.buildQuickBug({ title: "Falla", description: "No abre.", priority: "P1" }, { id: "B-100", today: "2026-01-01" }).bug] };
  const local = M.emptyLocal();
  local.fixed = { "B-100": M.fixMark(official.bugs[0], "2026-01-02") };
  const [fixed] = M.effectiveBugs(official, local).bugs;
  assert.equal(fixed.state, "cerrado");
  assert.equal(fixed.fixedByUser, "2026-01-02");
  assert.deepEqual(M.validateBug(fixed), []);
  assert.equal(official.bugs[0].state, "abierto", "no muta el registro");
  assert.equal(M.effectiveBugs(official, M.emptyLocal()).bugs[0].state, "abierto", "sin marca vuelve a estar abierto");
  const again = M.applyChange(official.bugs[0], { type: "ocurrencia", occurrence: { date: "2026-01-03", origin: "validacion_manual", observed: "Volvió." } }, "2026-01-03").bug;
  assert.equal(M.effectiveBugs({ bugs: [again] }, local).bugs[0].state, "abierto");
});

test("la marca de arreglado viaja al exportar e importar", () => {
  const official = { bugs: [M.buildQuickBug({ title: "Falla", description: "No abre.", priority: "P2" }, { id: "B-101", today: "2026-01-01" }).bug] };
  const local = M.emptyLocal();
  local.fixed = { "B-101": M.fixMark(official.bugs[0], "2026-01-02") };
  const { local: imported, report } = M.importLocal(M.emptyLocal(), M.exportLocal(local), official);
  assert.equal(report.arreglados, 1);
  assert.deepEqual(imported.fixed, local.fixed);
  assert.equal(M.importLocal(M.emptyLocal(), { bugs: [], arreglados: [{ id: "B-999", date: "2026-01-02", detections: 0 }] }, official).report.arreglados, 0);
});
