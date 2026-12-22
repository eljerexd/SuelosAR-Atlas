// Proyecto local: conecta una carpeta de SuelosAR con la File System Access API (solo lectura),
// guarda el permiso y el inventario en este navegador y actualiza el estado cada 15 min mientras
// la página está abierta. No sube nada, no escribe en la carpeta y no ejecuta código del proyecto.
import * as scan from "./local-scan.js";

export const REVIEW_MS = 15 * 60 * 1000;
const DB_NAME = "atlas-local-reader";
const STORE = "kv";

const STATES = {
  "no-conectado": { label: "No conectado", data: "off" },
  conectado: { label: "Conectado", data: "ok" },
  analizando: { label: "Analizando", data: "busy" },
  actualizado: { label: "Actualizado", data: "ok" },
  "permiso-requerido": { label: "Permiso requerido", data: "warn" },
  "no-disponible": { label: "No disponible", data: "bad" },
  "sin-soporte": { label: "No admitido aquí", data: "off" },
};

const st = {
  state: "no-conectado",
  message: "",
  handle: null,
  report: null,
  running: false,
  nextAt: null,
  timer: null,
  getGithub: () => null,
};

const $ = (id) => document.getElementById(id);

// ---------- Utilidades DOM (sin innerHTML) ----------

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "text") node.textContent = v;
    else if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

const plural = (n, one, many) => (n === 1 ? one : many);
const fmtDate = (ms) => (ms ? new Date(ms).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }) : "—");
const short = (sha) => (sha ? sha.slice(0, 7) : "—");

