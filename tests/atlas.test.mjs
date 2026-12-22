// Pruebas de Atlas. Sin dependencias: node --test tests/
// Verifican invariantes del catálogo, separación de implementación y validación,
// explicaciones visibles de controles deshabilitados y que los validadores detectan errores reales.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");
const catalog = JSON.parse(read("data/atlas_catalog.json"));

function allNodes(node = catalog.root, out = []) {
  out.push(node);
  (node.children || []).forEach((c) => allNodes(c, out));
  return out;
}
const isFunctionality = (n) => !(n.children && n.children.length) && (n.kind || "funcionalidad") === "funcionalidad";
const functionalities = allNodes().filter(isFunctionality);
const count = (arr, key) => arr.reduce((acc, n) => ((acc[n[key]] = (acc[n[key]] || 0) + 1), acc), {});

test("el catálogo pasa el validador sin errores", () => {
  const r = spawnSync(process.execPath, [join(root, "scripts/validate-catalog.mjs")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("las cifras citadas en la documentación coinciden con el catálogo", () => {
  const r = spawnSync(process.execPath, [join(root, "scripts/check-doc-counts.mjs")], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("implementación y validación suman cada una el total de funcionalidades, por separado", () => {
  const impl = count(functionalities, "implementation");
  const val = count(functionalities, "validation");
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(sum(impl), functionalities.length);
  assert.equal(sum(val), functionalities.length);
  // Ninguna funcionalidad puede tener un valor fuera de los dominios declarados.
  for (const k of Object.keys(impl)) assert.ok(["completa", "parcial", "no_implementado"].includes(k) || k === "undefined", `implementación desconocida: ${k}`);
});

test("sync-supabase figura como implementado y validado funcionalmente, sin bloqueo ni pendiente", () => {
  const n = allNodes().find((x) => x.id === "sync-supabase");
  assert.ok(n, "falta el nodo sync-supabase");
  assert.equal(n.status, "IMPLEMENTADO");
  assert.equal(n.implementation, "completa");
  assert.equal(n.validation, "funcional");
  assert.deepEqual(n.pending, [], "sync-supabase no debe tener pendientes de validación");
  const conf = n.validationEvidence?.userConfirmation;
  assert.equal(conf?.confirmed, true);
  assert.equal(conf?.date, "2026-12-17");
  assert.ok(conf?.source && conf?.scope, "la confirmación debe declarar origen y alcance");
  // La evidencia automatizada no se declara ejecutada: no se inventan resultados de pruebas.
  assert.equal(n.validationEvidence?.automated?.executed, false);
});

test("ningún nodo deja Supabase en estado bloqueado o pendiente de validación", () => {
  const n = allNodes().find((x) => x.id === "sync-supabase");
  assert.notEqual(n.status, "VALIDACION_PENDIENTE");
  assert.ok(!JSON.stringify(n.pending || []).toLowerCase().includes("supabase"), "pending no debe mencionar Supabase");
});

test("el validador rechaza una confirmación del responsable sin fecha, origen o alcance", () => {
  const dir = mkdtempSync(join(tmpdir(), "atlas-neg-"));
  try {
    mkdirSync(join(dir, "data"));
    mkdirSync(join(dir, "scripts"));
    copyFileSync(join(root, "scripts/validate-catalog.mjs"), join(dir, "scripts/validate-catalog.mjs"));
    const bad = structuredClone(catalog);
    const sup = allNodes(bad.root).find((x) => x.id === "sync-supabase");
    sup.validationEvidence.userConfirmation = { confirmed: true };
    writeFileSync(join(dir, "data/atlas_catalog.json"), JSON.stringify(bad, null, 2));
    const r = spawnSync(process.execPath, [join(dir, "scripts/validate-catalog.mjs")], { encoding: "utf8" });
    assert.equal(r.status, 1, "debe fallar con error");
    assert.match(r.stdout + r.stderr, /userConfirmation requiere date, source y scope/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("el validador rechaza declarar ejecutadas pruebas sin indicar si se ejecutaron", () => {
  const dir = mkdtempSync(join(tmpdir(), "atlas-neg-"));
  try {
    mkdirSync(join(dir, "data"));
    mkdirSync(join(dir, "scripts"));
    copyFileSync(join(root, "scripts/validate-catalog.mjs"), join(dir, "scripts/validate-catalog.mjs"));
    const bad = structuredClone(catalog);
    const sup = allNodes(bad.root).find((x) => x.id === "sync-supabase");
    delete sup.validationEvidence.automated.executed;
    writeFileSync(join(dir, "data/atlas_catalog.json"), JSON.stringify(bad, null, 2));
    const r = spawnSync(process.execPath, [join(dir, "scripts/validate-catalog.mjs")], { encoding: "utf8" });
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /executed debe ser true o false/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("atlas.js es JavaScript válido", () => {
  execFileSync(process.execPath, ["--check", join(root, "assets/atlas.js")]);
});

test("atlas.js no escribe datos con innerHTML (regla de CLAUDE.md)", () => {
  const js = read("assets/atlas.js");
  assert.equal((js.match(/innerHTML\s*=/g) || []).length, 0);
});

// ---------- Validación manual asistida ----------
const manualData = JSON.parse(read("data/atlas_validaciones_manuales.json"));

test("las tareas manuales pasan el generador (IDs, nodos, estados, fechas y origen)", () => {
  const r = spawnSync(process.execPath, [join(root, "scripts/build-manual-checklist.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test("ninguna tarea manual figura como aprobada sin fecha y origen del usuario", () => {
  for (const t of manualData.tasks) {
    if (t.status === "aprobada") {
      assert.ok(t.checkedAt, `${t.id} aprobada sin fecha`);
      assert.equal(t.origin, "validación manual del usuario", `${t.id} aprobada sin origen válido`);
    }
  }
});

test("cada tarea aprobada tiene fecha y origen de validación manual; las pendientes no los tienen", () => {
  const approved = manualData.tasks.filter((t) => t.status === "aprobada");
  for (const t of approved) {
    assert.ok(t.checkedAt, `${t.id} aprobada sin fecha`);
    assert.equal(t.origin, "validación manual del usuario", `${t.id} aprobada con origen no válido`);
  }
  for (const t of manualData.tasks.filter((x) => x.status === "pendiente")) {
    assert.equal(t.checkedAt, null, `${t.id} pendiente con fecha`);
    assert.equal(t.origin, null, `${t.id} pendiente con origen`);
  }
});

test("cada tarea manual apunta a un nodo existente o declara ser herramienta de Atlas", () => {
  const ids = new Set(allNodes().map((n) => n.id));
  for (const t of manualData.tasks) {
    if (t.nodeId === null) assert.equal(t.scope, "atlas", `${t.id} sin nodo debe declarar scope atlas`);
    else assert.ok(ids.has(t.nodeId), `${t.id} apunta a un nodo inexistente: ${t.nodeId}`);
  }
});

test("Supabase no genera tareas manuales (confirmado por el responsable)", () => {
  for (const t of manualData.tasks) assert.ok(!/supabase/i.test(t.nodeId || ""), `${t.id} es de Supabase`);
});

test("los documentos generados incluyen cada tarea y el checklist tiene casillas sin marcar", () => {
  const doc = read("docs/ATLAS_VALIDACIONES_MANUALES.md");
  const list = read("docs/ATLAS_CHECKLIST_MANUAL.md");
  for (const t of manualData.tasks) {
    assert.ok(doc.includes(`### ${t.id} ·`), `falta ${t.id} en ATLAS_VALIDACIONES_MANUALES.md`);
    assert.ok(list.includes(`## [${t.status === "aprobada" ? "x" : t.status === "fallida" ? "!" : " "}] ${t.id} ·`), `falta ${t.id} en el checklist`);
  }
  assert.ok(!/\[x\] Aprobada/.test(list), "el checklist no debe venir con «Aprobada» marcado");
});

test("el generador rechaza una tarea aprobada sin fecha ni origen (prueba negativa en copia)", () => {
  const dir = mkdtempSync(join(tmpdir(), "atlas-man-"));
  try {
    mkdirSync(join(dir, "data"));
    mkdirSync(join(dir, "scripts"));
    copyFileSync(join(root, "scripts/build-manual-checklist.mjs"), join(dir, "scripts/build-manual-checklist.mjs"));
    copyFileSync(join(root, "data/atlas_catalog.json"), join(dir, "data/atlas_catalog.json"));
    const bad = structuredClone(manualData);
    bad.tasks[0].status = "aprobada";
    writeFileSync(join(dir, "data/atlas_validaciones_manuales.json"), JSON.stringify(bad, null, 2));
    const r = spawnSync(process.execPath, [join(dir, "scripts/build-manual-checklist.mjs"), "--check"], { encoding: "utf8" });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /aprobada requiere checkedAt/);
    assert.match(r.stdout, /aprobada requiere origin/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Atlas carga las verificaciones manuales y las muestra en el resumen y en la ficha", () => {
  const js = read("assets/atlas.js");
  assert.match(js, /loadJson\("data\/atlas_validaciones_manuales\.json"\)/);
  assert.match(js, /section\("Verificaciones manuales", manualOverview\(\)\)/);
  assert.match(js, /const manual = manualTasks\(id\);/);
  assert.match(js, /pill--manual/);
});

// ---------- Panel del proyecto: modelo de datos ----------
const product = await import("../assets/product-model.mjs");
const problemsData = JSON.parse(read("data/atlas_problemas.json"));
const historyData = JSON.parse(read("data/atlas_historial.json"));

test("los indicadores suman 71 funcionalidades en implementación y en validación, por separado", () => {
  const d = product.dashboard({ catalog, manual: manualData, problems: problemsData, history: historyData, repo: null });
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(d.functionalities, 71);
  assert.equal(sum(d.implementation), 71);
  assert.equal(sum(d.validation), 71);
  assert.equal(d.manual.total, manualData.tasks.length);
  assert.equal(d.manual.pendiente + d.manual.aprobada + d.manual.fallida + d.manual.no_realizada, manualData.tasks.length);
});

test("las advertencias del catálogo calculadas en el panel coinciden con las del validador", () => {
  const d = product.dashboard({ catalog, manual: manualData, problems: problemsData, history: historyData, repo: null });
  const r = spawnSync(process.execPath, [join(root, "scripts/validate-catalog.mjs")], { encoding: "utf8" });
  const warns = ((r.stdout + r.stderr).match(/^\[warn\]/gm) || []).length;
  assert.equal(d.catalogWarnings, warns);
});

test("cada problema curado apunta a un nodo existente o a una herramienta de Atlas, y sus verificaciones existen", () => {
  const ids = new Set(allNodes().map((n) => n.id));
  const taskIds = new Set(manualData.tasks.map((t) => t.id));
  const seen = new Set();
  for (const p of problemsData.problems) {
    assert.ok(!seen.has(p.id), `${p.id} duplicado`);
    seen.add(p.id);
    if (p.nodeId !== null) assert.ok(ids.has(p.nodeId), `${p.id} apunta a un nodo inexistente: ${p.nodeId}`);
    for (const tid of p.manualTaskIds) assert.ok(taskIds.has(tid), `${p.id} referencia una verificación inexistente: ${tid}`);
    assert.ok(p.evidence.length > 0, `${p.id} sin evidencia`);
  }
});

test("el centro de problemas incluye los curados y los calculados, ordenados por severidad", () => {
  const c = product.problemCenter({ catalog, manual: manualData, problems: problemsData });
  const order = { alta: 0, media: 1, baja: 2 };
  for (let i = 1; i < c.items.length; i++) {
    assert.ok(order[c.items[i - 1].severity] <= order[c.items[i].severity], "orden por severidad incorrecto");
  }
  assert.equal(c.items.length, problemsData.problems.length + product.catalogWarnings(catalog).length);
});

test("los filtros de plataforma y de estado devuelven solo lo que corresponde", () => {
  const android = product.filterManual(manualData.tasks, { platform: "android" });
  assert.ok(android.every((t) => t.platform === "android"));
  const pendientes = product.filterManual(manualData.tasks, { status: "pendiente" });
  assert.equal(pendientes.length, manualData.tasks.filter((t) => t.status === "pendiente").length);
  const aprobadas = product.filterManual(manualData.tasks, { status: "aprobada" });
  assert.equal(aprobadas.length, manualData.tasks.filter((t) => t.status === "aprobada").length);
  assert.ok(aprobadas.every((t) => t.origin === "validación manual del usuario"), "toda aprobada debe tener origen manual");
  const pc = product.problemCenter({ catalog, manual: manualData, problems: problemsData });
  assert.ok(product.filterByPlatform(pc.items, "windows").every((p) => p.platform === "windows"));
});

test("las funcionalidades pendientes son las que no tienen implementación completa", () => {
  const pending = product.pendingFunctionalities(catalog);
  const expected = product.functionalities(catalog).filter((n) => n.implementation !== "completa").length;
  assert.equal(pending.length, expected);
  assert.ok(pending.every((p) => p.missing && p.missing.length > 0));
});

test("el historial va de la fecha más reciente a la más antigua y las entradas sin fecha quedan al final", () => {
  const h = product.historyEntries(historyData);
  const firstUndated = h.findIndex((e) => !e.date);
  const dated = h.filter((e) => e.date).map((e) => e.date);
  assert.deepEqual(dated, [...dated].sort().reverse());
  if (firstUndated >= 0) assert.ok(h.slice(firstUndated).every((e) => !e.date), "una entrada con fecha quedó después de una sin fecha");
  for (const e of historyData.entries) {
    if (e.date === null) assert.match(e.dateNote, /no registra fecha|sin fecha/i, `${e.id} sin fecha debe explicarlo`);
    for (const doc of e.docs) assert.ok(existsSync(join(root, doc)), `${e.id} apunta a un informe inexistente: ${doc}`);
  }
});

test("el Panel es el BUG TRACKER (vista independiente): HTML, montaje desde atlas.js y módulo propio", () => {
  const html = read("index.html");
  const js = read("assets/atlas.js");
  assert.match(html, /data-view="panel"/);
  assert.match(html, /id="product"/);
  assert.match(js, /import \{ mount as mountBugTracker \} from "\.\/control\.js";/);
  // Bugs es un panel dentro de la grilla de la vista «Panel», no la vista entera.
  assert.match(js, /\$\("product"\)\.replaceChildren\(bugsPanel\);/);
  assert.match(js, /mountBugTracker\(bugsPanel, \{/);
  assert.match(js, /setMode\(MQ\.phone\.matches \? "list" : "map"\);\n\}\n\ninit\(\);/, "la vista inicial es el mapa en escritorio y la lista en móvil");
  assert.match(read("assets/control.js"), /from "\.\/control-model\.mjs"/);
  assert.doesNotMatch(js, /control\.mount|refreshStatusText/, "no debe quedar código del panel anterior");
});

// ---------- Actualización incremental y evolución ----------
test("el registro de mediciones valida y es idempotente por fecha", () => {
  const r = spawnSync(process.execPath, [join(root, "scripts/record-atlas-snapshot.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const snaps = JSON.parse(read("data/atlas_snapshots.json")).snapshots;
  const dates = snaps.map((s) => s.date);
  assert.equal(new Set(dates).size, dates.length, "fechas repetidas");
  for (const s of snaps) {
    assert.equal(Object.values(s.implementation).reduce((a, b) => a + b, 0), s.functionalities);
    assert.equal(Object.values(s.validation).reduce((a, b) => a + b, 0), s.functionalities);
  }
});

test("la actualización incremental solo vuelve a leer archivos y pide recargar si cambia el catálogo", () => {
  const js = read("assets/atlas.js");
  assert.match(js, /const DATA_SOURCES = \{/);
  assert.match(js, /if \(text === state\.raw\[src\.path\]\) continue;/, "debe saltar los archivos sin cambios");
  assert.match(js, /if \(key === "catalog"\) \{[\s\S]*?needsReload\.push/, "el catálogo no debe reemplazarse en caliente");
  assert.match(js, /state\.raw\[path\] = text;/, "loadJson debe guardar el texto para comparar");
});

test("el Panel tiene encabezado BUGS, botón de reporte e importación", () => {
  const js = read("assets/atlas.js");
  const ctl = read("assets/control.js");
  assert.match(ctl, /"BUGS — SUELOSAR"/);
  assert.match(ctl, /"\+ Reportar bug"/);
  assert.match(ctl, /Importar archivo/);
  assert.match(js, /devices: \{ path: "data\/atlas_pruebas_dispositivo\.json"/);
  assert.match(js, /conflicts: \{ path: "data\/atlas_conflictos\.json"/);
});

// --- Pruebas en dispositivo físico (versión estable). Ver assets/device-runs-model.mjs.
const { validateDeviceRuns, latestResults } = await import("../assets/device-runs-model.mjs");
const devManual = JSON.parse(read("data/atlas_validaciones_manuales.json"));
const devData = JSON.parse(read("data/atlas_pruebas_dispositivo.json"));
const goodRun = () => ({
  id: "PR-001",
  checkId: "PF-001",
  packageId: "ar.com.suelosar",
  versionName: "1.8.1",
  versionCode: "35",
  deviceType: "Android físico",
  deviceModel: "Modelo de prueba",
  executedAt: "2026-12-17",
  result: "PASS",
  evidence: ["PF-001_antes.png", "PF-001_despues.png"],
  observations: "",
});
const withRuns = (...runs) => ({ ...devData, runs });

test("las verificaciones de dispositivo pasan el validador y apuntan a tareas MV de Android", () => {
  assert.deepEqual(validateDeviceRuns(devData, devManual), []);
  for (const c of devData.checks) assert.ok(devManual.tasks.some((t) => t.id === c.mvRef && t.platform === "android"), c.id);
});

test("sin resultados registrados no hay errores y todas las verificaciones quedan sin registrar", () => {
  assert.deepEqual(validateDeviceRuns(withRuns(), devManual), []);
  for (const v of latestResults(withRuns()).values()) assert.equal(v, null);
});

test("un resultado válido de la versión estable se acepta", () => {
  assert.deepEqual(validateDeviceRuns(withRuns(goodRun()), devManual), []);
});

test("un resultado del paquete beta se rechaza aunque diga PASS", () => {
  const run = { ...goodRun(), packageId: "ar.com.suelosar.beta", versionName: "1.8.1-beta" };
  const errors = validateDeviceRuns(withRuns(run), devManual);
  assert.ok(errors.some((e) => /no es la versión estable/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /beta o de QA/.test(e)), errors.join("\n"));
});

test("una versión con sufijo de beta o QA se rechaza aunque el paquete sea el estable", () => {
  const errors = validateDeviceRuns(withRuns({ ...goodRun(), versionName: "1.8.1-hosted-qa" }), devManual);
  assert.ok(errors.some((e) => /beta o de QA/.test(e)), errors.join("\n"));
});

test("un resultado sin versión exacta, sin modelo o sin evidencia se rechaza", () => {
  const errors = validateDeviceRuns(withRuns({ ...goodRun(), versionName: "", deviceModel: "", evidence: [] }), devManual);
  assert.ok(errors.some((e) => /versión exacta/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /modelo del celular/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /falta la evidencia/.test(e)), errors.join("\n"));
});

test("sin código de versión hay que explicar por qué", () => {
  const bad = validateDeviceRuns(withRuns({ ...goodRun(), versionCode: null }), devManual);
  assert.ok(bad.some((e) => /versionCodeNote/.test(e)), bad.join("\n"));
  const ok = validateDeviceRuns(withRuns({ ...goodRun(), versionCode: null, versionCodeNote: "no aparece en Información de la app" }), devManual);
  assert.deepEqual(ok, []);
});

test("un FAIL exige observaciones, y el resultado debe ser PASS o FAIL", () => {
  const fail = validateDeviceRuns(withRuns({ ...goodRun(), result: "FAIL", observations: "" }), devManual);
  assert.ok(fail.some((e) => /FAIL requiere observaciones/.test(e)), fail.join("\n"));
  const other = validateDeviceRuns(withRuns({ ...goodRun(), result: "aprobada" }), devManual);
  assert.ok(other.some((e) => /PASS o FAIL/.test(e)), other.join("\n"));
});

test("un resultado para una verificación inexistente o con fecha inválida se rechaza", () => {
  const errors = validateDeviceRuns(withRuns({ ...goodRun(), checkId: "PF-099", executedAt: "17/12/2026" }), devManual);
  assert.ok(errors.some((e) => /checkId "PF-099" no existe/.test(e)), errors.join("\n"));
  assert.ok(errors.some((e) => /AAAA-MM-DD/.test(e)), errors.join("\n"));
});

test("un resultado PASS no cambia el estado de ninguna tarea MV", () => {
  const before = JSON.stringify(devManual.tasks.map((t) => t.status));
  validateDeviceRuns(withRuns(goodRun()), devManual);
  latestResults(withRuns(goodRun()));
  assert.equal(JSON.stringify(devManual.tasks.map((t) => t.status)), before);
});

test("el generador de dispositivo pasa en modo --check y el documento lo declara separado de la beta", () => {
  const r = spawnSync(process.execPath, [join(root, "scripts/build-device-runs.mjs"), "--check"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const doc = read("docs/ATLAS_PRUEBAS_DISPOSITIVO_FISICO.md");
  assert.match(doc, /No se mezclan con la beta/);
  assert.match(doc, /ar\.com\.suelosar\.beta/);
});

test("un resultado del asistente (adb) exige evidencia de captura o adb, y executedBy inválido se rechaza", () => {
  const sinEvidencia = validateDeviceRuns(withRuns({ ...goodRun(), executedBy: "asistente (adb)", evidence: ["confirmación verbal"] }), devManual);
  assert.ok(sinEvidencia.some((e) => /requiere evidencia con capturas o salida de adb/.test(e)), sinEvidencia.join("\n"));
  const conCaptura = validateDeviceRuns(withRuns({ ...goodRun(), executedBy: "asistente (adb)", evidence: ["PF-002_despues.png"] }), devManual);
  assert.deepEqual(conCaptura, []);
  const invalido = validateDeviceRuns(withRuns({ ...goodRun(), executedBy: "yo" }), devManual);
  assert.ok(invalido.some((e) => /executedBy debe ser/.test(e)), invalido.join("\n"));
});
