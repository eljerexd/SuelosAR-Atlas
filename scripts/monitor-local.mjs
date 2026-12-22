// Monitor local de SuelosAR: servicio de solo lectura para que Atlas analice el proyecto del equipo.
//
// Uso (desde la carpeta de Atlas):
//   node scripts/monitor-local.mjs --repo <ruta-a-SuelosAR> [--puerto 4180]
//   node scripts/monitor-local.mjs --detener            (detiene el servicio que está corriendo)
// También puede indicarse la ruta en la variable de entorno SUELOSAR_REPO.
//
// Garantías:
// - Escucha solo en 127.0.0.1 y rechaza cualquier encabezado Host que no sea localhost.
// - CORS solo para los orígenes de Atlas (por defecto localhost:4173 y 127.0.0.1:4173).
// - No escribe en el repositorio de SuelosAR. Lee con el lector de assets/local-scan.js.
// - Los resultados privados (metadatos, sin contenido de archivos) van a una carpeta de usuario
//   fuera de Git: por defecto %USERPROFILE%\.suelosatlas-monitor (o --estado <ruta>).
// - No envía nada a Internet ni a servicios de terceros.
import http from "node:http";
import { promises as fs, watch as fsWatch } from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import * as scan from "../assets/local-scan.js";
import * as model from "../assets/monitor-model.mjs";

const ATLAS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (nombre, pordefecto = null) => {
  const i = args.indexOf(nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : pordefecto;
};

const STATE_DIR = path.resolve(opt("--estado", path.join(os.homedir(), ".suelosatlas-monitor")));
const PID_FILE = path.join(STATE_DIR, "monitor.pid");
const STATE_FILE = path.join(STATE_DIR, "estado.json");
const PUERTO = Number(opt("--puerto", process.env.MONITOR_PUERTO || 4180));
const ORIGENES = new Set([`http://localhost:${opt("--atlas-puerto", 4173)}`, `http://127.0.0.1:${opt("--atlas-puerto", 4173)}`]);

// Detener un servicio en curso (lee el PID guardado fuera del repositorio).
if (args.includes("--detener")) {
  try {
    const pid = Number((await fs.readFile(PID_FILE, "utf8")).trim());
    process.kill(pid);
    await fs.rm(PID_FILE, { force: true });
    console.log(`Monitor local detenido (pid ${pid}).`);
  } catch {
    console.log("No hay un monitor local en ejecución.");
  }
  process.exit(0);
}

const REPO = path.resolve(opt("--repo", process.env.SUELOSAR_REPO || ""));
if (!opt("--repo", process.env.SUELOSAR_REPO)) {
  console.error("Falta --repo <ruta-a-SuelosAR> (o la variable SUELOSAR_REPO).");
  process.exit(2);
}

const adapter = scan.nodeAdapter(fs, path, crypto, REPO);
// Se releen en cada análisis: así los cambios del catálogo valen sin reiniciar el servicio.
const leerDatos = async (nombre) => JSON.parse(await fs.readFile(path.join(ATLAS_DIR, "data", nombre), "utf8"));
await leerDatos("atlas_catalog.json");

// Commits de la rama actual que no están en ninguna rama de origin. Solo lectura: sin candados,
// sin fsmonitor y sin programas externos de diff. No consulta la red (usa lo último que trajo Git).
function commitsSinPublicar() {
  const args = ["--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "core.quotepath=false", "-C", REPO,
    "log", "HEAD", "--not", "--remotes=origin", "--name-status", "--no-renames", "--no-ext-diff", "--no-textconv",
    "--format=%x01%h%x09%cI%x09%s", "-n", "100"];
  return new Promise((resolve) => {
    execFile("git", args, { maxBuffer: 8e6, windowsHide: true, timeout: 20000 }, (error, salida) => resolve(error ? null : model.parsearLog(salida)));
  });
}

// ---------- Estado persistente (fuera del repositorio) ----------
let estado = { ultimo: null, hallazgos: null, local: null, decisiones: {}, monitorActivo: false, ultimoAnalisis: null, analisis: 0 };
try {
  estado = { ...estado, ...JSON.parse(await fs.readFile(STATE_FILE, "utf8")) };
} catch { /* primera vez */ }

async function guardar() {
  await fs.mkdir(STATE_DIR, { recursive: true });
  const tmp = STATE_FILE + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(estado));
  await fs.rename(tmp, STATE_FILE);
}

// ---------- Análisis (uno a la vez) ----------
let enCurso = null;

