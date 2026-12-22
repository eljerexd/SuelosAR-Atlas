// Pruebas del panel «Ideas». Ejecutar: node --test tests/ideas.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => readFileSync(join(root, p), "utf8");
const I = await import("../assets/ideas-model.mjs");
const { encargoIdea } = await import("../assets/encargo-model.mjs");
const catalog = JSON.parse(src("data/atlas_catalog.json"));
const nueva = (title, extra = {}, id = "I-001") => I.buildIdea({ title, ...extra }, { id, today: "2026-01-02" }).idea;

test("solo el título es obligatorio y editar conserva número, fecha y estado", () => {
  assert.ok(I.buildIdea({ title: "  " }, { id: "I-001", today: "2026-01-02" }).errors);
  const a = nueva("Favoritos en el mapa");
  assert.ok(I.isIdea(a));
  assert.equal(a.type, "funcion");
  const b = I.buildIdea({ title: "Otro título", type: "diseno" }, { id: "I-009", today: "2026-02-01", previous: { ...a, star: true } }).idea;
  assert.deepEqual([b.id, b.createdAt, b.star, b.type], ["I-001", "2026-01-02", true, "diseno"]);
});

test("las próximas van aparte y las hechas o descartadas quedan en el archivo", () => {
  const g = I.groupIdeas([{ ...nueva("a"), star: true }, nueva("b", {}, "I-002"), { ...nueva("c", {}, "I-003"), state: "hecha", star: true }]);
  assert.deepEqual([g.proximas.length, g.pensar.length, g.archivo.length], [1, 1, 1]);
});

test("importar no pisa ni duplica ideas", () => {
  const a = nueva("a");
  assert.equal(I.importIdeas([a], I.exportIdeas([a], "2026-01-03")).report.repetidas, 1);
  const { ideas, report } = I.importIdeas([a], { ideas: [nueva("distinta"), { id: "x" }] });
  assert.deepEqual([report.nuevas, report.invalidas], [1, 1]);
  assert.deepEqual(ideas.map((x) => x.id), ["I-001", "I-002"]);
  assert.ok(I.importIdeas([a], {}).error);
});

test("el encargo de una idea pide un plan antes de escribir código", () => {
  const area = catalog.root.children[0];
  const t = encargoIdea(nueva("Medir pendientes", { detail: "Con dos puntos.", area: area.id }), { catalog });
  assert.match(t, /Medir pendientes/);
  assert.match(t, /Con dos puntos\./);
  assert.ok(t.includes(area.title));
  assert.match(t, /plan corto/);
  assert.doesNotMatch(t, /undefined|\bnull\b|\[object /);
});

test("el panel se monta al lado de bugs, sin innerHTML y con estilo para cada tipo", () => {
  assert.match(src("assets/atlas.js"), /mountIdeas\(ideasPanel, \{/);
  const js = src("assets/ideas.js");
  assert.doesNotMatch(js.replace(/\/\/.*$/gm, ""), /innerHTML/);
  const css = src("assets/atlas.css");
  for (const type of Object.keys(I.TYPES)) {
    assert.ok(css.includes(`.idea-shape--${type}`), type);
    assert.ok(css.includes(`.idea-card--${type}`), type);
  }
  for (const cls of ["bt--ideas", "idea-types", "idea-type", "idea-detail"]) assert.ok(css.includes(`.${cls}`), cls);
});

test("el archivo conserva las ideas, los borrados propios y lo que agregó otra computadora", () => {
  const a = nueva("a");
  const b = nueva("b", {}, "I-002");
  const file = I.parseFile(I.fileText([a, b], "2026-01-05T10:00:00.000Z"));
  assert.equal(file.ideas.length, 2);
  assert.ok(I.parseFile("").empty);
  assert.ok(I.parseFile("{}").error);
  assert.ok(I.parseFile("no es json").error);
  // Borrada acá y nadie más tocó el archivo: sigue borrada.
  assert.deepEqual(I.reconcile({ ideas: [a], stamp: file.stamp, pending: true }, file).map((x) => x.id), ["I-001"]);
  // Otro lo cambió y acá no había nada pendiente: vale el archivo.
  assert.equal(I.reconcile({ ideas: [a], stamp: "viejo", pending: false }, file).length, 2);
  // Primera conexión o cambios pendientes: no se pierde ninguna.
  const c = { ...nueva("c"), createdAt: "2026-01-04" };
  assert.deepEqual(I.reconcile({ ideas: [c], stamp: "", pending: false }, file).map((x) => x.title).sort(), ["a", "b", "c"]);
  // La misma idea editada acá gana.
  const edited = { ...a, title: "a2", updatedAt: "2026-01-09" };
  assert.deepEqual(I.mergeIdeas(file.ideas, [edited]).map((x) => x.title), ["a2", "b"]);
  // Archivo recién creado (vacío): no borra lo del navegador.
  assert.equal(I.reconcile({ ideas: [a], stamp: "x", pending: false }, { empty: true }).length, 1);
});
