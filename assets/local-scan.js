// Lector de solo lectura del repositorio SuelosAR.
// Sin DOM: corre en el navegador (adaptador sobre FileSystemDirectoryHandle) y en Node
// (scripts/check-local-reader.mjs). Nunca escribe, nunca ejecuta código del proyecto y
// nunca guarda contenido de archivos: solo metadatos (rutas, tamaños, hashes, conteos).

import { extraerMenciones } from "./provincias-model.mjs";
export const ROOTS = ["lib", "android", "windows", "assets", "test", "integration_test", "tool", "docker", "supabase", "scripts", "knowledge", "docs", ".github"];
export const TOP_FILES = ["pubspec.yaml", "pubspec.lock", "analysis_options.yaml", "README.md", "README-SECURITY.md", "PROJECT.md", "CLAUDE.md", "AGENTS.md", ".gitignore", ".gitattributes"];
// Sube cuando cambia lo que se lee o se extrae: obliga a releer y a tomar una referencia nueva.
export const SCAN_VERSION = 2;

// Nunca se listan ni se leen, en ningún nivel.
const EXCLUDED_DIRS = new Set([
  "build", ".dart_tool", "node_modules", ".git", ".gradle", ".idea", ".vscode",
  ".cache", ".pub-cache", ".symlinks", "Pods", "DerivedData", "ephemeral", ".fvm", "keys",
  ".temp", ".branches", // estado local de la herramienta de Supabase (puede traer datos de conexión)
]);
// Credenciales, claves de firma y configuración con secretos: no se leen. Solo cuentan.
const SENSITIVE_PATH = [
  /(^|\/)\.env(\.[^/]*)?$/i, /\.env\.json$/i, /(^|\/)key\.properties$/i, /(^|\/)local\.properties$/i,
  /\.(jks|keystore|p12|pfx|pem|key|p8|mobileprovision)$/i, /google-services\.json$/i, /GoogleService-Info\.plist$/i,
];
const SENSITIVE_NAME = /(secret|credential|password|apikey|api_key|keystore)/i;
// Binarios pesados: se comparan por tamaño, nunca se leen.
const BINARY_EXT = /\.(pmtiles|pdf|png|jpe?g|gif|webp|ico|ttf|otf|woff2?|mp4|mp3|zip|gz|tar|7z|jar|aar|apk|aab|so|dll|exe|dylib|bin|db|sqlite|mbtiles)$/i;
const TEXT_EXT = /\.(dart|md|ya?ml|gradle|kts|kt|java|cpp|cc|c|h|cmake|xml|json|txt|sh|ps1|gitignore|gitattributes|sha256)$/i;
export const READ_LIMIT = 1024 * 1024;      // por encima de 1 MB no se analiza el texto
export const HASH_LIMIT = 8 * 1024 * 1024;  // por encima de 8 MB no se calcula el hash

const te = new TextEncoder();
const td = new TextDecoder();

export function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- Clasificación de rutas ----------

function segments(rel) { return rel.split("/"); }

export function isExcludedDir(rel) {
  return segments(rel).slice(0, -1).some((s) => EXCLUDED_DIRS.has(s));
}

export function isSensitive(rel) {
  const base = segments(rel).at(-1);
  return SENSITIVE_PATH.some((re) => re.test(rel)) || SENSITIVE_NAME.test(base);
}

export function inScope(rel) {
  if (TOP_FILES.includes(rel)) return true;
  return ROOTS.some((r) => rel.startsWith(r + "/")) && !isExcludedDir(rel);
}

export function canRead(rel, info) {
  if (!info || isSensitive(rel) || BINARY_EXT.test(rel) || !TEXT_EXT.test(rel)) return false;
  return info.size <= READ_LIMIT;
}