async function analizar({ completo = false } = {}) {
  if (enCurso) return enCurso;
  enCurso = (async () => {
    // Si cambió lo que se lee, el análisis anterior no sirve para comparar: se toma una referencia nueva.
    const anterior = estado.ultimo?.version === scan.SCAN_VERSION ? estado.ultimo : null;
    const [catalogo, conocimiento] = await Promise.all([leerDatos("atlas_catalog.json"), leerDatos("atlas_arquitectura.json")]);
    const resultado = await scan.scanRepository(adapter, { prev: completo ? null : anterior, full: completo });
    estado.ultimo = resultado;
    estado.hallazgos = model.construirHallazgos({ scan: resultado, prev: anterior, catalogo, decisiones: estado.decisiones, conocimiento });
    estado.local = model.resumenLocal({ scan: resultado, commits: await commitsSinPublicar(), catalogo, provincias: estado.hallazgos.integracionesProvinciales });
    estado.ultimoAnalisis = new Date().toISOString();
    estado.analisis = (estado.analisis || 0) + 1;
    await guardar();
    return estado.hallazgos;
  })().finally(() => { enCurso = null; });
  return enCurso;
}


// ---------- Monitor automático (observa, agrupa y limita) ----------
const ESPERA_MS = 5000;       // los cambios seguidos de un mismo archivo se agrupan
const MIN_INTERVALO_MS = 60000; // como mucho un análisis automático por minuto
let temporizador = null;
let ultimoAuto = 0;
let watcher = null;

function relevante(nombre) {
  if (!nombre) return false;
  const rel = nombre.replace(/\\/g, "/");
  if (rel === ".git/index" || rel === ".git/HEAD" || rel.startsWith(".git/refs/")) return true;
  if (rel.startsWith(".git/")) return false;
  return scan.inScope(rel);
}

function programarAuto() {
  if (!estado.monitorActivo) return;
  clearTimeout(temporizador);
  temporizador = setTimeout(async () => {
    const espera = Math.max(0, MIN_INTERVALO_MS - (Date.now() - ultimoAuto));
    if (espera > 0) { setTimeout(() => programarAuto(), espera); return; }
    ultimoAuto = Date.now();
    try {
      const h = await analizar();
      const g = h.cambios.gitSinCommit;
      console.log(`[${new Date().toLocaleTimeString("es-AR")}] Análisis automático: ${g.nuevos.length} nuevo(s), ${g.modificados.length} modificado(s), ${g.eliminados.length} eliminado(s) sin commit; tecnologías candidatas: ${h.tecnologias.length}.`);
    } catch (e) { console.error("Análisis automático falló:", e.message); }
  }, ESPERA_MS);
}

function activarWatcher() {
  if (watcher) return;
  try {
    watcher = fsWatch(REPO, { recursive: true }, (_evento, nombre) => {
      if (relevante(nombre)) programarAuto();
    });
    watcher.on("error", (e) => console.error("Vigilancia interrumpida:", e.message));
    console.log("Monitor automático: vigilando el proyecto (análisis tras 5 s de pausa, como mucho uno por minuto).");
  } catch (e) {
    console.error("No se pudo vigilar el repositorio:", e.message);
  }
}
function desactivarWatcher() {
  clearTimeout(temporizador);
  watcher?.close();
  watcher = null;
}

// ---------- HTTP (solo localhost) ----------
const cabeceras = (origen) => {
  const h = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (origen && ORIGENES.has(origen)) {
    h["Access-Control-Allow-Origin"] = origen;
    h["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
    h["Vary"] = "Origin";
  }
  return h;
};
const enviar = (res, codigo, cuerpo, origen) => { res.writeHead(codigo, cabeceras(origen)); res.end(JSON.stringify(cuerpo)); };
const hostOk = (host) => host === `127.0.0.1:${PUERTO}` || host === `localhost:${PUERTO}`;

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let datos = "";
    req.on("data", (c) => { datos += c; if (datos.length > 4096) { reject(new Error("Demasiados datos")); req.destroy(); } });
    req.on("end", () => { try { resolve(datos ? JSON.parse(datos) : {}); } catch { reject(new Error("JSON no válido")); } });
  });
}

function estadoPublico() {
  const h = estado.hallazgos;
  return {
    conectado: true,
    repo: "SuelosAR",
    rama: h?.repo?.rama ?? null,
    head: h?.repo?.head ?? null,
    version: h?.repo?.version ?? null,
    monitorActivo: estado.monitorActivo,
    analizando: !!enCurso,
    ultimoAnalisis: estado.ultimoAnalisis,
    analisis: estado.analisis || 0,
    primerAnalisisPendiente: !estado.ultimo,
  };
}

