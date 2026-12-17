// Importación de reportes del Panel: un registro oficial sin novedades no debe generar copia local.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const M = await import("../assets/control-model.mjs");
const official = JSON.parse(readFileSync(join(root, "data", "atlas_bugs.json"), "utf8"));
const clone = (x) => JSON.parse(JSON.stringify(x));
const T = official.bugs[0];

test("importar un registro oficial sin cambios no crea copia local", () => {
  const { local, report } = M.importLocal(M.emptyLocal(), { bugs: [clone(T)] }, official);
  assert.equal(Object.keys(local.bugs).length, 0, "no debe quedar ninguna entrada local");
  assert.equal(M.exportLocal(local).bugs.length, 0, "la exportación no debe incluirlo");
  assert.equal(report.nuevos, 0);
  assert.equal(report.ocurrencias, 0);
  assert.deepEqual(report.errores, []);
});

test("importar un oficial con una ocurrencia nueva sí genera copia local, con ese cambio", () => {
  const occ = { ...clone(T.occurrences[0]), observed: "Ocurrencia nueva de prueba", date: "2026-12-10" };
  const { local, report } = M.importLocal(M.emptyLocal(), { bugs: [{ ...clone(T), occurrences: [occ] }] }, official);
  assert.equal(report.ocurrencias, 1);
  assert.equal(local.bugs[T.id].bug.occurrences.length, T.occurrences.length + 1);
});

test("una copia local existente se conserva al reimportar el oficial sin cambios", () => {
  const occ = { ...clone(T.occurrences[0]), observed: "Ocurrencia previa de prueba", date: "2026-12-11" };
  const first = M.importLocal(M.emptyLocal(), { bugs: [{ ...clone(T), occurrences: [occ] }] }, official);
  const again = M.importLocal(first.local, { bugs: [clone(T)] }, official);
  assert.ok(again.local.bugs[T.id], "la copia local no se borra");
  assert.equal(again.local.bugs[T.id].bug.occurrences.length, first.local.bugs[T.id].bug.occurrences.length);
});
