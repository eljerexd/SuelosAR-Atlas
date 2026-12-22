// Indicadores de estado del mapa: qué nodos encuentra cada filtro, sobre el catálogo real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const F = await import("../assets/filter-model.mjs");
const catalog = JSON.parse(readFileSync(join(root, "data", "atlas_catalog.json"), "utf8"));

const nodes = [];
const parent = new Map();
const walk = (n, p) => { nodes.push(n); if (p) parent.set(n.id, p); (n.children || []).forEach((c) => walk(c, n.id)); };
walk(catalog.root, null);
const isLeaf = (n) => !(n.children || []).length;
const leaves = nodes.filter((n) => isLeaf(n) && F.isFunctionality(n));
const hits = (filter, opts) => nodes.filter((n) => F.matchesFilter(n, filter, { leaf: isLeaf(n), inView: true, ...opts }));

test("sin filtro no hay coincidencias", () => {
  assert.equal(hits(null).length, 0);
});

test("cada estado encuentra exactamente sus funcionalidades, y entre todos cubren las 71", () => {
  let total = 0;
  for (const key of Object.keys(catalog.statuses)) {
    const found = hits({ type: "status", key });
    const expected = leaves.filter((n) => n.status === key);
    assert.deepEqual(found.map((n) => n.id).sort(), expected.map((n) => n.id).sort(), key);
    total += found.length;
  }
  assert.equal(total, leaves.length, "la suma por estado da las 71 funcionalidades");
});

test("validación pendiente encuentra las funcionalidades construidas sin validación funcional o de producción", () => {
  const found = hits({ type: "validation" });
  const expected = leaves.filter((n) => n.implementation !== "no_implementado" && !["funcional", "produccion"].includes(n.validation || "sin_dato"));
  assert.deepEqual(found.map((n) => n.id).sort(), expected.map((n) => n.id).sort());
  assert.equal(found.length, 5, "5 funcionalidades construidas con validación pendiente en el catálogo actual");
});

test("validación pendiente incluye lo parcial y deja fuera lo no implementado", () => {
  const impls = new Set(hits({ type: "validation" }).map((n) => n.implementation || "sin_dato"));
  assert.ok(impls.has("parcial"), "hay parciales con validación pendiente");
  assert.ok(!impls.has("no_implementado"), "lo no implementado no tiene nada que validar");
  assert.ok(leaves.some((n) => n.implementation === "no_implementado"), "el catálogo tiene no implementados");
  const statuses = new Set(hits({ type: "validation" }).map((n) => n.status));
  assert.ok(statuses.size > 1, "aparecen varios estados");
});

test("una funcionalidad con validación funcional no aparece en validación pendiente", () => {
  const funcional = leaves.find((n) => n.validation === "funcional");
  assert.ok(funcional, "hay al menos una funcionalidad funcional en el catálogo");
  assert.equal(F.matchesFilter(funcional, { type: "validation" }), false);
});

test("ramas, estructura y herramientas nunca coinciden", () => {
  const branch = nodes.find((n) => !isLeaf(n) && n.id !== catalog.root.id);
  assert.equal(F.matchesFilter(branch, { type: "status", key: branch.status }, { leaf: false }), false);
  for (const n of nodes.filter((x) => isLeaf(x) && !F.isFunctionality(x))) {
    assert.equal(F.matchesFilter(n, { type: "validation" }), false, n.id);
  }
});

test("un nodo fuera de la vista de plataforma no coincide", () => {
  const n = leaves.find((x) => x.status === "IMPLEMENTADO");
  assert.equal(F.matchesFilter(n, { type: "status", key: "IMPLEMENTADO" }, { inView: false }), false);
});

test("el catálogo no se modifica al filtrar", () => {
  const before = readFileSync(join(root, "data", "atlas_catalog.json"), "utf8");
  hits({ type: "validation" });
  assert.equal(readFileSync(join(root, "data", "atlas_catalog.json"), "utf8"), before);
});
