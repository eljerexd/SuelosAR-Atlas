// Pruebas del texto de «Copiar encargo». Ejecutar: node --test tests/encargo.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const json = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const M = await import("../assets/encargo-model.mjs");
const catalog = json("data/atlas_catalog.json");
const bugs = json("data/atlas_bugs.json").bugs;
const bug = (id) => bugs.find((b) => b.id === id);
const limpio = (t) => assert.doesNotMatch(t, /undefined|\bnull\b|\[object /);

test("el encargo de un bug abierto dice qué arreglar, cómo verlo, qué no sirvió y qué prueba tiene que pasar", () => {
  const t = M.encargoBug(bug("B-002"), { catalog });
  assert.match(t, /^Proyecto: SuelosAR/);
  assert.match(t, /Tarea: arreglar el bug B-002/);
  assert.match(t, /Cómo reproducirlo:\n1\. /);
  assert.match(t, /Ya se probó y no sirvió:\n- .*source already exists/);
  assert.match(t, /lib\/gis\/engine\/maplibre_engine\.dart/);
  assert.match(t, /Tiene que pasar:\n- .*maplibre_lifecycle_camera_profile_test\.dart/);
  assert.match(t, /motor GIS solo se modifica/);
  assert.match(t, /Vez más reciente:\n- 2026-12-22, Windows: .*0 símbolos/);
  limpio(t);
});

test("un posible bug pide investigar antes de cambiar código", () => {
  const t = M.encargoBug(bug("B-005"), { catalog });
  assert.match(t, /Tarea: investigar/);
  assert.match(t, /No cambies código hasta confirmarlo/);
  assert.doesNotMatch(t, /Tarea: arreglar/);
  limpio(t);
});

test("todos los bugs y todas las tarjetas arman un encargo sin huecos", () => {
  for (const b of bugs) limpio(M.encargoBug(b, { catalog }));
  (function walk(n) {
    const t = M.encargoNodo(n.id, { catalog, bugs });
    assert.ok(t.endsWith("Lo que quiero que hagas: \n"), n.id);
    limpio(t);
    (n.children || []).forEach(walk);
  })(catalog.root);
});

test("el encargo de una tarjeta trae lo pendiente, los archivos, los bugs abiertos y lo que no está subido", () => {
  const t = M.encargoNodo("prov-sf", { catalog, bugs, local: { sinCommit: { archivos: ["assets/data/santa_fe_series_index.json"] } } });
  assert.match(t, /Tema: «Santa Fe» \(.*Provincias/);
  assert.match(t, /Qué falta:\n- /);
  assert.match(t, /assets\/maps\/santa_fe_soil_polygons\.pmtiles/);
  assert.match(t, /Bugs sin cerrar:\n- B-005/);
  assert.match(t, /no están en GitHub:\n- assets\/data\/santa_fe_series_index\.json/);
});

test("un bug cerrado no aparece entre los pendientes de la tarjeta", () => {
  const cerrado = { ...bug("B-005"), state: "cerrado" };
  assert.doesNotMatch(M.encargoNodo("prov-sf", { catalog, bugs: [cerrado] }), /Bugs sin cerrar/);
});

test("las dos fichas ofrecen el botón y ninguno usa innerHTML", () => {
  const src = (p) => readFileSync(join(root, p), "utf8");
  assert.match(src("assets/atlas.js"), /botonEncargo\(/);
  assert.match(src("assets/control.js"), /botonEncargo\(/);
  assert.doesNotMatch(src("assets/encargo.js").replace(/\/\/.*$/gm, ""), /innerHTML/);
});
