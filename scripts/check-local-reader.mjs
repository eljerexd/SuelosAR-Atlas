// Prueba del lector local de SuelosAR (solo lectura).
// Uso: node scripts/check-local-reader.mjs --repo <ruta-a-SuelosAR>
// No escribe en el repositorio, no ejecuta git para cambiar nada (solo "git status" de lectura)
// y las pruebas incrementales usan cambios simulados en memoria.
import { promises as fs } from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import * as scan from "../assets/local-scan.js";

const argIndex = process.argv.indexOf("--repo");
const repo = argIndex > 0 ? process.argv[argIndex + 1] : null;
if (!repo) {
  console.error("Falta --repo <ruta-a-SuelosAR>");
  process.exit(2);
}

const base = scan.nodeAdapter(fs, path, crypto, repo);
const reads = [];
const logged = {
  ...base,
  async readFile(rel) { reads.push(rel); return base.readFile(rel); },
  async readFileOrNull(rel) { reads.push(rel); return base.readFileOrNull(rel); },
};
const problems = [];
const check = (ok, msg) => { if (!ok) problems.push(msg); console.log(`${ok ? "OK   " : "FALLA"} ${msg}`); };

// 1) Escaneo completo sobre el repositorio real.
const t0 = Date.now();
const full = await scan.scanRepository(logged, { full: true });
console.log(`Escaneo completo: ${Date.now() - t0} ms · archivos analizados: ${full.code.analyzable} · lecturas: ${reads.length}`);
check(full.repo.remoteOk, "El remoto corresponde a eljerexd/suelosar");
check(full.repo.branch !== null, `Rama local detectada: ${full.repo.branch}`);
check(full.repo.headSha && full.repo.originSha, "HEAD y origin/<rama> se leyeron");
console.log(`      Commit local: ${full.repo.headSha?.slice(0, 7)} · ${full.repo.head?.subject ?? "(no legible)"}`);
console.log(`      Comparación con origin: ${JSON.stringify(full.repo.comparison)}`);