export function moduleOf(rel) {
  const p = segments(rel);
  if (p[0] === "lib") return p.length > 2 ? `lib/${p[1]}` : "lib";
  if (p[0] === "android" || p[0] === "windows") return p.length > 2 ? `${p[0]}/${p[1]}` : p[0];
  if (p.length === 1) return "raíz";
  return p[0];
}

export function platformOf(rel) {
  if (rel.startsWith("android/")) return "android";
  if (rel.startsWith("windows/")) return "windows";
  return "compartido";
}

// ---------- .gitignore (raíz; limitación: no lee .gitignore anidados) ----------

function globToRegex(glob, anchored) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") { re += "(?:.*/)?"; i += 2; } else { re += ".*"; i += 1; }
      } else {
        re += "[^/]*";
      }
    } else if (c === "?") {
      re += "[^/]";
    } else if (c === "[") {
      const j = glob.indexOf("]", i);
      if (j > i) { re += glob.slice(i, j + 1); i = j; } else re += "\\[";
    } else {
      re += c.replace(/[.+^${}()|\\]/g, "\\$&");
    }
  }
  return new RegExp(anchored ? `^${re}$` : `(?:^|/)${re}$`);
}

export function parseIgnore(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ""))
    .filter((l) => l && !l.startsWith("#"))
    .map((line) => {
      let neg = false;
      if (line.startsWith("!")) { neg = true; line = line.slice(1); }
      let dirOnly = false;
      if (line.endsWith("/")) { dirOnly = true; line = line.slice(0, -1); }
      const anchored = line.includes("/");
      if (line.startsWith("/")) line = line.slice(1);
      return { neg, dirOnly, re: globToRegex(line, anchored) };
    });
}

// Reglas: .git/info/exclude (menor prioridad), .gitignore de la raíz y de cada carpeta del alcance.
// Las reglas más profundas pesan más, como en Git.
export async function loadIgnoreRules(adapter, listing) {
  const rules = [];
  const info = await readText(adapter, ".git/info/exclude");
  if (info) rules.push({ base: "", depth: -1, patterns: parseIgnore(info) });
  for (const rel of listing.keys()) {
    if (rel !== ".gitignore" && !rel.endsWith("/.gitignore")) continue;
    const text = await readText(adapter, rel);
    const base = rel === ".gitignore" ? "" : rel.slice(0, -"/.gitignore".length);
    rules.push({ base, depth: base ? base.split("/").length : 0, patterns: parseIgnore(text || "") });
  }
  return rules.sort((a, b) => a.depth - b.depth);
}

function ignoredBy(rules, rel, isDir) {
  let result = null;
  for (const rule of rules) {
    let r;
    if (!rule.base) r = rel;
    else if (rel.startsWith(rule.base + "/")) r = rel.slice(rule.base.length + 1);
    else continue;
    for (const p of rule.patterns) {
      if (p.dirOnly && !isDir) continue;
      if (p.re.test(r)) result = !p.neg;
    }
  }
  return result === true;
}

export function isGitIgnored(rules, rel) {
  const parts = segments(rel);
  for (let i = 0; i < parts.length - 1; i++) {
    if (ignoredBy(rules, parts.slice(0, i + 1).join("/"), true)) return true;
  }
  return ignoredBy(rules, rel, false);
}

// ---------- Índice de Git (versiones 2 y 3) ----------

export function parseIndex(bytes) {
  const sig = String.fromCharCode(...bytes.subarray(0, 4));
  if (sig !== "DIRC") throw new Error("El archivo .git/index no tiene el formato esperado.");
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = dv.getUint32(4);
  if (version !== 2 && version !== 3) throw new Error(`Versión de índice no soportada: ${version}.`);
  const count = dv.getUint32(8);
  const entries = [];
  let off = 12;
  for (let n = 0; n < count; n++) {
    const mode = dv.getUint32(off + 24);
    const size = dv.getUint32(off + 36);
    const sha = toHex(bytes.subarray(off + 40, off + 60));
    const flags = dv.getUint16(off + 60);
    const extended = version >= 3 && (flags & 0x4000) !== 0;
    const nameStart = off + (extended ? 64 : 62);
    let nameLen = flags & 0xfff;
    if (nameLen === 0xfff) {
      let end = nameStart;
      while (bytes[end] !== 0) end++;
      nameLen = end - nameStart;
    }
    const path = td.decode(bytes.subarray(nameStart, nameStart + nameLen));
    off += (nameStart - off + nameLen + 8) & ~7;
    if ((mode & 0o170000) === 0o160000) continue; // submódulos
    entries.push({ path, sha, size, mode });
  }
  return entries;
}

