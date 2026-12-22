// Monitor local de SuelosAR. Las pruebas de integración crean un repositorio Git TEMPORAL con la
// forma de SuelosAR (pubspec "suelosar" y remoto eljerexd/suelosar). Nunca tocan el repositorio real.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import http from "node:http";
import net from "node:net";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as scan from "../assets/local-scan.js";
import * as M from "../assets/monitor-model.mjs";

const ATLAS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogo = JSON.parse(await fs.readFile(path.join(ATLAS, "data", "atlas_catalog.json"), "utf8"));
const nodos = [];
(function walk(n) { if (n) { nodos.push(n); (n.children || []).forEach(walk); } })(catalogo.root);

// ---------- Unitarias del modelo (datos ficticios, sin disco) ----------
test("agrupación por carpeta: lib/módulo/sub, y raíz", () => {
  assert.equal(M.groupKey("lib/gis/engine/soil.dart"), "lib/gis/engine");
  assert.equal(M.groupKey("lib/gis/map.dart"), "lib/gis");
  assert.equal(M.groupKey("android/app/x.kt"), "android/app");
  assert.equal(M.groupKey("pubspec.yaml"), "raíz");
});

test("relación con el catálogo: ampliación si un nodo ya lista la ruta", () => {
  const nodo = { id: "gis-x", title: "GIS", paths: ["lib/gis/map.dart"] };
  const r = M.relacionarConCatalogo("lib/gis", ["lib/gis/map.dart", "lib/gis/x.dart"], [nodo], []);
  assert.equal(r.relacion, "AMPLIACION");
  assert.deepEqual(r.nodos, ["gis-x"]);
});

test("relación con el catálogo: posible nodo existente por nombre, sin inventar", () => {
  const nodo = { id: "cartas", title: "Cartas de suelo", paths: [] };
  const r = M.relacionarConCatalogo("lib/cartas/visor", ["lib/cartas/visor/a.dart", "lib/cartas/visor/b.dart"], [nodo], []);
  assert.equal(r.relacion, "POSIBLE_EXISTENTE");
});

test("relación con el catálogo: tecnología independiente solo con clase de servicio y varios archivos", () => {
  const r = M.relacionarConCatalogo("lib/gis/motor", ["lib/gis/motor/a.dart", "lib/gis/motor/b.dart", "lib/gis/motor/c.dart"], [], ["SoilEngine"]);
  assert.equal(r.relacion, "INDEPENDIENTE");
});

test("relación con el catálogo: con poca información queda como desconocido", () => {
  const r = M.relacionarConCatalogo("lib/rara", ["lib/rara/a.dart"], [], []);
  assert.equal(r.relacion, "DESCONOCIDO");
});

test("decisiones: aceptar → PROPUESTA, descartar oculta, incorporar solo desde PROPUESTA, VALIDADO no se asigna", () => {
  let d = M.aplicarDecision({}, "motor", "aceptar", "2026-12-17T00:00:00Z");
  assert.equal(d.motor.estado, "PROPUESTA");
  d = M.aplicarDecision(d, "motor", "incorporado");
  assert.equal(d.motor.estado, "INCORPORADO");
  assert.throws(() => M.aplicarDecision({}, "otro", "incorporado"), /propuesta aceptada/);
  assert.throws(() => M.aplicarDecision({}, "otro", "validado"), /Acción desconocida/);
  assert.equal(M.aplicarDecision({}, "otro", "descartar").otro.estado, "DESCARTADO");
});

test("sin decisión, un hallazgo queda con su estado automático (nunca VALIDADO)", () => {
  const scanFicticio = {
    scannedAt: "x", repo: { branch: "beta", headSha: "a".repeat(40) },
    git: { changes: [
      { path: "lib/motor/a_engine.dart", kind: "nuevo" }, { path: "lib/motor/b_cache.dart", kind: "nuevo" },
    ] },
    code: { files: {
      "lib/motor/a_engine.dart": { kind: "dart", module: "lib/motor", platform: "compartido", imports: [], externals: [], declarations: ["SoilEngine"], services: ["SoilEngine"], lines: 40 },
      "lib/motor/b_cache.dart": { kind: "dart", module: "lib/motor", platform: "compartido", imports: [], externals: [], declarations: ["SoilCache"], services: [], lines: 20 },
    }, summary: { edges: [], externals: [] } },
  };
  const h = M.construirHallazgos({ scan: scanFicticio, prev: null, catalogo, decisiones: {} });
  assert.equal(h.tecnologias.length, 1);
  assert.equal(h.tecnologias[0].estadoAutomatico, "IDENTIFICADO");
  assert.equal(h.tecnologias[0].nombreSugerido, "Soil Engine");
  assert.ok(!h.tecnologias.some((t) => t.estado === "VALIDADO"));
  assert.equal(h.tecnologias[0].propuesta.estadoSugerido, "INVESTIGAR");
});