const servidor = http.createServer(async (req, res) => {
  const origen = req.headers.origin;
  if (!hostOk(req.headers.host)) return enviar(res, 403, { error: "Host no permitido" });
  if (req.method === "OPTIONS") { res.writeHead(204, cabeceras(origen)); return res.end(); }
  if (origen && !ORIGENES.has(origen)) return enviar(res, 403, { error: "Origen no permitido" }, origen);
  const url = new URL(req.url, `http://127.0.0.1:${PUERTO}`);
  try {
    if (req.method === "GET" && url.pathname === "/api/estado") return enviar(res, 200, estadoPublico(), origen);
    if (req.method === "GET" && url.pathname === "/api/local") return enviar(res, 200, estado.local || { sinAnalisis: true }, origen);
    if (req.method === "GET" && url.pathname === "/api/hallazgos") return enviar(res, 200, estado.hallazgos || { sinAnalisis: true }, origen);
    if (req.method === "GET" && url.pathname === "/api/evidencia") {
      const t = estado.hallazgos?.tecnologias.find((x) => x.id === url.searchParams.get("id"));
      if (!t) return enviar(res, 404, { error: "Hallazgo no encontrado" }, origen);
      const archivos = t.archivos.map((p) => {
        const r = estado.ultimo?.code?.files?.[p] || {};
        return { path: p, tipo: r.kind || "otro", lineas: r.lines ?? null, clases: (r.declarations || []).slice(0, 12), tests: r.testCalls ?? 0 };
      });
      return enviar(res, 200, { id: t.id, carpeta: t.carpeta, archivos, tests: t.tests, docs: t.docs, dependenciasNuevas: t.dependenciasNuevas }, origen);
    }
    if (req.method === "POST" && url.pathname === "/api/analizar") {
      const completo = url.searchParams.get("completo") === "1";
      const h = await analizar({ completo });
      return enviar(res, 200, h, origen);
    }
    if (req.method === "POST" && url.pathname === "/api/detener") {
      // Detiene el servicio después de responder. Solo desde Atlas y en localhost (ya validado arriba).
      enviar(res, 200, { detenido: true }, origen);
      setTimeout(() => salir(), 200);
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/monitor") {
      const { activo } = await leerCuerpo(req);
      estado.monitorActivo = !!activo;
      if (estado.monitorActivo) { activarWatcher(); programarAuto(); } else desactivarWatcher();
      await guardar();
      return enviar(res, 200, estadoPublico(), origen);
    }
    if (req.method === "POST" && url.pathname === "/api/decision") {
      const { id, accion } = await leerCuerpo(req);
      const idTexto = String(id || "");
      const snap = model.propuestaDe(estado.hallazgos, idTexto);
      estado.decisiones = model.aplicarDecision(estado.decisiones, idTexto, String(accion || ""), undefined, snap);
      // Solo cambia el estado de cada hallazgo: el resto del análisis se conserva tal cual.
      if (estado.hallazgos) estado.hallazgos = model.recalcularDecisiones(estado.hallazgos, estado.decisiones);
      await guardar();
      return enviar(res, 200, estado.hallazgos || {}, origen);
    }
    return enviar(res, 404, { error: "No existe" }, origen);
  } catch (e) {
    return enviar(res, 400, { error: e.message }, origen);
  }
});

// Arranque: si el monitor estaba activo antes, vuelve a vigilar sin esperar una acción.
async function main() {
  await fs.mkdir(STATE_DIR, { recursive: true });
  servidor.listen(PUERTO, "127.0.0.1", async () => {
    await fs.writeFile(PID_FILE, String(process.pid));
    console.log(`Monitor local de SuelosAR en http://127.0.0.1:${PUERTO} (solo este equipo).`);
    console.log(`Estado privado: ${STATE_DIR}`);
    if (estado.monitorActivo) { activarWatcher(); programarAuto(); }
  });
  servidor.on("error", (e) => {
    console.error(e.code === "EADDRINUSE" ? `El puerto ${PUERTO} ya está en uso.` : e.message);
    process.exit(1);
  });
}

const salir = async () => {
  desactivarWatcher();
  servidor.close();
  await fs.rm(PID_FILE, { force: true }).catch(() => {});
  process.exit(0);
};
process.on("SIGINT", salir);
process.on("SIGTERM", salir);

main();