// ---------- Persistencia en IndexedDB (handle + inventario de metadatos) ----------

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kv(mode, key, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const req = mode === "readonly" ? store.get(key) : value === undefined ? store.delete(key) : store.put(value, key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

// ---------- Adaptador del navegador sobre FileSystemDirectoryHandle ----------

function browserAdapter(root) {
  async function dirAt(rel) {
    let dir = root;
    for (const part of rel.split("/").filter(Boolean)) dir = await dir.getDirectoryHandle(part);
    return dir;
  }
  async function fileAt(rel) {
    const parts = rel.split("/");
    const name = parts.pop();
    const dir = await dirAt(parts.join("/"));
    return dir.getFileHandle(name);
  }
  async function readBytes(rel) {
    const file = await (await fileAt(rel)).getFile();
    return new Uint8Array(await file.arrayBuffer());
  }
  return {
    async isDir(rel) {
      try { await dirAt(rel); return true; } catch { return false; }
    },
    async readDir(rel) {
      try {
        const dir = await dirAt(rel);
        const out = [];
        for await (const entry of dir.values()) out.push({ name: entry.name, isDir: entry.kind === "directory" });
        return out;
      } catch { return null; }
    },
    async fileInfo(rel) {
      try {
        const file = await (await fileAt(rel)).getFile();
        return { size: file.size, mtime: Math.floor(file.lastModified) };
      } catch { return null; }
    },
    readFile: readBytes,
    async readFileOrNull(rel) {
      try { return await readBytes(rel); } catch { return null; }
    },
    async sha1(bytes) {
      const digest = await crypto.subtle.digest("SHA-1", bytes);
      return scan.toHex(new Uint8Array(digest));
    },
  };
}

// ---------- Estado y análisis ----------

function setState(state, message = "") {
  st.state = state;
  st.message = message;
  render();
}

function supported() {
  return typeof window.showDirectoryPicker === "function" && window.isSecureContext;
}

async function analyze(handle, { full = false } = {}) {
  if (st.running) return;
  st.running = true;
  const before = st.state;
  setState("analizando", "Leyendo solo los archivos permitidos…");
  try {
    const report = await scan.scanRepository(browserAdapter(handle), { prev: full ? null : st.report, full });
    await kv("readwrite", "handle", handle);
    await kv("readwrite", "report", report);
    st.handle = handle;
    st.report = report;
    st.checkedAt = Date.now();
    setState("actualizado", `Última revisión: ${fmtDate(Date.parse(report.scannedAt))}.`);
  } catch (error) {
    if (error.name === "NotAllowedError") setState("permiso-requerido", "El navegador no conserva el permiso de lectura. Pulsá «Reconectar».");
    else if (error.name === "NotFoundError" || error.name === "TypeError") setState("no-disponible", "La carpeta guardada ya no está en su lugar. Elegila otra vez.");
    else if (error.name === "Error") setState(before, error.message); // carpeta que no es SuelosAR: no cambia la conexión actual
    else setState(st.handle ? "no-disponible" : "no-conectado", error.message || "No se pudo analizar la carpeta.");
  } finally {
    st.running = false;
    scheduleNext();
    render();
  }
}

function scheduleNext() {
  clearTimeout(st.timer);
  st.timer = null;
  if (!st.handle || !["conectado", "actualizado"].includes(st.state)) { st.nextAt = null; return; }
  st.nextAt = Date.now() + REVIEW_MS;
  st.timer = setTimeout(() => analyze(st.handle), REVIEW_MS);
}

// ---------- Acciones (siempre desde un clic del usuario) ----------

async function connect() {
  if (!supported()) {
    setState("no-disponible", "Este navegador no permite leer carpetas locales. Usá Chrome o Microsoft Edge en escritorio, abriendo Atlas desde una dirección segura (localhost o https).");
    return;
  }
  let handle;
  try {
    handle = await window.showDirectoryPicker({ id: "suelosar-atlas", mode: "read", startIn: "documents" });
  } catch (error) {
    if (error.name !== "AbortError") setState(st.state, "No se pudo abrir el selector de carpetas.");
    return;
  }
  const permission = await handle.requestPermission({ mode: "read" });
  if (permission !== "granted") {
    setState("permiso-requerido", "No se concedió permiso de lectura. Elegí la carpeta otra vez.");
    return;
  }
  await analyze(handle, { full: true });
}

async function reconnect() {
  if (!st.handle) return connect();
  const permission = await st.handle.requestPermission({ mode: "read" });
  if (permission !== "granted") {
    setState("permiso-requerido", "No se concedió el permiso. Podés volver a intentarlo o elegir otra carpeta.");
    return;
  }
  await analyze(st.handle, { full: false });
}

async function disconnect() {
  clearTimeout(st.timer);
  await kv("readwrite", "handle");
  await kv("readwrite", "report");
  st.handle = null;
  st.report = null;
  setState("no-conectado", "Desconectado. Se borró la referencia y el inventario de este navegador.");
}

async function restore() {
  let handle = null;
  try {
    handle = await kv("readonly", "handle");
    st.report = await kv("readonly", "report");
  } catch {
    setState("no-conectado", "Este navegador no permite guardar la conexión.");
    return;
  }
  if (!handle) { setState("no-conectado"); return; }
  st.handle = handle;
  let permission = "error";
  try { permission = await handle.queryPermission({ mode: "read" }); } catch { permission = "error"; }
  if (permission === "granted") {
    setState("conectado", "Permiso conservado. Revisando cambios…");
    await analyze(handle, { full: false });
  } else if (permission === "prompt") {
    setState("permiso-requerido", "El navegador pide confirmar el permiso otra vez. Pulsá «Reconectar».");
  } else {
    setState("no-disponible", "No se pudo acceder a la carpeta guardada. Elegila otra vez.");
  }
}

// ---------- Interfaz ----------

function changeLabel(kind) {
  return { modificado: "modificado", nuevo: "nuevo, sin seguimiento", eliminado: "eliminado" }[kind] || kind;
}

function renderChip() {
  const chip = $("local-project");
  if (!chip) return;
  // Sin carpeta conectada en este navegador, el indicador refleja el monitor local si responde.
  const viaMonitor = ["no-conectado", "sin-soporte"].includes(st.state) && document.documentElement.dataset.monitor === "on";
  const meta = viaMonitor ? { label: document.documentElement.dataset.localSummary || "Monitor conectado", data: "ok" } : STATES[st.state];
  chip.dataset.state = meta.data;
  const counts = st.report?.git?.changes?.length;
  $("local-state").textContent = !viaMonitor && counts !== undefined && st.state !== "no-conectado" ? `${meta.label} · ${counts} cambios` : meta.label;
  chip.setAttribute("aria-label", `Proyecto local: ${meta.label}${!viaMonitor && counts !== undefined ? `, ${counts} cambios sin commit` : ""}`);
  chip.title = viaMonitor ? "El monitor local está respondiendo en este equipo. Detalle al abrir." : st.message || meta.label;
}

function row(label, ...value) {
  return h("div", { class: "local-row" }, h("dt", { text: label }), h("dd", {}, ...value));
}

function renderDialog() {
  const box = $("local-body");
  if (!box) return;
  const meta = STATES[st.state];
  const r = st.report;
  const github = st.getGithub(r?.repo?.branch || "beta");
  const controls = [];
  if (st.state === "permiso-requerido" && st.handle) controls.push(h("button", { type: "button", class: "btn btn--primary", onclick: reconnect }, "Reconectar"));
  if (!st.handle) controls.push(h("button", { type: "button", class: "btn btn--primary", onclick: connect, disabled: supported() ? undefined : true }, "Conectar proyecto local"));
  if (st.handle && st.state !== "no-conectado") controls.push(h("button", { type: "button", class: "btn", onclick: () => analyze(st.handle, { full: false }), disabled: st.running || undefined }, "Actualizar ahora"));
  if (st.handle) controls.push(h("button", { type: "button", class: "btn", onclick: connect }, "Elegir otra carpeta"));
  if (st.handle) controls.push(h("button", { type: "button", class: "btn btn--ghost", onclick: disconnect }, "Desconectar"));

  const children = [
    h("p", { class: "local-status" }, h("span", { class: "local-pill", "data-state": meta.data }, meta.label), st.message ? h("span", { class: "local-msg", text: st.message }) : null),
  ];

  if (!supported()) {
    children.push(h("p", { class: "local-note bad", text: "«Conectar proyecto local» está deshabilitado: este navegador no admite leer carpetas (File System Access API). Usá Chrome o Edge en escritorio. El monitor local, debajo, funciona aparte." }));
  }

  if (r) {
    const changes = r.git.changes;
    const cmp = r.repo.comparison;
    const cmpText = {
      igual: "Igual que la copia local de origin: no hay commits locales sin publicar.",
      adelantado: `Hay ${cmp.ahead} ${plural(cmp.ahead, "commit local", "commits locales")} que no están en origin. Solo existen en este equipo.`,
      atrasado: `origin tiene ${cmp.behind} ${plural(cmp.behind, "commit", "commits")} que no están en la copia local (falta git pull).`,
      "no-determinable": "No se pudo comparar: el historial está en paquetes que Atlas no lee.",
      "sin-referencia": "No hay referencia origin para esta rama.",
    }[cmp.state];
    const githubText = github
      ? github.hash === r.repo.headSha
        ? `GitHub (último dato de Atlas, ${fmtDate(Date.parse(github.generatedAt || 0))}): ${github.shortHash}. Coincide con el commit local.`
        : `GitHub (último dato de Atlas): ${github.shortHash}. Distinto del commit local ${short(r.repo.headSha)}.`
      : "GitHub: sin datos en Atlas para esta rama.";

    children.push(
      h("section", { class: "local-section", "aria-labelledby": "local-h-project" },
        h("h3", { id: "local-h-project" }, "Proyecto"),
        h("dl", { class: "local-list" },
          row("Carpeta", st.handle?.name || "—", h("span", { class: "local-hint", text: " (la ruta completa no está disponible en el navegador)" })),
          row("Rama local", r.repo.branch || "sin rama (HEAD suelto)"),
          row("Commit local", short(r.repo.headSha), r.repo.head ? ` · ${r.repo.head.subject}` : ""),
          row("Fecha del commit", fmtDate(r.repo.head?.date)),
          row("Versión", r.repo.version || "—"),
        ),
      ),
      h("section", { class: "local-section", "aria-labelledby": "local-h-review" },
        h("h3", { id: "local-h-review" }, "Revisión"),
        h("dl", { class: "local-list" },
          row("Último análisis", fmtDate(Date.parse(r.scannedAt))),
          row("Próxima revisión", st.nextAt ? fmtDate(st.nextAt) : "—", h("span", { class: "local-hint", text: " (mientras Atlas esté abierto)" })),
          row("Alcance", `${r.code.analyzable} archivos de texto leídos en la última revisión; ${r.code.reanalyzed} reanalizados`),
          row("Verificación", `${r.git.verify.byHash} por contenido, ${r.git.verify.bySize} solo por tamaño (binarios y sensibles)`),
          row("Fin de línea", r.git.eol === "lf" ? "CRLF tratado como LF (como core.autocrlf en Windows)" : "tal como están en el disco"),
        ),
      ),
      h("section", { class: "local-section", "aria-labelledby": "local-h-changes" },
        h("h3", { id: "local-h-changes" }, `Cambios sin commit: ${changes.length}`),
        h("p", { class: "local-note", text: "Existen solo en este equipo. Ningún cambio de esta lista está publicado en GitHub." }),
        changes.length
          ? h("ul", { class: "local-changes" }, changes.slice(0, 80).map((c) => h("li", {}, h("span", { class: "local-kind", "data-kind": c.kind, text: changeLabel(c.kind) }), " ", c.path)), changes.length > 80 ? h("li", { class: "local-hint", text: `… y ${changes.length - 80} más` }) : null)
          : h("p", { class: "local-note", text: "No hay cambios sin commit en el alcance." }),
        h("p", { class: "local-note", text: `Excluidos por seguridad (no leídos): ${r.excluded.sensitive} sensibles, ${r.excluded.binary} binarios. Fuera del alcance: ${r.git.outOfScope} archivos.` }),
      ),
      h("section", { class: "local-section", "aria-labelledby": "local-h-github" },
        h("h3", { id: "local-h-github" }, "Comparación con GitHub"),
        h("p", { class: "local-note", text: cmpText }),
        h("p", { class: "local-note", text: githubText }),
      ),
      h("section", { class: "local-section", "aria-labelledby": "local-h-modules" },
        h("h3", { id: "local-h-modules" }, "Módulos"),
        h("p", { class: "local-note", text: `${r.code.summary.modules.length} módulos · ${r.code.summary.lines.toLocaleString("es-AR")} líneas · ${r.code.summary.services.length} ${plural(r.code.summary.services.length, "servicio detectado", "servicios detectados")} · ${r.code.summary.tests.files} ${plural(r.code.summary.tests.files, "archivo de prueba", "archivos de prueba")} (no ejecutadas)` }),
        h("ul", { class: "local-plain" }, r.code.summary.modules.slice(0, 40).map((m) => h("li", {}, h("span", { text: m.id }), ` · ${m.files} ${plural(m.files, "archivo", "archivos")} · ${r.git.byModule[m.id] || 0} ${plural(r.git.byModule[m.id] || 0, "cambio sin commit", "cambios sin commit")}`))),
        h("h3", { class: "local-sub" }, "Relaciones entre módulos (imports)"),
        r.code.summary.edges.length
          ? h("ul", { class: "local-plain" }, r.code.summary.edges.slice(0, 12).map((e) => h("li", {}, `${e.from} → ${e.to}: ${e.count} ${plural(e.count, "import", "imports")}`)))
          : h("p", { class: "local-note", text: "No se detectaron imports entre módulos." }),
      ),
      h("section", { class: "local-section", "aria-labelledby": "local-h-limits" },
        h("h3", { id: "local-h-limits" }, "Límites"),
        h("ul", { class: "local-plain" }, r.limits.map((t) => h("li", { text: t }))),
      ),
    );
  } else {
    children.push(h("p", { class: "local-note", text: "Todavía no hay análisis. Al conectar, Atlas lee el código, las pruebas, las herramientas y la documentación del proyecto. Nunca claves ni archivos con secretos." }));
    children.push(h("p", { class: "local-note", text: "No se leen build/, .dart_tool/, node_modules/, cachés, claves de firma, archivos .env ni binarios pesados. Atlas no modifica la carpeta ni sube su contenido." }));
  }

  box.replaceChildren(...children, h("div", { class: "local-actions" }, ...controls));
}

function render() {
  renderChip();
  if ($("local-dialog")?.open) renderDialog();
}

// ---------- Inicio ----------

// getGithub(branch) devuelve { hash, shortHash, generatedAt } de los datos de Atlas (GitHub).
export function initLocalProject({ getGithub } = {}) {
  st.getGithub = getGithub || (() => null);
  const chip = $("local-project");
  const dialog = $("local-dialog");
  if (!chip || !dialog) return;
  document.addEventListener("atlas:monitor", renderChip);
  document.addEventListener("atlas:local", renderChip);
  renderChip();
  chip.addEventListener("click", () => {
    renderDialog();
    dialog.showModal();
  });
  $("local-close").addEventListener("click", () => dialog.close());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && st.handle && st.nextAt && Date.now() >= st.nextAt) analyze(st.handle, { full: false });
  });
  if (!supported()) {
    setState("sin-soporte", "Este navegador no permite leer carpetas locales. Usá Chrome o Microsoft Edge en escritorio.");
    return;
  }
  restore();
}

// Cambios sin commit bajo unas rutas (p. ej. las de un nodo del catálogo). Vacío si no hay análisis.
export function localChangesUnder(paths) {
  const changes = st.report?.git?.changes || [];
  if (!paths?.length) return [];
  return changes.filter((c) => paths.some((p) => c.path === p || c.path.startsWith(p.endsWith("/") ? p : `${p}/`)));
}

export function localStatus() {
  return { state: st.state, label: STATES[st.state].label, report: st.report, nextAt: st.nextAt };
}