test("un grupo con un solo archivo de código nuevo no es tecnología", () => {
  const s = { git: { changes: [{ path: "lib/x/a.dart", kind: "nuevo" }] }, code: { files: { "lib/x/a.dart": { kind: "dart", module: "lib/x", platform: "compartido", imports: [], declarations: [], services: [] } }, summary: {} } };
  assert.equal(M.construirHallazgos({ scan: s, prev: null, catalogo, decisiones: {} }).tecnologias.length, 0);
});

// ---------- Integración con un repositorio Git temporal ----------
let tmp, repo, estadoDir;
const sh = (args, cwd = repo) => execFileSync("git", args, { cwd, stdio: ["ignore", "pipe", "ignore"] }).toString();
const escribir = async (rel, texto) => {
  const p = path.join(repo, ...rel.split("/"));
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, texto);
};
const adaptador = () => scan.nodeAdapter(fs, path, crypto, repo);

// Huella de todo el repositorio de prueba (tamaño, fecha y contenido de los archivos, incluido .git).
async function huella(dir = repo) {
  const salida = [];
  async function recorre(d) {
    for (const e of await fs.readdir(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) await recorre(p);
      else {
        const st = await fs.stat(p);
        const data = await fs.readFile(p);
        salida.push(`${path.relative(dir, p)}|${st.size}|${Math.floor(st.mtimeMs)}|${crypto.createHash("sha1").update(data).digest("hex")}`);
      }
    }
  }
  await recorre(dir);
  return salida.sort().join("\n");
}

before(async () => {
  tmp = await fs.mkdtemp(path.join(os.tmpdir(), "monitor-prueba-"));
  repo = path.join(tmp, "suelosar");
  estadoDir = path.join(tmp, "estado");
  await fs.mkdir(repo);
  sh(["init", "-q", "-b", "beta"]);
  sh(["config", "user.name", "prueba"]);
  sh(["config", "user.email", "prueba@example.invalid"]);
  sh(["remote", "add", "origin", "https://github.com/eljerexd/suelosar.git"]);
  await escribir("pubspec.yaml", "name: suelosar\nversion: 1.0.0+1\ndependencies:\n  http: ^1.0.0\n");
  await escribir("lib/core/base.dart", "class BaseWidget {}\n");
  await escribir("lib/core/viejo.dart", "class Viejo {}\n");
  await escribir("docs/README.md", "# Documentación\n");
  await escribir(".gitignore", "build/\n");
  sh(["add", "-A"]);
  sh(["commit", "-q", "-m", "inicial"]);
});

after(async () => {
  await fs.rm(tmp, { recursive: true, force: true });
});

test("los cambios sin commit se detectan: nuevo, modificado y eliminado", async () => {
  const base = await scan.scanRepository(adaptador(), { full: true });
  const h0 = M.construirHallazgos({ scan: base, prev: null, catalogo, decisiones: {} });
  assert.equal(h0.lineaBase, true, "el primer análisis es la línea base");
  assert.equal(h0.repo.rama, "beta");

  await escribir("lib/core/nuevo.dart", "class NuevoServicio {}\n");          // nuevo
  await escribir("lib/core/base.dart", "class BaseWidget { int x = 1; }\n");  // modificado
  await fs.rm(path.join(repo, "lib", "core", "viejo.dart"));                  // eliminado

  const s = await scan.scanRepository(adaptador(), { prev: base });
  const h = M.construirHallazgos({ scan: s, prev: base, catalogo, decisiones: {} });
  assert.ok(h.cambios.gitSinCommit.nuevos.includes("lib/core/nuevo.dart"), "nuevo detectado");
  assert.ok(h.cambios.gitSinCommit.modificados.includes("lib/core/base.dart"), "modificado detectado");
  assert.ok(h.cambios.gitSinCommit.eliminados.includes("lib/core/viejo.dart"), "eliminado detectado");
  assert.ok(h.cambios.desdeUltimoAnalisis.nuevos.includes("lib/core/nuevo.dart"));
  assert.ok(h.cambios.desdeUltimoAnalisis.modificados.includes("lib/core/base.dart"));
  assert.ok(h.cambios.desdeUltimoAnalisis.eliminados.includes("lib/core/viejo.dart"));
  assert.equal(h.lineaBase, false);
  // Sin commit: nada de esto está en el historial de Git.
  assert.equal(sh(["status", "--porcelain"]).trim().split("\n").length >= 3, true);
});

