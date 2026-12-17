#!/usr/bin/env node
// Atlas data generator. Read-only over the SuelosAR Git repository.
// Usage: node scripts/update-atlas-data.mjs --repo <path-to-suelosar-clone> [--branches main,beta]
// Lee refs origin/<rama> (o la rama local si no hay origin). Ver docs/ATLAS_ARCHITECTURE.md.
// Writes data/generated/repo_status.json. No dependencies (Node >= 18 + git).

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const atlasRoot = resolve(here, "..");
const args = parseArgs(process.argv.slice(2));
const repo = resolve(args.repo || process.env.SUELOSAR_REPO || "");
const outFile = join(atlasRoot, "data", "generated", "repo_status.json");
const catalogFile = join(atlasRoot, "data", "atlas_catalog.json");
const branchesArg = args.branches;
const MAX_HISTORY = 200;
const MAX_CHANGED = 150;
// Versión del formato de snapshot. Cambiarla invalida la comparación de carpetas con el snapshot previo.
const SNAPSHOT_SCHEMA = 2;

if (!repo || !existsSync(join(repo, ".git")) && !existsSync(join(repo, "HEAD"))) {
  fail("Falta --repo <ruta> (o variable SUELOSAR_REPO) apuntando a un clon de SuelosAR.");
}

function parseArgs(list) {
  const out = {};
  for (let i = 0; i < list.length; i++) {
    if (list[i].startsWith("--")) out[list[i].slice(2)] = list[i + 1];
  }
  return out;
}

function fail(message) {
  console.error(`[atlas] ${message}`);
  process.exit(1);
}

function git(...gitArgs) {
  // quotepath=off: nombres con acentos (p. ej. cartas PDF) llegan sin escapes octales.
  return execFileSync("git", ["-C", repo, "-c", "core.quotepath=off", ...gitArgs], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  }).replace(/\r?\n$/, "");
}

function gitLines(...gitArgs) {
  const text = git(...gitArgs);
  return text ? text.split("\n") : [];
}

function resolveRef(branch) {
  for (const candidate of [`origin/${branch}`, branch]) {
    try {
      git("rev-parse", "--verify", "--quiet", `${candidate}^{commit}`);
      return candidate;
    } catch {
      /* try next */
    }
  }
  return null;
}

function pathExists(ref, path) {
  return gitLines("ls-tree", "-r", "--name-only", ref, "--", path).length > 0;
}

function parsePubspec(text) {
  const version = (text.match(/^version:\s*(\S+)/m) || [])[1] || null;
  const deps = {};
  const lines = text.split(/\r?\n/);
  let section = null;
  for (const line of lines) {
    if (/^\S/.test(line)) {
      section = line.trim().replace(/:$/, "");
      continue;
    }
    if (section === "dependencies" || section === "dev_dependencies") {
      const m = line.match(/^ {2}([a-zA-Z0-9_]+):\s*(.*)$/);
      if (m) deps[m[1]] = (m[2] || "").trim() || "sdk";
    }
  }
  return { version, deps };
}

function commitInfo(ref) {
  const [hash, shortHash, date, subject] = git("log", "-1", "--format=%H%x1f%h%x1f%aI%x1f%s", ref).split("\x1f");
  return { hash, shortHash, date, subject };
}