// ---------- Hashes de blob de Git ----------

export async function gitBlobSha(adapter, bytes) {
  const head = te.encode(`blob ${bytes.length}\0`);
  const buf = new Uint8Array(head.length + bytes.length);
  buf.set(head, 0);
  buf.set(bytes, head.length);
  return adapter.sha1(buf);
}

// ---------- Listado del alcance (solo metadatos) ----------

export async function listScope(adapter) {
  const files = new Map();
  const counts = { sensitive: 0, binary: 0, excludedDirs: 0, tooLarge: 0 };
  for (const f of TOP_FILES) {
    const info = await adapter.fileInfo(f);
    if (info) files.set(f, info);
  }
  async function walk(dir) {
    const entries = (await adapter.readDir(dir)) || [];
    for (const e of entries) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDir) {
        if (EXCLUDED_DIRS.has(e.name)) { counts.excludedDirs++; continue; }
        await walk(rel);
      } else {
        if (isSensitive(rel)) counts.sensitive++;
        else if (BINARY_EXT.test(rel)) counts.binary++;
        const info = await adapter.fileInfo(rel);
        if (info) files.set(rel, info);
        if (info && info.size > HASH_LIMIT) counts.tooLarge++;
      }
    }
  }
  for (const r of ROOTS) {
    if (await adapter.isDir(r)) await walk(r);
  }
  return { files, counts };
}

// ---------- Estado frente al índice ----------

// Git normaliza CRLF → LF en archivos de texto cuando core.autocrlf=true (el Git de Windows
// lo activa por defecto en su configuración del sistema, que el navegador no puede leer).
// Por eso se calculan dos hashes (bruto y normalizado) y se elige el modo que coincide con el repositorio.
export function lfNormalized(bytes) {
  const probe = bytes.subarray(0, 8000);
  if (probe.includes(0)) return null; // binario: Git no convierte
  let hasCrlf = false;
  for (let i = 0; i < bytes.length - 1; i++) {
    if (bytes[i] === 13 && bytes[i + 1] === 10) { hasCrlf = true; break; }
  }
  if (!hasCrlf) return null;
  const out = new Uint8Array(bytes.length);
  let n = 0;
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 13 && bytes[i + 1] === 10) continue;
    out[n++] = bytes[i];
  }
  return out.subarray(0, n);
}