test("agrupa un motor nuevo y lo identifica con sus tests y su documentación", async () => {
  await escribir("lib/gis/analisis/motor_suelos.dart", "import 'cache_suelos.dart';\nclass SoilAnalysisEngine {\n  final SoilCache cache = SoilCache();\n}\n");
  await escribir("lib/gis/analisis/cache_suelos.dart", "class SoilCache {}\n");
  await escribir("test/gis/analisis_test.dart", "import 'package:suelosar/gis/analisis/motor_suelos.dart';\nvoid main() {\n  test('motor', () {});\n  test('cache', () {});\n}\n");
  await escribir("docs/ANALISIS_SUELOS.md", "# Análisis de suelos\n");
  const s = await scan.scanRepository(adaptador(), { full: true });
  const h = M.construirHallazgos({ scan: s, prev: null, catalogo, decisiones: {} });
  const t = h.tecnologias.find((x) => x.carpeta === "lib/gis/analisis");
  assert.ok(t, "se identifica el grupo lib/gis/analisis");
  assert.equal(t.estado, "IDENTIFICADO");
  assert.equal(t.archivos.length, 2);
  assert.ok(t.tests.includes("test/gis/analisis_test.dart"), "el test se asocia por import");
  assert.ok(t.docs.includes("docs/ANALISIS_SUELOS.md"), "la documentación se asocia por nombre");
  assert.equal(t.nombreSugerido, "Soil Analysis Engine");
  // «análisis» coincide con el nodo existente «Análisis de lotes»: se marca para revisar, no se asume independiente.
  assert.equal(t.catalogo.relacion, "POSIBLE_EXISTENTE");
  assert.deepEqual(t.catalogo.nodos, ["gis-lotes"]);
  assert.ok(!h.tecnologias.some((x) => x.estado === "VALIDADO"));
});

test("protege los archivos sensibles: no se leen ni aparecen en el resultado", async () => {
  await escribir("android/key.properties", "storePassword=SECRETO_NO_DEBE_VERSE\n");
  await escribir("android/app/google-services.json", "{\"api_key\":\"SECRETO_NO_DEBE_VERSE\"}\n");
  const s = await scan.scanRepository(adaptador(), { full: true });
  const h = M.construirHallazgos({ scan: s, prev: null, catalogo, decisiones: {} });
  const serial = JSON.stringify({ s, h });
  assert.ok(!serial.includes("SECRETO_NO_DEBE_VERSE"), "el contenido sensible no aparece");
  assert.ok(s.excluded.sensitiveUntracked >= 1, "se cuentan, sin mostrar nombres");
  assert.ok(!h.cambios.gitSinCommit.nuevos.some((p) => p.includes("key.properties") || p.includes("google-services")));
});

test("el análisis no escribe en el repositorio", async () => {
  const antes = await huella();
  await scan.scanRepository(adaptador(), { full: true });
  assert.equal(await huella(), antes);
});

// ---------- Servicio HTTP real (scripts/monitor-local.mjs) ----------
async function puertoLibre() {
  return new Promise((ok) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => ok(p)); }); });
}