function groupByModule(paths) {
  const counts = {};
  for (const p of paths) {
    const parts = p.split("/");
    const key = parts.length > 2 ? `${parts[0]}/${parts[1]}` : parts[0];
    counts[key] = (counts[key] || 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25)
    .map(([module, files]) => ({ module, files }));
}

// Previous snapshot, used to detect changes since the last run.
let previous = { branches: {}, history: [] };
if (existsSync(outFile)) {
  try {
    previous = JSON.parse(readFileSync(outFile, "utf8"));
  } catch {
    console.warn("[atlas] repo_status.json previo ilegible; se regenera desde cero.");
  }
}

const catalog = JSON.parse(readFileSync(catalogFile, "utf8"));
const branches = (branchesArg || catalog.project.branchesToTrack.join(",")).split(",").map((b) => b.trim()).filter(Boolean);
const nodePaths = collectNodePaths(catalog.root);

function collectNodePaths(node, acc = []) {
  if (node.id && node.paths) acc.push({ id: node.id, paths: node.paths, localOnly: node.localOnlyPaths || [] });
  for (const child of node.children || []) collectNodePaths(child, acc);
  return acc;
}

const now = new Date().toISOString();
const result = {
  generatedAt: now,
  source: {
    repository: catalog.project.repository,
    remote: "https://github.com/" + catalog.project.repository,
    scope: "Último commit remoto (refs origin/*) de cada rama. No incluye cambios locales sin commitear del clon.",
  },
  branches: {},
  history: [...(previous.history || [])],
  nodeActivity: {},
  missingPaths: [],
  localOnly: [],
};

for (const branch of branches) {
  const ref = resolveRef(branch);
  if (!ref) {
    result.branches[branch] = { available: false, note: "Rama no encontrada en el clon." };
    continue;
  }
  const head = commitInfo(ref);
  const pubspecText = git("show", `${ref}:pubspec.yaml`);
  const { version, deps } = parsePubspec(pubspecText);
  const prev = (previous.branches || {})[branch] || null;

  // Changes since the previous snapshot of this branch.
  // since: null = primera ejecución (no hay snapshot previo para comparar).
  let changed = [];
  let changeSource = null;
  if (prev && prev.head && prev.head.hash) {
    if (prev.head.hash === head.hash) {
      changeSource = `${head.shortHash} (sin cambios desde la última ejecución)`;
    } else {
      try {
        changed = gitLines("diff", "--name-status", `${prev.head.hash}..${ref}`);
        changeSource = `${prev.head.shortHash}..${head.shortHash}`;
      } catch {
        changed = [];
        changeSource = "historial previo no disponible";
      }
    }
  }
  const parsedChanges = changed.map((line) => {
    const [status, ...rest] = line.split("\t");
    return { status, path: rest[rest.length - 1] };
  });

  const recentCommits = gitLines("log", "-25", "--format=%h%x1f%aI%x1f%s", ref).map((line) => {
    const [shortHash, date, subject] = line.split("\x1f");
    return { shortHash, date, subject };
  });

  const allFiles = gitLines("ls-tree", "-r", "--name-only", ref);
  const count = (re) => allFiles.filter((f) => re.test(f)).length;
  const counts = {
    dartFilesInLib: count(/^lib\/.*\.dart$/),
    pdfFilesBuenosAires: count(/^assets\/pdfs\/.*\.pdf$/i),
    pdfFilesOtherProvinces: count(/^assets\/pdfs_[a-z_]+\/.*\.pdf$/i),
    trackedPmtiles: allFiles.filter((f) => f.endsWith(".pmtiles")),
    testFiles: count(/^test\/.*_test\.dart$/),
    integrationTestFiles: count(/^integration_test\/.*_test\.dart$/),
    docFiles: count(/^docs\/.*\.md$/),
    supabaseMigrations: count(/^supabase\/migrations\/.*\.sql$/),
  };

  // Carpetas de primer nivel y archivos sueltos de la raíz, separados.
  // topLevelDirs solo guarda carpetas. El esquema se versiona: un snapshot de otro esquema
  // (p. ej. el que mezclaba archivos y carpetas) no es una línea base comparable.
  const topLevelDirs = [...new Set(allFiles.filter((f) => f.includes("/")).map((f) => f.split("/")[0]))].sort();
  const rootFiles = allFiles.filter((f) => !f.includes("/")).sort();
  const comparable = prev?.snapshotSchema === SNAPSHOT_SCHEMA && Array.isArray(prev.topLevelDirs);
  const structuralChanges = comparable
    ? {
        added: topLevelDirs.filter((d) => !prev.topLevelDirs.includes(d)),
        removed: prev.topLevelDirs.filter((d) => !topLevelDirs.includes(d)),
      }
    : { added: [], removed: [] };

  const depChanges = prev?.dependencies
    ? {
        added: Object.keys(deps).filter((d) => !(d in prev.dependencies)),
        removed: Object.keys(prev.dependencies).filter((d) => !(d in deps)),
        changed: Object.keys(deps).filter((d) => d in prev.dependencies && prev.dependencies[d] !== deps[d]),
      }
    : { added: [], removed: [], changed: [] };

  const pathsChanged = parsedChanges.map((c) => c.path);
  const newCartographyOrPdf = parsedChanges
    .filter((c) => c.status.startsWith("A") && /^(assets\/(pdfs|maps|data)\/)/.test(c.path))
    .map((c) => c.path);
  const testChanges = pathsChanged.filter((p) => /^(test|integration_test)\//.test(p));

  result.branches[branch] = {
    available: true,
    head,
    version,
    dependencies: deps,
    snapshotSchema: SNAPSHOT_SCHEMA,
    topLevelDirs,
    rootFiles,
    counts,
    recentCommits,
    lastSnapshot: {
      since: changeSource,
      filesChanged: parsedChanges.length,
      truncated: parsedChanges.length > MAX_CHANGED,
      changedFiles: parsedChanges.slice(0, MAX_CHANGED),
      modulesAffected: groupByModule(pathsChanged),
      newCartographyOrPdf,
      testChanges: testChanges.slice(0, MAX_CHANGED),
      dependencyChanges: depChanges,
      structuralChanges,
    },
  };

  // Evolution log: one entry per change of head.
  const lastHistory = result.history.filter((h) => h.branch === branch).pop();
  if (!lastHistory || lastHistory.hash !== head.hash) {
    result.history.push({ branch, hash: head.hash, shortHash: head.shortHash, date: head.date, version, subject: head.subject });
  }
}

result.history = result.history.slice(-MAX_HISTORY);

// Activity per catalog node on each tracked branch: last commit touching its paths.
for (const { id, paths, localOnly } of nodePaths) {
  result.nodeActivity[id] = {};
  for (const p of localOnly) result.localOnly.push({ node: id, path: p, note: "Archivo local, excluido de Git por diseño; no se verifica desde el repositorio remoto." });
  for (const branch of branches) {
    const ref = resolveRef(branch);
    if (!ref) continue;
    const existing = paths.filter((p) => {
      const ok = pathExists(ref, p);
      if (!ok) result.missingPaths.push({ node: id, path: p, branch });
      return ok;
    });
    if (existing.length === 0) {
      result.nodeActivity[id][branch] = null;
      continue;
    }
    const line = gitLines("log", "-1", "--format=%h%x1f%aI%x1f%s", ref, "--", ...existing)[0];
    if (!line) {
      result.nodeActivity[id][branch] = null;
      continue;
    }
    const [shortHash, date, subject] = line.split("\x1f");
    result.nodeActivity[id][branch] = { shortHash, date, subject };
  }
}

// Deduplicate missing paths reported for both branches.
result.missingPaths = result.missingPaths.filter(
  (m, i, arr) => arr.findIndex((x) => x.node === m.node && x.path === m.path) === i,
);

// Evita commits vacíos: si nada cambió (salvo la fecha de generación), se conserva el archivo previo.
const comparable = (o) => JSON.stringify({ ...o, generatedAt: null });
if (previous.branches && Object.keys(previous.branches).length && comparable(previous) === comparable(result)) {
  console.log("[atlas] Sin cambios en el repositorio; no se reescribe repo_status.json.");
  process.exit(0);
}
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, JSON.stringify(result, null, 2) + "\n", "utf8");
console.log(`[atlas] Escrito ${outFile}`);
for (const b of branches) {
  const info = result.branches[b];
  if (info?.available) console.log(`[atlas] ${b}: ${info.head.shortHash} v${info.version} (${info.lastSnapshot.filesChanged} archivos cambiados desde ${info.lastSnapshot.since})`);
}
if (result.missingPaths.length) {
  console.warn(`[atlas] Rutas del catálogo no encontradas en el repo: ${result.missingPaths.length}`);
  for (const m of result.missingPaths) console.warn(`  - ${m.node}: ${m.path} (${m.branch})`);
}
