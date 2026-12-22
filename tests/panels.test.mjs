// Pruebas de la disposición de paneles. Ejecutar: node --test tests/panels.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => readFileSync(join(root, p), "utf8");
const P = await import("../assets/panels-model.mjs");

test("mover y estirar respetan la grilla, los bordes y el tamaño mínimo", () => {
  const r = { x: 20, y: 20, w: 460, h: 600 };
  assert.deepEqual(P.moved(r, 33, -500), { x: 50, y: 0, w: 460, h: 600 });
  assert.deepEqual(P.resized(r, -900, -900), { x: 20, y: 20, w: P.MIN_W, h: P.MIN_H });
  assert.deepEqual(P.resized(r, 104, 0).w, 560);
});

test("la disposición inicial pone los paneles al lado y baja el que no entra", () => {
  const two = P.defaultRects(["a", "b"], { width: 1440, height: 800 });
  assert.equal(two.a.y, two.b.y);
  assert.ok(two.b.x >= two.a.x + two.a.w);
  const narrow = P.defaultRects(["a", "b"], { width: 620, height: 800 });
  assert.equal(narrow.a.x, narrow.b.x);
  assert.ok(narrow.b.y >= narrow.a.y + narrow.a.h);
});

test("una disposición guardada rota se ignora y ningún panel queda fuera de alcance", () => {
  assert.deepEqual(P.parseLayout("no es json"), {});
  assert.deepEqual(P.parseLayout(JSON.stringify({ schemaVersion: 1, panels: { a: { x: "1" } } })), {});
  assert.equal(P.parseLayout(JSON.stringify({ schemaVersion: 1, panels: { a: { x: 10, y: 10, w: 50, h: 50 } } })).a.w, P.MIN_W);
  assert.equal(P.reachable({ x: 3000, y: 0, w: 400, h: 400 }, 1000).x, 880);
});

test("los dos paneles se acomodan, sin innerHTML y con estilo para sus agarres", () => {
  assert.match(src("assets/atlas.js"), /arrange\(\$\("product"\), \[/);
  assert.doesNotMatch(src("assets/panels.js"), /innerHTML/);
  const css = src("assets/atlas.css");
  for (const cls of ["control--free", "panel-grip", "panel-resize--e", "panel-resize--s", "panel-resize--se", "panel-tools"]) assert.ok(css.includes(`.${cls}`), cls);
});