function arrancar(puerto, estado) {
  const proc = spawn(process.execPath, [path.join(ATLAS, "scripts", "monitor-local.mjs"), "--repo", repo, "--puerto", String(puerto), "--estado", estado], { stdio: ["ignore", "pipe", "pipe"] });
  return new Promise((ok, mal) => {
    let log = "";
    const alSalir = setTimeout(() => mal(new Error("el servicio no arrancó: " + log)), 8000);
    proc.stdout.on("data", (d) => { log += d; if (log.includes("Monitor local de SuelosAR")) { clearTimeout(alSalir); ok(proc); } });
    proc.stderr.on("data", (d) => { log += d; });
    proc.on("exit", (c) => { clearTimeout(alSalir); mal(new Error(`salió con ${c}: ${log}`)); });
  });
}

// Petición cruda para poder fijar Host y Origin.
function pedir(puerto, metodo, ruta, { cuerpo, host, origen } = {}) {
  return new Promise((ok, mal) => {
    const datos = cuerpo ? JSON.stringify(cuerpo) : null;
    const cabeceras = { ...(host ? { Host: host } : {}), ...(origen ? { Origin: origen } : {}), ...(datos ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(datos) } : {}) };
    const req = http.request({ host: "127.0.0.1", port: puerto, method: metodo, path: ruta, headers: cabeceras }, (res) => {
      let t = ""; res.on("data", (d) => (t += d)); res.on("end", () => ok({ codigo: res.statusCode, cabeceras: res.headers, cuerpo: t ? JSON.parse(t) : null, crudo: t }));
    });
    req.on("error", mal);
    if (datos) req.write(datos);
    req.end();
  });
}

test("servicio: solo localhost, CORS solo para Atlas, sin rutas absolutas en las respuestas", async () => {
  const puerto = await puertoLibre();
  const estado = path.join(tmp, "estado-http");
  const proc = await arrancar(puerto, estado);
  try {
    const ok = await pedir(puerto, "GET", "/api/estado", { host: `127.0.0.1:${puerto}`, origen: "http://localhost:4173" });
    assert.equal(ok.codigo, 200);
    assert.equal(ok.cabeceras["access-control-allow-origin"], "http://localhost:4173");
    assert.equal(ok.cuerpo.repo, "SuelosAR");
    assert.ok(!ok.crudo.includes(repo), "no expone la ruta local");
    assert.ok(!ok.crudo.includes(os.homedir()), "no expone la carpeta de usuario");

    const hostMalo = await pedir(puerto, "GET", "/api/estado", { host: "evil.example" });
    assert.equal(hostMalo.codigo, 403, "rechaza otro Host");
    const origenMalo = await pedir(puerto, "GET", "/api/estado", { host: `127.0.0.1:${puerto}`, origen: "https://evil.example" });
    assert.equal(origenMalo.codigo, 403, "rechaza otro origen");
    assert.equal(origenMalo.cabeceras["access-control-allow-origin"], undefined);
  } finally {
    proc.kill();
  }
});