// 2) Comparación con git status (solo lectura) en el alcance.
const gitOut = execFileSync("git", ["-C", repo, "--no-optional-locks", "-c", "core.quotepath=false", "status", "--porcelain", "-uall"], { encoding: "utf8", env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" } });
const gitSide = new Set();
let indexOnly = 0;
for (const line of gitOut.split("\n")) {
  if (!line.trim()) continue;
  const x = line.slice(0, 1), y = line.slice(1, 2);
  let file = line.slice(3).replace(/^"|"$/g, "");
  if (!scan.inScope(file) || scan.isSensitive(file)) continue; // fuera del alcance o sensible: el lector no lo compara
  if (x === "?" && y === "?") {
    if (scan.isSensitive(file)) continue; // sensibles: contados, no comparados
    gitSide.add(`nuevo:${file}`);
  } else if (y === "M") gitSide.add(`modificado:${file}`);
  else if (y === "D") gitSide.add(`eliminado:${file}`);
  else if (x !== " ") indexOnly++;
}
const ourSide = new Set(full.git.changes.filter((c) => scan.inScope(c.path)).map((c) => `${c.kind}:${c.path}`));
const onlyGit = [...gitSide].filter((k) => !ourSide.has(k));
const onlyOurs = [...ourSide].filter((k) => !gitSide.has(k));
console.log(`      git status (worktree): ${gitSide.size} · lector: ${ourSide.size} · solo en índice (no comparado): ${indexOnly}`);
check(onlyGit.length === 0 && onlyOurs.length === 0, "El lector coincide con git status en el alcance");
for (const k of onlyGit) console.log(`      solo git: ${k}`);
for (const k of onlyOurs) console.log(`      solo lector: ${k}`);

// 3) Exclusiones: nunca se leen sensibles ni binarios.
const badReads = reads.filter((r) => scan.isSensitive(r) || /\.(pmtiles|pdf|png|jpe?g|jks|keystore)$/i.test(r) || r.startsWith("build/") || r.startsWith("keys/"));
check(badReads.length === 0, `Ningún archivo sensible o binario se leyó (${badReads.length})`);
check(!Object.keys(full.code.files).some((p) => scan.isSensitive(p)), "El análisis no incluye archivos sensibles");
console.log(`      Excluidos: ${JSON.stringify(full.excluded)}`);
console.log(`      Verificación: ${JSON.stringify(full.git.verify)} · fuera del alcance: ${full.git.outOfScope} · fin de línea: ${full.git.eol}`);

// 4) Resumen del código.
const s = full.code.summary;
console.log(`      Módulos: ${s.modules.length} · líneas: ${s.lines} · servicios detectados: ${s.services.length} · pruebas: ${s.tests.files} archivos, ${s.tests.testCalls} llamadas (no ejecutadas)`);
console.log(`      Paquetes del pubspec: ${s.pubspec?.dependencies.length} dependencias · ${s.pubspec?.devDependencies.length} de desarrollo · versión ${s.pubspec?.version}`);
check(s.pubspec?.name === "suelosar", "pubspec leído");
check(s.modules.length > 5, "Se identificaron módulos");

// 5) Incremental sin cambios: no debe reanalizar ningún archivo de código.
reads.length = 0;
const t1 = Date.now();
const same = await scan.scanRepository(logged, { prev: full });
console.log(`Incremental sin cambios: ${Date.now() - t1} ms · archivos reanalizados: ${same.code.reanalyzed} · lecturas: ${reads.length} (pubspec y .gitignore se leen siempre)`);
check(same.code.reanalyzed === 0, "Sin cambios: no se reanaliza ningún archivo");
check(same.git.changes.length === full.git.changes.length, "Sin cambios: mismos cambios que el escaneo completo");

// 6) Incremental con cambios simulados (overlay en memoria).
function overlay(changes) {
  return {
    ...logged,
    async fileInfo(rel) {
      if (changes.removed?.has(rel)) return null;
      if (changes.touched?.has(rel)) {
        const info = await logged.fileInfo(rel);
        return info ? { size: info.size, mtime: info.mtime + 1000 } : null;
      }
      if (changes.added?.[rel]) return { size: changes.added[rel].length, mtime: 1 };
      return logged.fileInfo(rel);
    },
    async readFile(rel) {
      if (changes.added?.[rel]) return changes.added[rel];
      if (changes.content?.[rel]) return changes.content[rel];
      return logged.readFile(rel);
    },
    async readFileOrNull(rel) {
      if (changes.added?.[rel]) return changes.added[rel];
      if (changes.content?.[rel]) return changes.content[rel];
      return logged.readFileOrNull(rel);
    },
    async readDir(rel) {
      const entries = (await logged.readDir(rel)) || [];
      if (!changes.added) return entries;
      const prefix = rel ? rel + "/" : "";
      const extra = Object.keys(changes.added).filter((p) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/"));
      return [...entries, ...extra.map((p) => ({ name: p.slice(prefix.length), isDir: false }))];
    },
  };
}
const touched = "lib/app/app_routes.dart"; // sin cambios en el repositorio
const removed = "lib/gis/series_resolver.dart";
const addedPath = "lib/zz_prueba_nueva.dart";
const original = await logged.readFile(touched);
const altered = new Uint8Array(original);
altered[0] = altered[0] ^ 0x20; // mismo tamaño, otro contenido

// 6a) Cambio de contenido real con el mismo tamaño y nueva fecha: debe detectarse por hash.
const content = await scan.scanRepository(overlay({ touched: new Set([touched]), content: { [touched]: altered } }), { prev: full });
const contentChange = content.git.changes.find((c) => c.path === touched);
check(contentChange?.kind === "modificado" && contentChange?.motivo === "contenido", `Cambio de contenido con mismo tamaño detectado por hash: ${touched}`);

// 6b) Solo cambia la fecha (mismo contenido): no es cambio de Git, pero sí se reanaliza.
const dateOnly = await scan.scanRepository(overlay({ touched: new Set([touched]) }), { prev: full });
check(!dateOnly.git.changes.some((c) => c.path === touched), "Solo cambió la fecha: no aparece como cambio de Git");
check(dateOnly.code.reanalyzed >= 1, `Solo cambió la fecha: se reanaliza el archivo (${dateOnly.code.reanalyzed} reanalizados)`);

// 6c) Eliminado, nuevo y reanálisis acotado.
const sim = await scan.scanRepository(overlay({ removed: new Set([removed]), added: { [addedPath]: te("class ZzPruebaNueva {}\n") } }), { prev: full });
const kinds = Object.fromEntries(sim.git.changes.filter((c) => [removed, addedPath].includes(c.path)).map((c) => [c.path, c.kind]));
check(kinds[removed] === "eliminado", `Eliminación simulada detectada: ${removed}`);
check(kinds[addedPath] === "nuevo", `Archivo nuevo simulado detectado: ${addedPath}`);
check(sim.code.reanalyzed >= 1 && sim.code.reanalyzed < sim.code.analyzable / 4, `Solo se reanaliza lo afectado (${sim.code.reanalyzed} de ${sim.code.analyzable})`);
check(sim.code.files[addedPath]?.declarations?.includes("ZzPruebaNueva"), "El archivo nuevo se analiza");
const importersOfRemoved = Object.keys(full.code.files).filter((f) => full.code.files[f].imports.includes(removed));
console.log(`      importadores de ${removed}: ${importersOfRemoved.length} (reanalizados en el caso anterior)`);

console.log(problems.length ? `\n${problems.length} prueba(s) fallaron.` : "\nTodas las pruebas pasaron.");
process.exit(problems.length ? 1 : 0);

function te(text) { return new TextEncoder().encode(text); }