// Compara el índice de Git con el disco. Devuelve cambios y un caché para la siguiente vez.
export async function gitStatus(adapter, { entries, listing, ignore, cache }) {
  const changes = [];
  const newCache = new Map();
  const tracked = new Set();
  const verify = { byHash: 0, bySize: 0 };
  const pending = [];
  let outOfScope = 0;

  let sensitiveChanged = 0; // archivos sensibles con cambios: se cuentan, sus nombres no se muestran
  for (const e of entries) {
    if (!inScope(e.path)) { outOfScope++; continue; }
    tracked.add(e.path);
    const sensitive = isSensitive(e.path);
    const info = listing.get(e.path);
    if (!info) { if (sensitive) sensitiveChanged++; else changes.push({ path: e.path, kind: "eliminado" }); continue; }
    if (info.size !== e.size) { if (sensitive) sensitiveChanged++; else changes.push({ path: e.path, kind: "modificado", motivo: "tamaño" }); continue; }
    if (sensitive || info.size > HASH_LIMIT || BINARY_EXT.test(e.path)) {
      verify.bySize++; // sin leer el contenido: solo tamaño
      continue;
    }
    const cached = cache?.get(e.path);
    let hashes;
    if (cached && cached.size === info.size && cached.mtime === info.mtime) {
      hashes = cached;
    } else {
      const bytes = await adapter.readFile(e.path);
      const lf = lfNormalized(bytes);
      hashes = {
        size: info.size,
        mtime: info.mtime,
        raw: await gitBlobSha(adapter, bytes),
        lf: lf ? await gitBlobSha(adapter, lf) : null,
      };
    }
    newCache.set(e.path, hashes);
    verify.byHash++;
    pending.push({ e, hashes });
  }

  // Modo de fin de línea: el que coincide con más archivos del propio repositorio.
  let lfWins = 0, rawWins = 0;
  for (const { e, hashes } of pending) {
    if (hashes.lf === null) continue;
    if (hashes.raw === e.sha) rawWins++;
    else if (hashes.lf === e.sha) lfWins++;
  }
  const eol = lfWins > rawWins ? "lf" : "raw";
  for (const { e, hashes } of pending) {
    const same = hashes.raw === e.sha || (eol === "lf" && hashes.lf === e.sha);
    if (!same) changes.push({ path: e.path, kind: "modificado", motivo: "contenido" });
  }

  const untracked = [];
  const counts = { sensitiveUntracked: 0 };
  for (const [rel] of listing) {
    if (tracked.has(rel) || !inScope(rel)) continue;
    if (isGitIgnored(ignore, rel)) continue;
    if (isSensitive(rel)) { counts.sensitiveUntracked++; continue; }
    untracked.push(rel);
    changes.push({ path: rel, kind: "nuevo" });
  }
  return { changes, cache: newCache, verify, outOfScope, untracked, sensitiveUntracked: counts.sensitiveUntracked + sensitiveChanged, tracked, eol };
}

// ---------- Análisis del código (estático, sin ejecutar nada) ----------

function resolveImport(fromRel, spec, known) {
  if (spec.startsWith("dart:")) return null;
  if (spec.startsWith("package:suelosar/")) {
    const t = `lib/${spec.slice("package:suelosar/".length)}`;
    return known.has(t) ? { path: t } : { unresolved: spec };
  }
  if (spec.startsWith("package:")) return { external: spec.slice(8).split("/")[0] };
  const dir = segments(fromRel).slice(0, -1);
  for (const part of spec.split("/")) {
    if (part === "..") dir.pop();
    else if (part !== ".") dir.push(part);
  }
  const t = dir.join("/");
  return known.has(t) ? { path: t } : { unresolved: spec };
}

const SERVICE_NAME = /(Service|Repository|Client|Controller|Parser|Resolver|Cache|Store|Provider|Handler|Manager|Engine)$/;