test("servicio: análisis, monitor con agrupación, decisiones y evidencia", async () => {
  const puerto = await puertoLibre();
  const estado = path.join(tmp, "estado-flujo");
  const H = { host: `127.0.0.1:${puerto}`, origen: "http://localhost:4173" };
  const proc = await arrancar(puerto, estado);
  try {
    const a1 = await pedir(puerto, "POST", "/api/analizar?completo=1", H);
    assert.equal(a1.codigo, 200);
    assert.equal(a1.cuerpo.lineaBase, true);

    await escribir("lib/gis/nuevo_motor/uno.dart", "class MotorUnoService {}\n");
    await escribir("lib/gis/nuevo_motor/dos.dart", "class MotorDosRepository {}\n");
    const a2 = await pedir(puerto, "POST", "/api/analizar", H);
    assert.equal(a2.codigo, 200, JSON.stringify(a2.cuerpo));
    assert.ok(a2.cuerpo.cambios.gitSinCommit.nuevos.includes("lib/gis/nuevo_motor/uno.dart"));
    const id = a2.cuerpo.tecnologias.find((t) => t.carpeta === "lib/gis/nuevo_motor").id;
    assert.ok(id, "el motor nuevo aparece como tecnología");

    const ev = await pedir(puerto, "GET", `/api/evidencia?id=${id}`, H);
    assert.equal(ev.codigo, 200);
    assert.equal(ev.cuerpo.archivos.length, 2);
    assert.ok(!ev.crudo.includes("class MotorUnoService"), "la evidencia no muestra contenido de código");

    // Monitor automático: ráfaga de escrituras del mismo archivo → un solo análisis automático.
    await pedir(puerto, "POST", "/api/monitor", { ...H, cuerpo: { activo: true } });
    const antes = (await pedir(puerto, "GET", "/api/estado", H)).cuerpo.analisis;
    for (let i = 0; i < 6; i++) { await escribir("lib/gis/nuevo_motor/uno.dart", `class MotorUnoService { int v = ${i}; }\n`); await new Promise((r) => setTimeout(r, 120)); }
    await new Promise((r) => setTimeout(r, 9000));
    const despues = (await pedir(puerto, "GET", "/api/estado", H)).cuerpo;
    assert.equal(despues.analisis - antes, 1, "las escrituras seguidas generan un solo análisis");
    assert.equal(despues.monitorActivo, true);
    await pedir(puerto, "POST", "/api/monitor", { ...H, cuerpo: { activo: false } });

    // Decisiones: solo cambian el estado del hallazgo.
    const acep = await pedir(puerto, "POST", "/api/decision", { ...H, cuerpo: { id, accion: "aceptar" } });
    assert.equal(acep.cuerpo.tecnologias.find((t) => t.id === id).estado, "PROPUESTA");
    assert.equal(acep.cuerpo.propuestas.length, 1);
    const inc = await pedir(puerto, "POST", "/api/decision", { ...H, cuerpo: { id, accion: "incorporado" } });
    assert.equal(inc.cuerpo.tecnologias.find((t) => t.id === id).estado, "INCORPORADO");
    const valid = await pedir(puerto, "POST", "/api/decision", { ...H, cuerpo: { id, accion: "validado" } });
    assert.equal(valid.codigo, 400, "VALIDADO no se puede asignar desde el monitor");

    // Reinicio: el análisis y las decisiones sobreviven.
    proc.kill();
    await new Promise((r) => setTimeout(r, 500));
    const proc2 = await arrancar(puerto, estado);
    try {
      const tras = await pedir(puerto, "GET", "/api/hallazgos", H);
      assert.equal(tras.cuerpo.tecnologias.find((t) => t.id === id).estado, "INCORPORADO", "la decisión sobrevive al reinicio");
      const est = await pedir(puerto, "GET", "/api/estado", H);
      assert.ok(est.cuerpo.ultimoAnalisis, "el último análisis sobrevive al reinicio");
    } finally { proc2.kill(); }
  } finally {
    try { proc.kill(); } catch { /* ya detenido */ }
  }
  // El estado privado vive fuera del repositorio y no contiene el secreto de prueba.
  const crudo = await fs.readFile(path.join(tmp, "estado-flujo", "estado.json"), "utf8");
  assert.ok(!crudo.includes("SECRETO_NO_DEBE_VERSE"));
  assert.ok(!crudo.includes(repo.replace(/\\/g, "\\\\")), "el estado no guarda la ruta local");
});

test("servicio: no escribe en el repositorio durante el análisis", async () => {
  const puerto = await puertoLibre();
  const antes = await huella();
  const proc = await arrancar(puerto, path.join(tmp, "estado-solo-lectura"));
  try {
    await pedir(puerto, "POST", "/api/analizar?completo=1", { host: `127.0.0.1:${puerto}` });
    await pedir(puerto, "POST", "/api/analizar", { host: `127.0.0.1:${puerto}` });
  } finally { proc.kill(); }
  assert.equal(await huella(), antes);
});

test("servicio: /api/detener responde y el proceso termina; no queda duplicado", async () => {
  const puerto = await puertoLibre();
  const proc = await arrancar(puerto, path.join(tmp, "estado-detener"));
  const salida = new Promise((ok) => proc.on("exit", ok));
  const r = await pedir(puerto, "POST", "/api/detener", { host: `127.0.0.1:${puerto}`, origen: "http://localhost:4173", cuerpo: {} });
  assert.equal(r.codigo, 200);
  assert.equal(r.cuerpo.detenido, true);
  assert.equal(await salida !== undefined, true);
  await new Promise((r2) => setTimeout(r2, 300));
  await assert.rejects(pedir(puerto, "GET", "/api/estado", { host: `127.0.0.1:${puerto}` }));
});

// ---------- Lo que está en el equipo y todavía no en GitHub ----------

test("el lector abarca pruebas, herramientas y documentación, y deja fuera secretos", () => {
  for (const p of ["knowledge/gis/x.md", "integration_test/a_test.dart", "tool/a.dart", "docker/build.sh", "supabase/migrations/1.sql", "scripts/a.ps1", "CLAUDE.md"]) {
    assert.ok(scan.inScope(p), p);
  }
  assert.equal(scan.inScope("supabase/.temp/pooler-url"), false);
  assert.equal(scan.inScope("keys/x.txt"), false);
  assert.equal(scan.canRead("supabase/.env", { size: 10 }), false);
  assert.equal(scan.canRead("scripts/supabase.env.json", { size: 10 }), false);
});

test("parsearLog separa commits y archivos", () => {
  const salida = "\x01abc1234\t2026-12-21T10:00:00-03:00\tfeat: algo\n\nM\tlib/a.dart\nA\tlib/b.dart\n\x01def5678\t2026-12-20T10:00:00-03:00\tmerge\n";
  const commits = M.parsearLog(salida);
  assert.deepEqual(commits.map((c) => [c.hash, c.asunto, c.archivos]), [["abc1234", "feat: algo", ["lib/a.dart", "lib/b.dart"]], ["def5678", "merge", []]]);
  assert.deepEqual(M.parsearLog(""), []);
});

test("resumenLocal atribuye los cambios a sus tarjetas sin mostrar archivos sensibles ni cambiar estados", () => {
  const catalogo = { root: { id: "raiz", title: "R", paths: ["lib/gis/a.dart"], children: [
    { id: "gis", title: "GIS", status: "PARCIAL", paths: ["lib/gis"], children: [{ id: "visor", title: "Visor", paths: ["lib/gis/visor.dart", "pubspec.yaml"] }] },
    { id: "amplio", title: "Amplio", paths: ["lib", "docs"] },
    { id: "prov-x", title: "X", paths: [] },
  ] } };
  const provincias = [{ slug: "san_luis", nodo: "prov-x", componentes: [{ rol: "cobertura", evidencia: ["lib/gis/mapa.dart"] }] }];
  const escaneo = { scannedAt: "t", repo: { branch: "beta" }, git: { changes: [{ path: "pubspec.yaml" }, { path: "lib/gis/visor.dart" }, { path: "android/key.properties" }] } };
  const commits = [{ hash: "a", fecha: "f", asunto: "s", archivos: ["assets/maps/san_luis_soil_polygons.pmtiles", "lib/gis/mapa.dart", "docs/nuevo.md", ".vscode/supabase.env.json"] }];
  const copia = JSON.stringify(catalogo);
  const r = M.resumenLocal({ scan: escaneo, commits, catalogo, provincias });
  assert.equal(r.porNodo.raiz, undefined, "el nodo central no lleva marca");
  assert.equal(r.porNodo.amplio, undefined, "una carpeta de un solo nivel no atribuye cambios");
  assert.deepEqual(r.porNodo.visor.sinCommit.archivos, ["lib/gis/visor.dart"], "pubspec.yaml no atribuye");
  assert.equal(r.porNodo.gis.sinPublicar.total, 1);
  assert.deepEqual(r.porNodo["prov-x"].sinPublicar.archivos, ["assets/maps/san_luis_soil_polygons.pmtiles", "lib/gis/mapa.dart"]);
  assert.equal(r.archivosSinCommit, 2);
  assert.equal(r.archivosSinPublicar, 3);
  assert.equal(r.sinTarjeta.total, 2);
  assert.ok(!JSON.stringify(r).includes("key.properties") && !JSON.stringify(r).includes("supabase.env"));
  assert.equal(JSON.stringify(catalogo), copia);
});

test("resumenLocal distingue «no hay commits pendientes» de «no se pudo consultar Git»", () => {
  const base = { scan: { repo: {}, git: { changes: [] } }, catalogo: { root: { id: "r", children: [] } } };
  assert.deepEqual(M.resumenLocal({ ...base, commits: [] }).commits, []);
  assert.equal(M.resumenLocal({ ...base, commits: null }).commits, null);
});