function analyzeText(rel, text, known) {
  const rec = { kind: "otro", module: moduleOf(rel), platform: platformOf(rel), lines: text.split("\n").length, imports: [], externals: [], unresolved: [], declarations: [], services: [], platformChecks: 0, channels: [], testCalls: 0 };
  const base = segments(rel).at(-1);
  if (rel.endsWith(".dart")) {
    rec.kind = rel.startsWith("test/") || rel.startsWith("integration_test/") ? "test" : "dart";
    for (const m of text.matchAll(/^\s*(?:import|export)\s+['"]([^'"]+)['"]/gm)) {
      const r = resolveImport(rel, m[1], known);
      if (!r) continue;
      if (r.path) rec.imports.push(r.path);
      else if (r.external) rec.externals.push(r.external);
      else rec.unresolved.push(r.unresolved);
    }
    for (const m of text.matchAll(/^\s*(?:(?:abstract|sealed|final|base|interface)\s+)*(class|mixin|enum)\s+([A-Za-z_]\w*)/gm)) {
      rec.declarations.push(m[2]);
      if (SERVICE_NAME.test(m[2])) rec.services.push(m[2]);
    }
    rec.platformChecks = (text.match(/Platform\.is[A-Z]\w*|kIsWeb|defaultTargetPlatform|TargetPlatform\.\w+/g) || []).length;
    rec.channels = [...text.matchAll(/(?:MethodChannel|EventChannel)\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
    rec.testCalls = (text.match(/\b(testWidgets|test)\s*\(/g) || []).length;
    // Identificadores en mayúscula que usa el test (no texto): sirven para asociarlo a su código sin import directo.
    if (rec.kind === "test") rec.usos = [...new Set([...text.matchAll(/\b[A-Z][A-Za-z0-9]{3,}\b/g)].map((m) => m[0]))].slice(0, 300);
  } else if (/\.(kt|java|cpp|cc|c|h|xml|gradle|kts|cmake)$/.test(rel)) {
    rec.kind = "nativo";
    rec.channels = [...text.matchAll(/(?:MethodChannel|EventChannel)\s*\([^)]*?"([^"]+)"/g)].map((m) => m[1]);
    rec.platformChecks = 0;
  } else if (rel.endsWith(".md")) {
    rec.kind = "documento";
    const h = text.split("\n").find((l) => /^#\s+\S/.test(l));
    rec.title = h ? h.replace(/^#\s+/, "").trim().slice(0, 120) : base;
  } else if (rel.startsWith(".github/") && /\.ya?ml$/.test(rel)) {
    rec.kind = "flujo";
    const n = text.match(/^name:\s*(.+)$/m);
    rec.title = n ? n[1].trim().slice(0, 120) : base;
  } else if (rel === "pubspec.yaml") {
    rec.kind = "pubspec";
    rec.pubspec = parsePubspec(text);
  }
  rec.menciones = extraerMenciones(rel, text); // solo identificadores, nunca el texto
  return rec;
}

export function parsePubspec(text) {
  const out = { name: null, version: null, dependencies: [], devDependencies: [] };
  let section = null;
  for (const line of text.split(/\r?\n/)) {
    if (/^\S/.test(line)) {
      const m = line.match(/^([A-Za-z_]+):\s*(.*)$/);
      section = m ? m[1] : null;
      if (section === "name") out.name = m[2].trim();
      if (section === "version") out.version = m[2].trim();
      continue;
    }
    const dep = line.match(/^ {2}([A-Za-z0-9_]+):/);
    if (dep && section === "dependencies") out.dependencies.push(dep[1]);
    if (dep && section === "dev_dependencies") out.devDependencies.push(dep[1]);
  }
  return out;
}

export function sigOf(info) { return `${info.size}:${info.mtime}`; }

// Analiza solo lo necesario: todo en la primera vez; después, los archivos cambiados
// y los que los importan (según el grafo anterior).
export async function analyzeCode(adapter, { listing, tracked, ignore, prev, full }) {
  const known = new Set(listing.keys());
  const analyzable = [...listing.keys()].filter((p) => (tracked.has(p) || !isGitIgnored(ignore, p)) && canRead(p, listing.get(p)));
  const prevFiles = full || !prev ? {} : prev.files;
  const todo = new Set();
  const changed = new Set();
  for (const p of analyzable) {
    const old = prevFiles[p];
    if (!old || old.sig !== sigOf(listing.get(p)) || old.v !== SCAN_VERSION) { todo.add(p); changed.add(p); }
  }
  if (!full && prev) {
    for (const p of Object.keys(prev.files)) if (!known.has(p)) changed.add(p);
    const importers = new Map();
    for (const [from, rec] of Object.entries(prev.files)) {
      for (const t of rec.imports) {
        if (!importers.has(t)) importers.set(t, new Set());
        importers.get(t).add(from);
      }
    }
    for (const c of changed) for (const imp of importers.get(c) || []) if (known.has(imp)) todo.add(imp);
    if ([...changed].some((p) => known.has(p) && !prev.files[p])) {
      // Un archivo nuevo puede resolver imports que antes no existían.
      for (const [from, rec] of Object.entries(prev.files)) if (rec.unresolved?.length) todo.add(from);
    }
  }
  const files = {};
  for (const p of analyzable) {
    if (todo.has(p) || !prevFiles[p]) {
      const bytes = await adapter.readFile(p);
      const rec = analyzeText(p, td.decode(bytes), known);
      rec.sig = sigOf(listing.get(p));
      rec.v = SCAN_VERSION;
      files[p] = rec;
    } else {
      files[p] = prevFiles[p];
    }
  }
  return { files, reanalyzed: todo.size, analyzableCount: analyzable.length };
}

// ---------- Resumen para la interfaz ----------

export function summarizeCode(files) {
  const modules = {};
  const edges = {};
  const services = [];
  const docs = [];
  const flows = [];
  const platforms = { android: { files: 0, platformChecks: 0, channels: new Set() }, windows: { files: 0, platformChecks: 0, channels: new Set() }, compartido: { files: 0, platformChecks: 0, channels: new Set() } };
  const externals = new Set();
  let pubspec = null;
  let tests = { files: 0, testCalls: 0 };
  const assets = { files: 0, byExt: {} };
  let lines = 0;
  for (const [path, r] of Object.entries(files)) {
    lines += r.lines || 0;
    const m = (modules[r.module] ||= { id: r.module, files: 0, lines: 0, classes: 0, services: 0, tests: 0 });
    m.files++; m.lines += r.lines || 0;
    if (r.declarations) m.classes += r.declarations.length;
    if (r.kind === "test") { m.tests++; tests.files++; tests.testCalls += r.testCalls; }
    for (const t of r.imports || []) {
      const from = r.module;
      const target = files[t]?.module;
      if (target && target !== from) {
        const key = `${from}→${target}`;
        edges[key] = (edges[key] || 0) + 1;
      }
    }
    for (const x of r.externals || []) externals.add(x);
    const pf = platforms[r.platform] || platforms.compartido;
    pf.files++; pf.platformChecks += r.platformChecks || 0;
    for (const c of r.channels || []) pf.channels.add(c);
    for (const s of r.services || []) { m.services++; services.push({ name: s, path }); }
    if (r.kind === "documento") docs.push({ path, title: r.title });
    if (r.kind === "flujo") flows.push({ path, title: r.title });
    if (r.kind === "pubspec") pubspec = r.pubspec;
    if (path.startsWith("assets/")) {
      assets.files++;
      const ext = (path.match(/\.([^.\/]+)$/) || [, "(sin extensión)"])[1].toLowerCase();
      assets.byExt[ext] = (assets.byExt[ext] || 0) + 1;
    }
  }
  return {
    lines,
    modules: Object.values(modules).sort((a, b) => b.files - a.files),
    edges: Object.entries(edges).map(([k, n]) => { const [from, to] = k.split("→"); return { from, to, count: n }; }).sort((a, b) => b.count - a.count).slice(0, 80),
    services: services.slice(0, 300),
    docs: docs.sort((a, b) => a.path.localeCompare(b.path)),
    workflows: flows,
    platforms: Object.fromEntries(Object.entries(platforms).map(([k, v]) => [k, { files: v.files, platformChecks: v.platformChecks, channels: [...v.channels].sort() }])),
    externals: [...externals].sort(),
    pubspec,
    tests,
    assets,
  };
}

// ---------- Git: HEAD, refs, commits sueltos ----------

export async function readText(adapter, rel) {
  const bytes = await adapter.readFileOrNull(rel);
  return bytes ? td.decode(bytes) : null;
}

export async function readRepoRefs(adapter) {
  const head = ((await readText(adapter, ".git/HEAD")) || "").trim();
  const branch = head.startsWith("ref: refs/heads/") ? head.slice("ref: refs/heads/".length) : null;
  const packed = (await readText(adapter, ".git/packed-refs")) || "";
  const refSha = async (ref) => {
    const loose = await readText(adapter, `.git/${ref}`);
    if (loose && /^[0-9a-f]{40}$/.test(loose.trim())) return loose.trim();
    const m = packed.match(new RegExp(`^([0-9a-f]{40}) ${ref.replace(/[/.]/g, "\\$&")}$`, "m"));
    return m ? m[1] : null;
  };
  const config = (await readText(adapter, ".git/config")) || "";
  const remoteOk = /github\.com[:/]eljerexd\/suelosar(\.git)?\s*$/m.test(config);
  return {
    branch,
    detached: !branch,
    headSha: branch ? await refSha(`refs/heads/${branch}`) : head || null,
    originSha: branch ? await refSha(`refs/remotes/origin/${branch}`) : null,
    remoteOk,
  };
}

export async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Solo objetos sueltos (.git/objects/xx/…). Si el commit está en un paquete, devuelve null.
export async function readCommit(adapter, sha) {
  const bytes = await adapter.readFileOrNull(`.git/objects/${sha.slice(0, 2)}/${sha.slice(2)}`);
  if (!bytes) return null;
  const raw = await inflate(bytes);
  const nul = raw.indexOf(0);
  const body = td.decode(raw.subarray(nul + 1));
  const [header, message = ""] = body.split(/\n\n/, 2);
  const parents = [...header.matchAll(/^parent ([0-9a-f]{40})$/gm)].map((m) => m[1]);
  const committer = header.match(/^committer .* (\d+) [+-]\d{4}$/m);
  return {
    sha,
    parents,
    date: committer ? Number(committer[1]) * 1000 : null,
    subject: message.split("\n").find((l) => l.trim()) || "",
  };
}

async function countUntil(adapter, from, target, max = 500) {
  const queue = [from];
  const seen = new Set([from]);
  let count = 0;
  let found = false;
  while (queue.length && count <= max) {
    const sha = queue.shift();
    if (sha === target) { found = true; continue; }
    const c = await readCommit(adapter, sha);
    if (!c) return null;
    count++;
    for (const p of c.parents) if (!seen.has(p)) { seen.add(p); queue.push(p); }
  }
  return found ? count : null;
}

export async function compareWithOrigin(adapter, headSha, originSha) {
  if (!headSha || !originSha) return { state: "sin-referencia" };
  if (headSha === originSha) return { state: "igual", ahead: 0, behind: 0 };
  const ahead = await countUntil(adapter, headSha, originSha);
  if (ahead !== null) return { state: "adelantado", ahead, behind: 0 };
  const behind = await countUntil(adapter, originSha, headSha);
  if (behind !== null) return { state: "atrasado", ahead: 0, behind };
  return { state: "no-determinable" };
}

export async function headCommitInfo(adapter, sha) {
  if (!sha) return null;
  try { return await readCommit(adapter, sha); } catch { return null; }
}

// ---------- Escaneo completo o incremental ----------

// prev: resultado anterior (si existe). Devuelve un informe completo y el caché a guardar.
export async function scanRepository(adapter, { prev = null, full = false } = {}) {
  const started = Date.now();
  const rootOk = await adapter.isDir(".git") && (await adapter.fileInfo("pubspec.yaml"));
  if (!rootOk) throw new Error("La carpeta no tiene .git ni pubspec.yaml.");
  const pubBytes = await adapter.readFileOrNull("pubspec.yaml");
  const pubspecName = pubBytes ? parsePubspec(td.decode(pubBytes)).name : null;
  if (pubspecName !== "suelosar") throw new Error(`El pubspec.yaml indica "${pubspecName || "sin nombre"}", no suelosar.`);

  const refs = await readRepoRefs(adapter);
  if (!refs.remoteOk) throw new Error("El remoto de .git/config no apunta a eljerexd/suelosar.");

  const { files: listing, counts } = await listScope(adapter);
  const ignore = await loadIgnoreRules(adapter, listing);
  const indexBytes = await adapter.readFileOrNull(".git/index");
  if (!indexBytes) throw new Error("No se encontró .git/index.");
  const entries = parseIndex(indexBytes);

  const status = await gitStatus(adapter, { entries, listing, ignore, cache: prev?.hashCache ? new Map(Object.entries(prev.hashCache)) : null });
  const code = await analyzeCode(adapter, { listing, tracked: status.tracked, ignore, prev: prev?.code, full: full || !prev });
  const summary = summarizeCode(code.files);
  const comparison = await compareWithOrigin(adapter, refs.headSha, refs.originSha);
  const head = await headCommitInfo(adapter, refs.headSha);

  const hashCache = Object.fromEntries(status.cache);
  const byModule = {};
  for (const c of status.changes) {
    const mod = moduleOf(c.path);
    byModule[mod] = (byModule[mod] || 0) + 1;
  }
  return {
    version: SCAN_VERSION,
    scannedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    full: full || !prev,
    repo: { name: "suelosar", version: summary.pubspec?.version || null, branch: refs.branch, detached: refs.detached, headSha: refs.headSha, originSha: refs.originSha, head, comparison, remoteOk: refs.remoteOk },
    git: {
      changes: status.changes,
      counts: { modificado: status.changes.filter((c) => c.kind === "modificado").length, eliminado: status.changes.filter((c) => c.kind === "eliminado").length, nuevo: status.changes.filter((c) => c.kind === "nuevo").length },
      verify: status.verify,
      eol: status.eol,
      outOfScope: status.outOfScope,
      byModule,
    },
    excluded: { ...counts, sensitiveUntracked: status.sensitiveUntracked },
    archivosProvinciales: [...listing.entries()].filter(([p]) => p.startsWith("assets/maps/") && /\.(pmtiles|sha256)$/.test(p)).map(([p, i]) => ({ path: p, size: i.size })),
    code: { files: code.files, reanalyzed: code.reanalyzed, analyzable: code.analyzableCount, summary },
    hashCache,
    limits: [
      `Solo se leen archivos de texto de ${ROOTS.join("/, ")}/ y los archivos de configuración y guía de la raíz.`,
      "Los archivos binarios y de más de 8 MB se comparan solo por tamaño.",
      "Los commits de paquetes (.git/objects/pack) no se leen: si el commit local está en un paquete, la comparación con GitHub puede no determinarse.",
      "Se aplican los .gitignore de cada carpeta y .git/info/exclude; no se consideran reglas globales de Git del equipo.",
    ],
  };
}

// Adaptador para Node (scripts/check-local-reader.mjs). Solo lectura.
export function nodeAdapter(fs, path, crypto, repoPath) {
  const abs = (rel) => path.join(repoPath, ...rel.split("/"));
  return {
    async isDir(rel) { try { return (await fs.stat(abs(rel))).isDirectory(); } catch { return false; } },
    async readDir(rel) {
      try {
        const entries = await fs.readdir(abs(rel), { withFileTypes: true });
        return entries.filter((e) => !e.isSymbolicLink()).map((e) => ({ name: e.name, isDir: e.isDirectory() }));
      } catch { return null; }
    },
    async fileInfo(rel) {
      try {
        const st = await fs.stat(abs(rel));
        return st.isFile() ? { size: st.size, mtime: Math.floor(st.mtimeMs) } : null;
      } catch { return null; }
    },
    async readFile(rel) { return new Uint8Array(await fs.readFile(abs(rel))); },
    async readFileOrNull(rel) { try { return new Uint8Array(await fs.readFile(abs(rel))); } catch { return null; } },
    async sha1(bytes) { return crypto.createHash("sha1").update(bytes).digest("hex"); },
  };
}
