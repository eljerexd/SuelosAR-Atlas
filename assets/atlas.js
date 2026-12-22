// SuelosAR Atlas — lógica de la página. Vanilla JS, sin dependencias ni build.
// Datos: data/atlas_catalog.json (manual) y data/generated/repo_status.json (generado).
// Render seguro: todo contenido se escribe con textContent o nodos DOM, nunca con innerHTML.

import { initLocalProject } from "./local-project.js";
import { mount as mountBugTracker } from "./control.js";
import { currentBugs } from "./control.js";
import { mount as mountIdeas } from "./ideas.js";
import { arrange } from "./panels.js";
import { botonEncargo } from "./encargo.js";
import { encargoNodo } from "./encargo-model.mjs";
import { matchesFilter, isValidationPending, VALIDATED_LEVELS } from "./filter-model.mjs";

const ROOT_ID = "suelosar";
const HELP_KEY = "atlas.ayuda.v1";

const MQ = {
  phone: window.matchMedia("(max-width: 600px)"),
  sheet: window.matchMedia("(max-width: 960px)"),
  wide: window.matchMedia("(min-width: 961px)"),
};

// Tamaños de nodo según jerarquía (raíz > rama > ítem) y separaciones del árbol.
const DIMS = {
  root: { w: 244, h: 82 },  // nombre y subtítulo, sin estado ni conteo
  branch: { w: 330, h: 74 }, // ancho: título y «estado · conteo» entran en una línea cada uno
  item: { w: 240, h: 88 },   // título de 2 líneas + estado y disponibilidad
  xStep: 360,       // distancia horizontal entre niveles
  gap: 26,          // aire vertical entre tarjetas
  group: 14,        // aire extra antes y después de una rama abierta
  pad: 24,          // margen interior al encuadrar (en píxeles de pantalla)
  fitMin: 0.9,      // escala mínima de legibilidad: si no entra todo, se recorre arrastrando (no se achica)
  fitMax: 1.15,     // escala máxima al encuadrar (no agranda de más)
  zoomMin: 0.3,
  zoomMax: 2.4,
  readableWide: 0.9,   // escala mínima al centrar un nodo (escritorio)
  readablePhone: 0.9,  // escala mínima al centrar un nodo (móvil)
};
const EDGE = 40; // margen de las coordenadas del mapa (las posiciones no quedan negativas)

// Vistas de plataforma: filtran el mismo árbol. Ningún nodo se duplica; cada vista decide qué se ve.
const SCOPE_NOTES = {
  general: "Android (rama 11) y Windows (rama 12) salen del núcleo compartido.",
  android: "Versión Android: todo lo que tiene, propio y compartido. Lo sin verificar está solo en General.",
  windows: "Versión Windows: todo lo que tiene, propio y compartido. Lo sin verificar está solo en General.",
};
const PLATFORM_BRANCHES = ["plat-android", "plat-windows"];
const PLATFORM_NAME = { android: "Android", windows: "Windows" };
const PLAY_MS = { lento: 4000, normal: 2600, rapido: 1400 }; // pausa entre pasos del recorrido
const REL_OK = ["shared", "android", "windows", "different"]; // disponibilidades que se muestran en el mapa
const SVG_NS = "http://www.w3.org/2000/svg";
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Qué implica cada estado para quien usa el atlas. Complementa la definición corta del catálogo
// (statuses[].meaning) con una lectura práctica; no reemplaza ni contradice esa definición.
const STATUS_HELP = {
  IMPLEMENTADO: "Hay evidencia de que funciona. Se puede tomar como referencia.",
  PARCIAL: "Una parte funciona. Las tareas pendientes del nodo indican qué falta.",
  EN_DESARROLLO: "Se está trabajando en ello. Todavía no conviene darlo por disponible.",
  PENDIENTE: "No hay nada funcionando todavía; es trabajo por hacer.",
  INVESTIGAR: "Antes de decidir su estado hay que confirmar información o localizar los recursos.",
  VALIDACION_PENDIENTE: "Hay código o archivos, pero falta confirmar que funcione. No se considera verificado.",
};

const state = {
  local: null, // lo que está en el equipo y todavía no en GitHub (lo informa el monitor local)
  catalog: null,
  repo: null,
  manual: null,
  productData: { problems: null, history: null, snapshots: null, bugs: null },
  raw: {},
  refreshedAt: null,
  refreshReport: null,
  branch: null,
  nodes: new Map(),        // id -> nodo del catálogo
  parent: new Map(),       // id -> id del padre
  childrenOf: new Map(),   // id -> hijos (objetos del catálogo)
  dependents: new Map(),   // id -> ids de nodos que dependen de él
  expanded: new Set([ROOT_ID]),
  selected: null,          // nodo seleccionado (ficha de nodo)
  statusView: null,        // estado consultado (ficha de estado y filtro del mapa)
  validationView: false,   // filtro del mapa: validación pendiente (dimensión de validación)
  filterIndex: 0,          // resultado del filtro que está centrado (cuando no caben todos a la vez)
  flashId: null,
  positions: new Map(),    // id -> {x, y (centro), w, h, depth, dir} solo de nodos visibles
  items: new Map(),        // id -> {wrap, node, toggle} de los elementos del mapa
  view: { x: 0, y: 0, scale: 1 },
  mode: "map",             // "map" | "list"
  pointers: new Map(),
  drag: null,
  pinch: null,
  panelHidden: false,
  panelKey: null,
  scopeView: "general",    // "general" | "android" | "windows"
  scopeCache: null,        // {key, set}: ids visibles en la vista de plataforma actual
  neighbors: new Set(),    // nodos conectados directamente con el seleccionado (para atenuar el resto)
  preview: null,           // dependencia señalada (foco o puntero) para mostrar el camino
  trail: null,             // {from, to, kind}: camino resaltado temporalmente
  trailTimer: null,
  drawn: new Set(),        // conexiones dibujadas en el último render (para animar solo las nuevas)
  stepNode: null,          // nodo del paso actual de un recorrido
  proc: { id: null, index: 0, playing: false, speed: "normal", timer: null },
  search: { index: [], items: [], active: -1, statusCounts: {}, query: "", open: false },
};

const $ = (id) => document.getElementById(id);

// Crea un elemento. Los hijos pueden ser nodos, texto, null o listas anidadas.
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "style") node.setAttribute("style", value);
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : String(value));
  }
  appendChildren(node, children);
  return node;
}

function appendChildren(parent, children) {
  for (const child of [].concat(children)) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) appendChildren(parent, child);
    else parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

const plural = (n, one, many) => (n === 1 ? one : many);
const itemsText = (n) => `${n} ${plural(n, "ítem", "ítems")}`;
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function formatDate(iso) {
  if (!iso) return "—";
  // Fecha sin hora (AAAA-MM-DD): se formatea tal cual. Interpretarla como UTC la corre un día en Argentina.
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (dateOnly) return `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-AR", { year: "numeric", month: "2-digit", day: "2-digit" });
}

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  // Formato único dd/mm/aaaa hh:mm, igual que el resto de las fechas del Atlas.
  const date = d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const time = d.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${date} ${time}`;
}

// ---------- Índice y consultas sobre el catálogo ----------

function indexCatalog(node, parent = null) {
  state.nodes.set(node.id, node);
  state.childrenOf.set(node.id, node.children || []);
  if (parent) {
    state.parent.set(node.id, parent.id);
    if (!node.category) node.category = parent.category;
  }
  for (const dep of node.dependencies || []) {
    if (!state.dependents.has(dep)) state.dependents.set(dep, []);
    state.dependents.get(dep).push(node.id);
  }
  for (const child of node.children || []) indexCatalog(child, node);
}

const title = (id) => state.nodes.get(id)?.title ?? id;
const isLeaf = (id) => !(state.childrenOf.get(id) || []).length;
const childCount = (id) => (state.childrenOf.get(id) || []).length;
const statusLabel = (key) => state.catalog.statuses[key]?.label || key;
const statusMeaning = (key) => state.catalog.statuses[key]?.meaning || "";
const catOf = (node) => state.catalog.categories[node.category] || { label: node.category, color: "#6b7280" };
const availLabel = (key) => state.catalog.availability?.[key]?.label || key;

// Ids de la vista de plataforma actual. null = vista general (todo el árbol).
// Android/Windows: todo lo disponible en esa versión (alcance «shared», «different» o propio), su rama
// y los componentes que declara usar (includes), salvo los que están sin verificar.
// Siempre se agregan los ancestros, para que cada nodo siga siendo alcanzable desde la raíz.
function viewSet() {
  if (state.scopeView === "general") return null;
  if (state.scopeCache?.key === state.scopeView) return state.scopeCache.set;
  const set = new Set([ROOT_ID]);
  const add = (id) => {
    if (!state.nodes.has(id)) return;
    set.add(id);
    for (const a of ancestors(id)) set.add(a);
  };
  const scopeOf = (id) => state.nodes.get(id)?.platforms?.scope;
  const branch = state.scopeView === "android" ? "plat-android" : "plat-windows";
  add(branch);
  for (const id of subtreeIds(branch)) add(id);
  for (const inc of state.nodes.get(branch)?.includes || []) if (scopeOf(inc) !== "unverified") add(inc);
  const available = ["shared", "different", state.scopeView];
  for (const n of state.nodes.values()) if (available.includes(scopeOf(n.id))) add(n.id);
  state.scopeCache = { key: state.scopeView, set };
  return set;
}

function subtreeIds(id) {
  const out = [id];
  for (const c of state.childrenOf.get(id) || []) out.push(...subtreeIds(c.id));
  return out;
}

const inView = (id) => {
  const set = viewSet();
  return !set || set.has(id);
};

// Hijos visibles en la vista de plataforma actual (los que el layout y la lista deben mostrar).
const viewKids = (id) => (state.childrenOf.get(id) || []).filter((k) => inView(k.id));

// Disponibilidad por plataforma como etiqueta en el mapa y en la lista. Solo funcionalidades.
function scopePillFor(id) {
  const p = state.nodes.get(id)?.platforms;
  if (!p || !isLeaf(id) || !REL_OK.concat("unverified").includes(p.scope)) return null;
  return el("span", { class: `pill pill--av pill--av-${p.scope}`, text: availLabel(p.scope) });
}

// Nodos directamente conectados con el seleccionado: padre, hijos, dependencias, dependientes,
// relaciones tipadas y ramas de plataforma que lo incluyen (o que incluye, si el seleccionado es una rama).
function selectionNeighbors() {
  const sel = state.selected;
  const out = new Set();
  if (!sel || !state.nodes.has(sel)) return out;
  out.add(sel);
  const node = state.nodes.get(sel);
  if (state.parent.get(sel)) out.add(state.parent.get(sel));
  for (const k of state.childrenOf.get(sel) || []) out.add(k.id);
  for (const d of node.dependencies || []) out.add(d);
  for (const d of state.dependents.get(sel) || []) out.add(d);
  for (const r of node.relations || []) out.add(r.to);
  for (const pb of PLATFORM_BRANCHES) {
    const inc = state.nodes.get(pb)?.includes || [];
    if (pb === sel) inc.forEach((i) => out.add(i));
    if (inc.includes(sel)) out.add(pb);
  }
  return out;
}

function depthOf(id) {
  let d = 0;
  let c = state.parent.get(id);
  while (c) {
    d += 1;
    c = state.parent.get(c);
  }
  return d;
}

// Ancestros de un nodo, de la raíz hacia el padre.
function ancestors(id) {
  const out = [];
  let c = state.parent.get(id);
  while (c) {
    out.unshift(c);
    c = state.parent.get(c);
  }
  return out;
}

// Módulo principal al que pertenece un nodo (rama de nivel 1). Null para la raíz.
function moduleOf(id) {
  if (id === ROOT_ID) return null;
  return ancestors(id).find((a) => depthOf(a) === 1) || id;
}

function revealAncestors(id) {
  for (const a of ancestors(id)) state.expanded.add(a);
}

// Tipo de nodo para mostrar al usuario (no es un estado ni una categoría).
function kindOf(id) {
  if (id === ROOT_ID) return "Nodo central";
  if (depthOf(id) === 1) return "Módulo";
  if (!isLeaf(id)) return "Agrupador";
  if (ancestors(id).includes("provincias")) return "Provincia";
  // Las hojas que no son funcionalidades (herramientas, estructura) se nombran como tales.
  const KIND_LABEL = { funcionalidad: "Funcionalidad", herramienta: "Herramienta", estructura: "Estructura" };
  return KIND_LABEL[state.nodes.get(id)?.kind || "funcionalidad"] || "Funcionalidad";
}

// Las tarjetas cuentan solo funcionalidades (hojas con kind "funcionalidad" o sin kind).
// Herramientas y elementos de estructura se cuentan aparte. Cada funcionalidad cuenta una vez, en un solo alcance.
// Implementación y validación se cuentan por separado: cada una suma el total de funcionalidades.
function nodeStats() {
  const counts = {};
  const scopes = {};
  const kinds = { funcionalidad: 0, herramienta: 0, estructura: 0 };
  const implementation = {};
  const validation = {};
  let leaves = 0;
  let structural = 0;
  let assigned = 0;
  let implementedPendingValidation = 0;
  let pendingValidation = 0;
  const visible = [...state.nodes.values()].filter((n) => inView(n.id));
  for (const n of visible) {
    if (n.status && state.catalog.statuses[n.status]) assigned += 1;
    if (!isLeaf(n.id)) {
      structural += 1;
      continue;
    }
    const kind = n.kind || "funcionalidad";
    kinds[kind] = (kinds[kind] || 0) + 1;
    if (kind !== "funcionalidad") continue;
    leaves += 1;
    counts[n.status] = (counts[n.status] || 0) + 1;
    const scope = n.platforms?.scope || "unverified";
    scopes[scope] = (scopes[scope] || 0) + 1;
    const impl = n.implementation || "sin_dato";
    const val = n.validation || "sin_dato";
    implementation[impl] = (implementation[impl] || 0) + 1;
    validation[val] = (validation[val] || 0) + 1;
    const pending = isValidationPending(n);
    if (pending) pendingValidation += 1;
    if (impl === "completa" && pending) implementedPendingValidation += 1;
  }
  return {
    counts,
    scopes,
    kinds,
    implementation,
    validation,
    implementedPendingValidation,
    pendingValidation,
    leaves,
    structural,
    assigned,
    total: visible.length,
  };
}

function visibleIds() {
  return [...state.positions.keys()];
}

// Nodo visible y todos sus descendientes visibles.
function visibleSubtree(id) {
  return visibleIds().filter((k) => k === id || ancestors(k).includes(id));
}

// ---------- Layout del mapa ----------

// Mapa en dos lados, como un mapa mental: las ramas de la raíz alternan derecha e izquierda,
// para que la columna no sea tan alta. Cada nodo guarda su lado en `dir` (1 derecha, -1 izquierda, 0 raíz).
// Dentro de un lado, los hijos visibles se apilan y el padre se centra sobre ellos.
function computeLayout() {
  state.positions.clear();
  const placeNode = (id, depth, dir, cursor) => {
    const kids = state.expanded.has(id) ? viewKids(id) : [];
    const size = depth === 1 ? DIMS.branch : DIMS.item;
    let y;
    if (!kids.length) {
      y = cursor.y + size.h / 2;
      cursor.y += size.h + DIMS.gap;
    } else {
      cursor.y += DIMS.group;
      const ys = kids.map((k) => placeNode(k.id, depth + 1, dir, cursor));
      y = (ys[0] + ys[ys.length - 1]) / 2;
      cursor.y += DIMS.group;
    }
    const xc = dir * depth * DIMS.xStep; // centro horizontal del nodo
    state.positions.set(id, { x: xc - size.w / 2, y, w: size.w, h: size.h, depth, dir });
    return y;
  };

  const rootKids = state.expanded.has(ROOT_ID) ? viewKids(ROOT_ID) : [];
  const right = { y: EDGE };
  const left = { y: EDGE };
  rootKids.forEach((k, i) => {
    if (i % 2 === 0) placeNode(k.id, 1, 1, right);
    else placeNode(k.id, 1, -1, left);
  });
  // La columna más corta se centra respecto de la más alta, para que el mapa quede equilibrado.
  const shortDir = right.y < left.y ? 1 : -1;
  const offset = Math.abs(right.y - left.y) / 2;
  for (const p of state.positions.values()) if (p.dir === shortDir) p.y += offset;
  const rootY = (EDGE + Math.max(EDGE, Math.max(right.y, left.y) - DIMS.gap)) / 2;
  state.positions.set(ROOT_ID, { x: -DIMS.root.w / 2, y: rootY, w: DIMS.root.w, h: DIMS.root.h, depth: 0, dir: 0 });

  // Desplaza todo para que el mapa empiece en el margen (no quedan coordenadas negativas).
  let minX = Infinity;
  let minY = Infinity;
  for (const p of state.positions.values()) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y - p.h / 2);
  }
  for (const p of state.positions.values()) {
    p.x += EDGE - minX;
    p.y += EDGE - minY;
  }
}

// ---------- Mapa: elementos, conexiones y vista ----------

function buildItem(id) {
  const node = state.nodes.get(id);
  const isRoot = id === ROOT_ID;
  const kind = isRoot ? "root" : depthOf(id) === 1 ? "branch" : "item";
  // El contador y el «+» se crean si el nodo tiene hijos en el catálogo; updateItem los oculta según la vista.
  const count = childCount(id) ? el("span", { class: "node__count" }) : null;
  const body = el("div", { class: `node node--${kind}`, role: "button", tabindex: "0", "data-id": id, "data-status": node.status }, [
    el("div", { class: "node__title", text: node.title }),
    isRoot && node.subtitle ? el("div", { class: "node__sub", text: node.subtitle }) : null,
    el("div", { class: "node__meta" }, [
      el("span", { class: `pill pill--s-${node.status}`, text: statusLabel(node.status) }),
      scopePillFor(id),
      count,
    ]),
  ]);
  body.addEventListener("click", () => select(id));
  body.addEventListener("keydown", (event) => onNodeKey(event, id));

  const wrap = el("div", { class: `item${reduceMotion.matches ? "" : " item--enter"}`, "data-id": id });
  let toggle = null;
  if (!isRoot && childCount(id)) {
    toggle = el("button", { type: "button", class: "toggle" });
    toggle.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleNode(id);
    });
    wrap.append(toggle);
  }
  const flag = isRoot ? null : el("span", { class: "item__flag", "aria-hidden": "true", hidden: true });
  wrap.append(body, ...(flag ? [flag] : []));
  return { wrap, node: body, toggle, count, flag };
}

function updateItem(id, item, p) {
  const node = state.nodes.get(id);
  const { wrap, node: body, toggle, count, flag } = item;
  wrap.style.left = `${p.x}px`;
  wrap.style.top = `${p.y - p.h / 2}px`;
  wrap.style.width = `${p.w}px`;
  wrap.style.height = `${p.h}px`;

  const cat = catOf(node);
  body.classList.toggle("is-match", isFilterHit(id));
  body.classList.toggle("is-leaf", viewKids(id).length === 0);
  const os = osOf(id);
  if (os) body.dataset.os = os;
  else delete body.dataset.os;
  body.classList.toggle("is-step", state.stepNode === id);
  body.setAttribute("aria-current", state.selected === id ? "true" : "false");
  body.title = `${node.title} — ${statusMeaning(node.status)}`;
  wrap.classList.toggle("is-out", filterActive() && !isFilterHit(id));
  wrap.classList.toggle("is-dim", !filterActive() && state.selected !== null && !state.stepNode && !state.neighbors.has(id));

  const kids = viewKids(id).length;
  const open = state.expanded.has(id);
  let label = `${node.title}. Estado: ${statusLabel(node.status)}. Categoría: ${cat.label}.`;
  const scope = node.platforms?.scope;
  if (scope && scope !== "na" && isLeaf(id)) label += ` Disponibilidad: ${availLabel(scope)}.`;
  if (kids) label += ` ${depthOf(id) === 1 ? `${countText(id, kids)}. ` : ""}${itemsText(kids)}, ${open ? "expandido" : "contraído"}.`;
  const local = localFlag(id);
  if (flag) {
    flag.textContent = local;
    flag.hidden = !local;
  }
  body.setAttribute("aria-label", local ? `${label} En tu compu: ${local}.` : label);
  if (count) {
    count.textContent = countText(id, kids);
    count.hidden = kids === 0;
  }

  if (toggle) {
    toggle.hidden = kids === 0;
    toggle.textContent = open ? "−" : "+";
    toggle.title = open ? "Contraer" : "Expandir";
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", `${open ? "Contraer" : "Expandir"} ${node.title}`);
  }
}

// ---------- Cambios que están en el equipo y todavía no en GitHub ----------

const localOf = (id) => state.local?.porNodo?.[id] || null;
const flaggedBelow = (id) => (state.childrenOf.get(id) || []).flatMap((k) => [...(localOf(k.id) ? [k.id] : []), ...flaggedBelow(k.id)]);

// Marca corta de una tarjeta. Los agrupadores cuentan cuántas de sus tarjetas tienen cambios.
function localFlag(id) {
  if (!state.local || id === ROOT_ID) return "";
  const below = flaggedBelow(id).length;
  if (below) return `${below} con cambios locales`;
  const own = localOf(id);
  if (!own) return "";
  if (own.sinPublicar.total && own.sinCommit.total) return "Cambios locales";
  return own.sinPublicar.total ? "Sin publicar" : "Sin commit";
}

const openLocal = () => document.getElementById("local-project")?.click();

function localSection(id) {
  const own = localOf(id);
  const below = flaggedBelow(id);
  if (!own && !below.length) return [];
  const group = (title, g) =>
    g?.total
      ? [
          el("p", { text: `${title} (${g.total} ${g.total === 1 ? "archivo" : "archivos"}):` }),
          ...g.archivos.map((p) => el("div", {}, [el("code", { class: "path", text: p })])),
          g.total > g.archivos.length ? el("p", { class: "muted", text: `y ${g.total - g.archivos.length} más.` }) : null,
        ]
      : [];
  return [
    section(
      "En tu compu, todavía no en GitHub",
      el("div", {}, [
        ...group("En commits sin publicar", own?.sinPublicar),
        ...group("Sin commit", own?.sinCommit),
        below.length ? el("div", { class: "chips" }, below.map((k) => chipFor(k))) : null,
        el("p", { class: "muted", text: "Son archivos que cambiaron. No indica que la función ande: el estado de la tarjeta no cambia solo." }),
      ])
    ),
  ];
}

// Resumen para la ficha inicial.
function localOverview() {
  const l = state.local;
  if (!l || (!l.commits?.length && !l.archivosSinCommit)) return [];
  const commits = l.commits?.length || 0;
  const cards = Object.keys(l.porNodo).length;
  return [
    section(
      "En tu compu, todavía no en GitHub",
      el("div", {}, [
        el("p", { text: `${commits} ${commits === 1 ? "commit" : "commits"} sin publicar y ${l.archivosSinCommit} archivos sin commit. ${cards} tarjetas tienen cambios; ${l.sinTarjeta.total} archivos no corresponden a ninguna.` }),
        el("div", { class: "detail-actions" }, [el("button", { type: "button", class: "btn", text: "Ver detalle", onclick: openLocal })]),
      ])
    ),
  ];
}

// Plataforma a la que pertenece un nodo («android», «windows» o null): su rama o su disponibilidad exclusiva.
function osOf(id) {
  if (!id || !state.nodes.has(id)) return null;
  const branch = [...ancestors(id), id].find((x) => PLATFORM_BRANCHES.includes(x));
  if (branch) return branch === "plat-android" ? "android" : "windows";
  const scope = state.nodes.get(id).platforms?.scope;
  return scope === "android" || scope === "windows" ? scope : null;
}

// Texto de conteo de una tarjeta. En los módulos dice cuántas funcionalidades están implementadas.
function countText(id, kids) {
  if (depthOf(id) === 1) {
    const features = subtreeIds(id).filter((k) => isLeaf(k) && inView(k) && (state.nodes.get(k).kind || "funcionalidad") === "funcionalidad");
    if (features.length) {
      const done = features.filter((k) => state.nodes.get(k).status === "IMPLEMENTADO").length;
      return `${done} de ${features.length} ${plural(features.length, "implementada", "implementadas")}`;
    }
  }
  return itemsText(kids);
}

// Reutiliza los elementos existentes para no perder el foco del teclado al re-renderizar.
function renderMap() {
  state.neighbors = selectionNeighbors();
  computeLayout();
  const layer = $("nodes");
  const seen = new Set();
  for (const [id, p] of state.positions) {
    seen.add(id);
    let item = state.items.get(id);
    if (!item) {
      item = buildItem(id);
      state.items.set(id, item);
      layer.append(item.wrap);
    }
    updateItem(id, item, p);
  }
  for (const [id, item] of state.items) {
    if (!seen.has(id)) {
      item.wrap.remove();
      state.items.delete(id);
    }
  }
  drawLinks();
  applyView();
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

// Curva entre dos nodos: sale del borde del origen y llega al borde del destino, según el lado en que esté el destino.
function linkD(a, b) {
  const toRight = b.x >= a.x;
  const x1 = toRight ? a.x + a.w : a.x;
  const x2 = toRight ? b.x : b.x + b.w;
  const mx = (x1 + x2) / 2;
  return `M${x1},${a.y} C${mx},${a.y} ${mx},${b.y} ${x2},${b.y}`;
}

// Conexiones del mapa, por tipo (ver relationKinds en el catálogo):
// contención (árbol), ramas de plataforma, dependencias y relaciones tipadas (solo las del seleccionado),
// y el camino resaltado (trail/preview). Solo se dibujan conexiones entre nodos visibles.
// Las conexiones nuevas se animan (trazo progresivo o aparición); las que ya estaban no se repiten.
function drawLinks() {
  const svg = $("links");
  svg.replaceChildren();
  let maxX = 0;
  let maxY = 0;
  for (const p of state.positions.values()) {
    maxX = Math.max(maxX, p.x + p.w);
    maxY = Math.max(maxY, p.y + p.h / 2);
  }
  svg.setAttribute("width", String(maxX + 40));
  svg.setAttribute("height", String(maxY + 40));
  svg.setAttribute("viewBox", `0 0 ${maxX + 40} ${maxY + 40}`);

  const sel = state.selected;
  const motion = !reduceMotion.matches;
  const now = new Set();
  const dots = [];

  // Dibuja una conexión. `kind` define su estilo. Sin flechas: la dirección la dan el orden del árbol y el punto en movimiento.
  const draw = (key, a, b, kind, { active = false, trail = false } = {}) => {
    const pa = state.positions.get(a);
    const pb = state.positions.get(b);
    if (!pa || !pb) return;
    now.add(key);
    const d = linkD(pa, pb);
    const classes = [`link`, `link--${kind}`];
    if (active) classes.push("is-active");
    else if (sel !== null || state.trail) classes.push("is-dim");
    if (trail) classes.push("is-trail");
    // Las conexiones del nodo elegido toman el color de su plataforma.
    if (active && osOf(sel)) classes.push(`os-${osOf(sel)}`);
    const fresh = motion && !state.drawn.has(key);
    // Trazo progresivo para conexiones de árbol y dependencias sólidas; el resto aparece con fundido.
    if (fresh) classes.push(kind === "contain" || kind === "technical" ? "link--draw" : "link--fade");
    // pathLength="1" es solo para la animación de trazo: en el resto anularía el punteado.
    const attrs = { d, class: classes.join(" ") };
    if (classes.includes("link--draw")) attrs.pathLength = "1";
    svg.append(svgEl("path", attrs));
    if (motion && trail) dots.push(flowDot(d));
  };

  // 1. Árbol: cada hijo visible se une a su padre visible.
  for (const [id] of state.positions) {
    const pid = state.parent.get(id);
    if (!pid || !state.positions.has(pid)) continue;
    const kind = state.nodes.get(id)?.status === "EN_DESARROLLO" ? "dev" : "contain";
    draw(`c:${id}`, pid, id, kind, { active: sel === id || sel === pid });
  }

  // 2. Bifurcación: cada rama de plataforma se une a los componentes que declara usar.
  // En la vista general solo se dibujan cuando la rama o el componente están seleccionados: evita cruzar el mapa.
  for (const pb of PLATFORM_BRANCHES) {
    if (!state.positions.has(pb)) continue;
    for (const inc of state.nodes.get(pb)?.includes || []) {
      const relevant = state.scopeView !== "general" || sel === pb || sel === inc;
      if (!relevant) continue;
      draw(`p:${pb}:${inc}`, pb, inc, "platform", { active: sel === pb || sel === inc });
    }
  }

  // 3. Dependencias y relaciones tipadas del seleccionado, con flecha hacia el nodo relacionado.
  if (sel && state.nodes.has(sel)) {
    const node = state.nodes.get(sel);
    for (const d of node.dependencies || []) draw(`d:${sel}:${d}`, sel, d, "technical", { active: true });
    for (const d of state.dependents.get(sel) || []) draw(`u:${d}:${sel}`, d, sel, "technical", { active: true });
    for (const r of node.relations || []) {
      const kind = state.catalog.relationKinds?.[r.kind] ? r.kind : "conceptual";
      draw(`r:${sel}:${r.to}:${kind}`, sel, r.to, kind, { active: true });
    }
  }

  // 4. Camino resaltado: tras navegar por una dependencia, o al señalarla en la ficha.
  const path = state.trail || (sel && state.preview && state.preview !== sel ? { from: sel, to: state.preview, kind: "technical" } : null);
  if (path) draw(`trail:${path.from}:${path.to}`, path.from, path.to, path.kind || "technical", { active: true, trail: true });

  svg.append(...dots);
  state.drawn = now;
}

// Punto pequeño que recorre un camino dos veces y desaparece: indica la dirección del camino resaltado.
function flowDot(d) {
  const dot = svgEl("circle", { r: "3", class: "flow-dot" });
  dot.append(svgEl("animateMotion", { dur: "1.2s", repeatCount: "2", fill: "remove", path: d }));
  return dot;
}

// Vecinos del seleccionado: el resto de nodos y conexiones se atenúa (no se oculta).
function setPreview(id) {
  if (state.preview === id) return;
  state.preview = id;
  drawLinks();
}

function showTrail(from, to) {
  state.trail = { from, to, kind: "technical" };
  clearTimeout(state.trailTimer);
  state.trailTimer = setTimeout(() => {
    state.trail = null;
    drawLinks();
  }, 1800);
  drawLinks();
}

function applyView() {
  const { x, y, scale } = state.view;
  $("world").style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  $("world").classList.toggle("is-far", scale < 0.6);
  document.documentElement.style.setProperty("--s", String(scale));
}

// Área útil del mapa en coordenadas del visor. Descuenta la parte tapada por la hoja inferior
// y la franja de los controles flotantes.
function usableArea() {
  const vp = $("viewport");
  let covered = 0;
  if (MQ.sheet.matches && $("panel").classList.contains("is-open")) {
    const sheetTop = window.innerHeight - $("panel").offsetHeight;
    const rect = vp.getBoundingClientRect();
    covered = Math.max(0, Math.min(rect.height, rect.bottom - sheetTop));
  }
  const controls = $("map-controls");
  // En la vista general de escritorio los controles flotan en el hueco central: ahí no se les reserva alto.
  const centerFree = MQ.wide.matches && state.expanded.size <= 1;
  if (!centerFree && controls && getComputedStyle(controls).display !== "none") {
    covered = Math.max(covered, controls.offsetHeight + 24);
  }
  return { w: vp.clientWidth, h: vp.clientHeight - covered };
}

function boxOf(ids) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const id of ids) {
    const p = state.positions.get(id);
    if (!p) continue;
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x + p.w);
    minY = Math.min(minY, p.y - p.h / 2);
    maxY = Math.max(maxY, p.y + p.h / 2);
  }
  return { minX, maxX, minY, maxY };
}

// Encuadra una caja completa en el área útil (ajustar a pantalla).
// opts.minScale: solo para resultados de un filtro, que deben verse completos aunque la escala baje de la legible.
function fitBox(box, opts = {}) {
  if (!Number.isFinite(box.minX)) return;
  const { w, h } = usableArea();
  const bw = box.maxX - box.minX;
  const bh = box.maxY - box.minY;
  const fit = Math.min((w - 2 * DIMS.pad) / bw, (h - 2 * DIMS.pad) / bh);
  const floor = opts.minScale ?? DIMS.fitMin;
  const scale = Math.min(Math.max(fit, floor), DIMS.fitMax);
  state.view.scale = scale;
  state.view.x = w / 2 - ((box.minX + box.maxX) / 2) * scale;
  // Si no entra todo a escala legible, la vista arranca centrada en la raíz (y no en el medio del conjunto), para leer el primer nivel.
  const root = state.positions.get(ROOT_ID);
  const centerY = !opts.minScale && fit < DIMS.fitMin && root ? root.y : (box.minY + box.maxY) / 2;
  state.view.y = h / 2 - centerY * scale;
  applyView();
}

// Desplaza lo mínimo necesario para que una caja quede visible, sin cambiar el zoom.
// Devuelve false si la caja no entra en la pantalla con el zoom actual.
function revealBox(box) {
  if (!Number.isFinite(box.minX)) return true;
  const { w, h } = usableArea();
  const s = state.view.scale;
  const pad = 16;
  const left = box.minX * s + state.view.x;
  const right = box.maxX * s + state.view.x;
  const top = box.minY * s + state.view.y;
  const bottom = box.maxY * s + state.view.y;
  if (right - left > w - 2 * pad || bottom - top > h - 2 * pad) return false;
  let dx = 0;
  let dy = 0;
  if (left < pad) dx = pad - left;
  else if (right > w - pad) dx = w - pad - right;
  if (top < pad) dy = pad - top;
  else if (bottom > h - pad) dy = h - pad - bottom;
  state.view.x += dx;
  state.view.y += dy;
  applyView();
  return true;
}

// Centra un nodo sin encuadrar su subárbol. Nunca reduce el zoom por debajo de la escala de legibilidad.
function centerOn(id) {
  const p = state.positions.get(id);
  if (!p) return;
  const { w, h } = usableArea();
  const readable = MQ.phone.matches ? DIMS.readablePhone : DIMS.readableWide;
  const scale = Math.min(DIMS.zoomMax, Math.max(state.view.scale, readable));
  state.view.scale = scale;
  state.view.x = w / 2 - (p.x + p.w / 2) * scale;
  state.view.y = h / 2 - p.y * scale;
  applyView();
}

// Mantiene el contexto: si el nodo ya está a la vista, el mapa no se mueve.
function keepInView(id) {
  const ids = visibleSubtree(id);
  if (!revealBox(boxOf(ids))) centerOn(id);
}

function zoomAt(px, py, factor) {
  const { x, y, scale } = state.view;
  const next = Math.min(DIMS.zoomMax, Math.max(DIMS.zoomMin, scale * factor));
  const f = next / scale;
  state.view.x = px - (px - x) * f;
  state.view.y = py - (py - y) * f;
  state.view.scale = next;
  applyView();
}

function zoomCenter(factor) {
  const { w, h } = usableArea();
  zoomAt(w / 2, h / 2, factor);
}

// Recentra según el contexto actual: el nodo seleccionado o la vista general.
function recenter() {
  if (state.mode !== "map") return;
  if (state.selected) centerOn(state.selected);
  else fitBox(boxOf(visibleIds()));
}

// Quita la selección y el resaltado, como «Vista general», pero sin cambiar el zoom ni la posición del mapa.
function clearHighlight() {
  if (!state.selected && !state.statusView && !state.trail && !state.preview) return;
  state.selected = null;
  state.statusView = null; state.validationView = false;
  if ($("process").hidden) state.trail = null; // el camino de un recorrido abierto se mantiene
  clearTimeout(state.trailTimer);
  renderAll();
  if (MQ.sheet.matches) closeSheet();
}

function setupViewport() {
  const vp = $("viewport");

  // Un toque (sin arrastrar) sobre el fondo del mapa restaura el resaltado de todos los nodos y conexiones.
  let tap = null;
  vp.addEventListener("pointerdown", (event) => {
    tap = { id: event.pointerId, x: event.clientX, y: event.clientY, onItem: Boolean(event.target.closest(".item, .map-controls")) };
  });
  vp.addEventListener("pointerup", (event) => {
    if (!tap || tap.id !== event.pointerId || tap.onItem) return;
    const moved = Math.hypot(event.clientX - tap.x, event.clientY - tap.y);
    tap = null;
    if (moved <= 6) clearHighlight();
  });

  vp.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const rect = vp.getBoundingClientRect();
      zoomAt(event.clientX - rect.left, event.clientY - rect.top, event.deltaY < 0 ? 1.12 : 1 / 1.12);
    },
    { passive: false }
  );

  // Arrastrar el mapa no debe seleccionar texto ni iniciar un arrastre nativo (Edge lo hacía).
  vp.addEventListener("selectstart", (event) => event.preventDefault());
  vp.addEventListener("dragstart", (event) => event.preventDefault());

  vp.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".item, .map-controls")) return;
    window.getSelection()?.removeAllRanges();
    vp.setPointerCapture(event.pointerId);
    state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    vp.classList.add("is-dragging");
    if (state.pointers.size === 1) {
      state.drag = { x: state.view.x, y: state.view.y, px: event.clientX, py: event.clientY };
    }
    if (state.pointers.size === 2) {
      const [a, b] = [...state.pointers.values()];
      state.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale: state.view.scale };
    }
  });

  vp.addEventListener("pointermove", (event) => {
    if (!state.pointers.has(event.pointerId)) return;
    state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (state.pointers.size === 1 && state.drag) {
      state.view.x = state.drag.x + (event.clientX - state.drag.px);
      state.view.y = state.drag.y + (event.clientY - state.drag.py);
      applyView();
    } else if (state.pointers.size === 2 && state.pinch) {
      const [a, b] = [...state.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const target = Math.min(DIMS.zoomMax, Math.max(DIMS.zoomMin, state.pinch.scale * (dist / state.pinch.dist)));
      const rect = vp.getBoundingClientRect();
      zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, target / state.view.scale);
    }
  });

  const end = (event) => {
    state.pointers.delete(event.pointerId);
    if (state.pointers.size === 0) {
      vp.classList.remove("is-dragging");
      state.drag = null;
      state.pinch = null;
    }
  };
  vp.addEventListener("pointerup", end);
  vp.addEventListener("pointercancel", end);
}

// ---------- Selección, navegación y expansión ----------

function focusItem(id) {
  state.items.get(id)?.node.focus({ preventScroll: true });
}

function openSheet() {
  $("panel").classList.add("is-open");
}

function closeSheet() {
  $("panel").classList.remove("is-open");
}

// Resalta brevemente un nodo para mostrar dónde está dentro del ecosistema.
function flash(id) {
  const targets = [state.items.get(id)?.node, $("tree").querySelector(`[data-key="t:${CSS.escape(id)}"]`)].filter(Boolean);
  for (const t of targets) t.classList.add("is-flash");
  setTimeout(() => {
    for (const t of targets) t.classList.remove("is-flash");
  }, 2200);
}

// Clic en un nodo o fila: selecciona y muestra su ficha. No mueve el mapa.
function select(id) {
  if (!state.nodes.has(id)) return;
  state.selected = id;
  state.statusView = null; state.validationView = false;
  renderAll();
  ensurePanelVisible();
}

// Navegación con destino (búsqueda, relaciones, migas): revela el camino, centra y resalta.
// trail: si viene desde una dependencia, resalta el camino entre el nodo anterior y el nuevo.
function goTo(id, { focus = false, trail = false } = {}) {
  if (!state.nodes.has(id)) return;
  const from = state.selected;
  // Un destino fuera de la vista de plataforma obliga a volver a la vista general para mostrarlo.
  if (!inView(id)) setScopeState("general");
  revealAncestors(id);
  state.selected = id;
  state.statusView = null; state.validationView = false;
  renderAll();
  ensurePanelVisible();
  if (state.mode === "map") {
    centerOn(id);
    if (focus) focusItem(id);
  } else {
    scrollRowIntoView(id);
  }
  if (trail && from && from !== id && state.positions.has(from)) showTrail(from, id);
  flash(id);
}

// Cambia la vista de plataforma sin dibujar: sincroniza botones, nota y caché.
function setScopeState(scope) {
  $("explorer").dataset.scope = scope;
  state.scopeView = scope;
  state.scopeCache = null;
  document.querySelectorAll("[data-scope]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.scope === scope));
  });
  if ($("stat-grid").childElementCount) renderStats();
  // En la vista General la bifurcación ya se ve en el mapa; la nota aparece solo en las vistas filtradas.
  $("scope-note").textContent = scope === "general" ? "" : SCOPE_NOTES[scope];
}

// Vista de plataforma elegida por el usuario: el mapa se reencuadra a lo que queda visible.
function setScope(scope) {
  if (scope === state.scopeView) return;
  setScopeState(scope);
  if (state.selected && !inView(state.selected)) state.selected = null;
  if (state.statusView) state.statusView = null; state.validationView = false;
  renderAll();
  if (state.mode === "map") fitBox(boxOf(visibleIds()));
}

// Muestra la ficha de un estado y resalta en el mapa los nodos visibles con ese estado.
// Filtro activo del mapa, o null. Los criterios viven en assets/filter-model.mjs.
function currentFilter() {
  if (state.statusView) return { type: "status", key: state.statusView };
  if (state.validationView) return { type: "validation" };
  return null;
}
const filterActive = () => currentFilter() !== null;
// Coincide con el filtro actual y está en la vista de plataforma. Las ramas no coinciden: se atenúan, no se ocultan.
const isFilterHit = (id) => matchesFilter(state.nodes.get(id), currentFilter(), { leaf: isLeaf(id), inView: inView(id) });

// Resultados del filtro, en orden del catálogo.
function filterHitIds() {
  return filterActive() ? [...state.nodes.keys()].filter(isFilterHit) : [];
}

// Aplica un filtro: muestra el mapa, expande las ramas necesarias y resalta los coincidentes.
// Si todos caben a escala 0,5 se encuadran juntos; si no, se centra el primero y se recorren con Anterior/Siguiente.
function applyFilter(filter) {
  state.statusView = filter?.type === "status" ? filter.key : null;
  state.validationView = filter?.type === "validation";
  state.selected = null;
  state.filterIndex = 0;
  const hits = filterHitIds();
  hits.forEach(revealAncestors);
  setMode("map");
  renderAll();
  ensurePanelVisible();
  if (!hits.length) return;
  const box = boxOf(hits);
  const { w, h } = usableArea();
  const fitAt = Math.min((w - 2 * DIMS.pad) / (box.maxX - box.minX), (h - 2 * DIMS.pad) / (box.maxY - box.minY));
  if (fitAt >= 0.5) fitBox(box, { minScale: 0.5 });
  else centerOn(hits[0]);
}

// Pasa al resultado anterior o siguiente del filtro (circular) y lo centra.
function stepFilter(delta) {
  const hits = filterHitIds();
  if (!hits.length) return;
  state.filterIndex = (state.filterIndex + delta + hits.length) % hits.length;
  centerOn(hits[state.filterIndex]);
  renderLocation();
}

// Indicador de estado: muestra la ficha del estado y resalta sus funcionalidades.
// «Validación pendiente» es la dimensión de validación: no es un estado de implementación.
function showStatus(key) {
  if (!state.catalog.statuses[key]) return;
  if (key === "VALIDACION_PENDIENTE") return applyFilter({ type: "validation" });
  applyFilter({ type: "status", key });
}

function toggleNode(id) {
  if (state.expanded.has(id)) state.expanded.delete(id);
  else state.expanded.add(id);
  renderAll();
  if (state.mode === "map") keepInView(id);
}

// Motivo por el que "Expandir rama" no puede usarse; null si puede.
function expandBlockReason() {
  const id = state.selected;
  if (state.statusView) return "Seleccioná una rama en el mapa o en la lista. Ahora estás viendo un estado.";
  if (!id) return "Seleccioná una rama en el mapa o en la lista para expandirla.";
  if (!state.positions.has(id)) return "La rama seleccionada no está visible. Seleccioná otra o usá «Vista general».";
  if (id === ROOT_ID) return "La raíz ya muestra sus ramas. Seleccioná una rama principal.";
  if (!viewKids(id).length) return `«${title(id)}» no tiene ítems para desplegar en esta vista. Seleccioná una rama con «+».`;
  if (state.expanded.has(id)) return `«${title(id)}» ya está expandida. Usá «+» en sus ítems para profundizar.`;
  return null;
}

function updateExpandControl() {
  const reason = expandBlockReason();
  $("expand-branch").disabled = reason !== null;
  $("expand-branch").hidden = reason !== null;
}

function expandSelected() {
  if (expandBlockReason() !== null) return;
  state.expanded.add(state.selected);
  renderAll();
  if (state.mode === "map") keepInView(state.selected);
}

function collapseAll() {
  state.expanded = new Set([ROOT_ID]);
  if (state.selected && !state.positions.has(state.selected)) state.selected = null;
  renderAll();
  if (state.mode === "map") recenter();
}

// Vuelve a la vista general: ecosistema completo, sin selección ni estado consultado.
function goOverview() {
  state.selected = null;
  state.statusView = null; state.validationView = false;
  renderAll();
  closeSheet();
  if (state.mode === "map") fitBox(boxOf(visibleIds()));
  else $("tree").scrollTop = 0;
}

// Teclado sobre los nodos del mapa: Enter/Espacio selecciona; flechas navegan la jerarquía.
function onNodeKey(event, id) {
  const key = event.key;
  const kids = viewKids(id);
  const open = state.expanded.has(id);
  const moveTo = (target) => {
    focusItem(target);
    centerOn(target);
  };
  // "Hacia afuera" es la flecha que aleja del centro: derecha en el lado derecho, izquierda en el izquierdo.
  const side = state.positions.get(id)?.dir ?? 1;
  const outward = side < 0 ? "ArrowLeft" : "ArrowRight";
  const inward = side < 0 ? "ArrowRight" : "ArrowLeft";
  if (key === "Enter" || key === " ") {
    event.preventDefault();
    select(id);
  } else if (key === outward) {
    event.preventDefault();
    if (kids.length && !open) toggleNode(id);
    else if (kids.length) moveTo(kids[0].id);
  } else if (key === inward) {
    event.preventDefault();
    if (open && kids.length) toggleNode(id);
    else if (state.parent.get(id)) moveTo(state.parent.get(id));
  } else if (key === "ArrowDown" || key === "ArrowUp") {
    event.preventDefault();
    const depth = depthOf(id);
    const siblings = visibleIds()
      .filter((k) => depthOf(k) === depth)
      .sort((a, b) => state.positions.get(a).y - state.positions.get(b).y);
    const i = siblings.indexOf(id) + (key === "ArrowDown" ? 1 : -1);
    if (siblings[i]) moveTo(siblings[i]);
  }
}

// ---------- Lista jerárquica (vista móvil) ----------

function rowEl(id, depth) {
  const node = state.nodes.get(id);
  const kids = viewKids(id).length;
  const open = state.expanded.has(id);
  const toggle =
    kids && id !== ROOT_ID
      ? el(
          "button",
          {
            type: "button",
            class: "tree-toggle",
            "data-key": `g:${id}`,
            "aria-expanded": String(open),
            "aria-label": `${open ? "Contraer" : "Expandir"} ${node.title}`,
            onclick: () => toggleNode(id),
          },
          open ? "−" : "+"
        )
      : el("span", { class: "tree-spacer", "aria-hidden": "true" });
  const main = el(
    "button",
    {
      type: "button",
      class: `tree-main${id === ROOT_ID ? " tree-main--root" : ""}${isFilterHit(id) ? " is-match" : ""}`,
      "data-key": `t:${id}`,
      "aria-current": state.selected === id ? "true" : null,
      "data-status": node.status,
      "data-os": osOf(id),
      title: `${node.title} — ${statusMeaning(node.status)}`,
      onclick: () => select(id),
    },
    [
      el("span", { class: "tree-title", text: node.title }),
      el("span", { class: "tree-main__meta" }, [
        el("span", { class: `pill pill--s-${node.status}`, text: statusLabel(node.status) }),
        localFlag(id) ? el("span", { class: "local-tag", text: localFlag(id) }) : null,
        kids ? el("span", { class: "node__count", text: countText(id, kids) }) : null,
        scopePillFor(id),
      ]),
    ]
  );
  return el("div", { class: "tree-row", style: `--depth:${depth}` }, [toggle, main]);
}

function childrenList(parentId, depth) {
  const ul = el("ul", { class: "tree-group" });
  for (const child of viewKids(parentId)) {
    const li = el("li", {}, [rowEl(child.id, depth)]);
    if (state.expanded.has(child.id) && viewKids(child.id).length) li.append(childrenList(child.id, depth + 1));
    ul.append(li);
  }
  return ul;
}

// La lista se reconstruye en cada cambio; el foco se devuelve al mismo control por data-key.
function renderList() {
  const tree = $("tree");
  const focusKey = tree.contains(document.activeElement) ? document.activeElement.dataset.key : null;
  tree.replaceChildren(el("ul", { class: "tree-root" }, [el("li", {}, [rowEl(ROOT_ID, 0), childrenList(ROOT_ID, 1)])]));
  if (focusKey) tree.querySelector(`[data-key="${CSS.escape(focusKey)}"]`)?.focus({ preventScroll: true });
}

function scrollRowIntoView(id) {
  const row = $("tree").querySelector(`[data-key="t:${CSS.escape(id)}"]`);
  if (!row) return;
  row.focus({ preventScroll: true });
  row.scrollIntoView({ block: "start" });
}

// ---------- Ubicación (migas) ----------

function renderLocation() {
  const nav = $("location");
  const parts = [el("span", { class: "location__label", text: "Ubicación" })];
  if (filterActive()) {
      const label = state.statusView ? `Estado: ${statusLabel(state.statusView)}` : "Validación pendiente";
    const total = filterHitIds().length;
    parts.push(
      el("strong", { class: "location__here", text: label }),
      el("span", { class: "location__hint", text: total ? `${total} ${plural(total, "funcionalidad", "funcionalidades")} en esta vista` : "Ninguna funcionalidad de este filtro en la vista actual" })
    );
    if (total > 1) {
      parts.push(
        el("button", { type: "button", class: "btn btn--ghost location__step", text: "Anterior", "aria-label": "Resultado anterior del filtro", onclick: () => stepFilter(-1) }),
        el("span", { class: "location__hint", text: `${state.filterIndex + 1} de ${total}` }),
        el("button", { type: "button", class: "btn btn--ghost location__step", text: "Siguiente", "aria-label": "Resultado siguiente del filtro", onclick: () => stepFilter(1) })
      );
    }
    parts.push(el("button", { type: "button", class: "btn btn--ghost location__clear", text: "Quitar filtro", onclick: goOverview }));
  } else if (state.selected) {
    const chain = [...ancestors(state.selected), state.selected];
    chain.forEach((cid, i) => {
      if (i) parts.push(el("span", { class: "location__sep", "aria-hidden": "true", text: "→" }));
      if (i === chain.length - 1) {
        parts.push(el("strong", { class: "location__here", "aria-current": "location", text: title(cid) }));
      } else {
        parts.push(el("button", { type: "button", class: "crumb", text: title(cid), onclick: () => goTo(cid) }));
      }
    });
  } else {
    parts.push(el("strong", { class: "location__here", text: "Vista general del ecosistema" }));
  }
  nav.replaceChildren(...parts);
  // Sin selección ni filtro no hay ubicación que mostrar; con un nodo elegido, el aviso de la vista sobra.
  const located = filterActive() || state.selected !== null;
  nav.hidden = !located;
  $("scope-note").hidden = located;
  nav.parentElement.hidden = !located && !$("scope-note").textContent;
}

// ---------- Fichas de información ----------

function section(heading, body) {
  return el("section", { class: "card" }, [el("h3", { text: heading }), body]);
}

const emptyP = (text) => el("p", { class: "empty", text });
// Sección plegada: información de consulta que no hace falta ver de entrada.
const folded = (heading, body) => el("details", { class: "tech" }, [el("summary", { text: heading }), el("div", { class: "tech__body" }, [body])]);

// ---------- Verificaciones manuales ----------
// Tareas que Atlas no puede comprobar por sí mismo (dispositivo, instalación, permisos, gestos).
// Se distinguen de las automatizadas con la etiqueta «Manual». Ninguna se muestra como aprobada
// salvo que su estado registrado lo diga, con fecha y origen. Todo se escribe con textContent.
const MANUAL_PLATFORM = { android: "Android", windows: "Windows", ambas: "Android y Windows", navegador: "Navegador" };

function manualTasks(nodeId) {
  const all = state.manual?.tasks || [];
  return nodeId === undefined ? all : all.filter((t) => t.nodeId === nodeId);
}

function manualStatusLabel(key) {
  return state.manual?.statuses?.[key]?.label || key;
}

// Tarjeta de una tarea: resumen visible y pasos plegados. Muestra el resultado registrado y su fecha.
function manualTaskCard(t) {
  const pendingNote = t.status === "pendiente" ? "Sin resultado registrado: no está validada." : null;
  return el("details", { class: "manual-task", "data-status": t.status }, [
    el("summary", {}, [
      el("span", { class: "manual-task__id", text: t.id }),
      el("span", { class: "manual-task__title", text: t.title }),
      el("span", { class: "pill pill--manual", text: "Manual" }),
      el("span", { class: "pill", text: MANUAL_PLATFORM[t.platform] || t.platform }),
      el("span", { class: "manual-task__status", text: manualStatusLabel(t.status) }),
    ]),
    el("div", { class: "manual-task__body" }, [
      el("p", { class: "dim__note", text: `Por qué no se automatiza: ${t.reason}` }),
      el("p", { class: "dim__note", text: "Pasos:" }),
      el("ol", {}, t.steps.map((s) => el("li", { text: s }))),
      el("p", { class: "dim__note", text: `Resultado esperado: ${t.expected}` }),
      el("p", { class: "dim__note", text: `Aprobado si: ${t.approvalCriteria}` }),
      el("p", { class: "dim__note", text: `Fallido si: ${t.failureCriteria}` }),
      el("p", { class: "dim__note", text: `Evidencia pedida: ${t.evidenceRequested}` }),
      pendingNote ? el("p", { class: "dim__note", text: pendingNote }) : null,
      t.checkedAt ? el("p", { class: "dim__note", text: `Comprobada el ${t.checkedAt}. Origen: ${t.origin}.` }) : null,
      t.result ? el("p", { class: "dim__note", text: `Resultado registrado: ${t.result}` }) : null,
      t.observations ? el("p", { class: "dim__note", text: `Observaciones: ${t.observations}` }) : null,
    ]),
  ]);
}

// Resumen general: cuántas verificaciones manuales quedan pendientes y la lista completa.
function manualOverview() {
  const all = manualTasks();
  if (!all.length) return emptyP("No hay verificaciones manuales registradas.");
  const pending = all.filter((t) => t.status === "pendiente").length;
  return el("div", {}, [
    el("p", { text: `Verificaciones manuales pendientes: ${pending} de ${all.length}. Son comprobaciones que requieren un dispositivo, una instalación o un gesto tuyo. No cuentan como validadas hasta que las confirmes.` }),
    ...all.map(manualTaskCard),
  ]);
}

// Ficha: implementación y validación por separado, con su nota de fuente o de faltante.
// Notas de implementación y validación: van plegadas en «Información técnica».
function dimNotes(node) {
  const out = [];
  if (node.implementationNote) out.push(el("p", { class: "muted", text: plainText(node.implementationNote) }));
  if (node.validationNote) out.push(el("p", { class: "muted", text: plainText(node.validationNote) }));
  return out.length ? [el("h4", { text: "Notas de implementación y validación" }), ...out] : [];
}

// Códigos internos (EN_DESARROLLO, etc.) se muestran con su nombre visible en el texto.
const CODE_LABEL = {
  IMPLEMENTADO: "implementado", PARCIAL: "parcial", EN_DESARROLLO: "en desarrollo",
  PENDIENTE: "pendiente", INVESTIGAR: "investigar", VALIDACION_PENDIENTE: "validación pendiente",
};
function plainText(s) {
  return typeof s === "string" ? s.replace(/\b(VALIDACION_PENDIENTE|EN_DESARROLLO|IMPLEMENTADO|PARCIAL|PENDIENTE|INVESTIGAR)\b/g, (m) => CODE_LABEL[m]) : s;
}

// Explicación corta y en lenguaje sencillo para los casos que suelen generar dudas.
function plainStatusNote(node) {
  const val = node.validation;
  if (node.status === "EN_DESARROLLO") return "Hay trabajo iniciado. Todavía no conviene darlo por disponible.";
  if (node.status === "VALIDACION_PENDIENTE") return "Existe una implementación, pero falta confirmar que funcione. Hasta entonces no se considera verificada.";
  if (val === "no_aplica") return "Es un elemento de estructura del proyecto, no una funcionalidad: no tiene validación funcional y no cuenta en las tarjetas de estado.";
  if (node.status === "IMPLEMENTADO" && val && val !== "funcional") return "Está implementada, pero la verificación de su funcionamiento no está completa.";
  if (node.status === "PARCIAL" && val === "fallida") return "Una prueba falló: revisar antes de usarla como referencia.";
  if (node.status === "PARCIAL") return "Una parte funciona. Las tareas pendientes del nodo indican qué falta.";
  if (node.status === "PENDIENTE") return "Todavía no está implementada: es trabajo por hacer.";
  if (node.status === "INVESTIGAR") return "Hace falta confirmar información o localizar recursos antes de decidir su estado.";
  return STATUS_HELP[node.status] || "";
}

// Una sola línea con implementación y validación, más una explicación sencilla.
function statusBlock(node) {
  const dims = state.catalog.dimensions || {};
  const implLabel = node.implementation ? dims.implementation?.[node.implementation]?.label || node.implementation : "sin dato";
  const valLabel = node.validation ? dims.validation?.[node.validation]?.label || node.validation : "sin dato";
  // Los módulos no tienen dimensiones propias: no se muestra «sin dato».
  return el("div", {}, [
    node.implementation || node.validation
      ? el("p", { class: "status-line" }, [
          el("span", { class: "status-line__item" }, [el("strong", { text: "Implementación: " }), implLabel]),
          el("span", { class: "status-line__item" }, [el("strong", { text: "Validación: " }), valLabel]),
        ])
      : null,
    el("p", { text: plainStatusNote(node) }),
  ]);
}

// Resumen general: cuatro grupos de implementación y el desglose de validación.
function dimensionSummary(s) {
  const dv = state.catalog.dimensions?.validation || {};
  const im = s.implementation || {};
  const vm = s.validation || {};
  const implRows = [
    [`Implementación completa (incluye ${s.implementedPendingValidation || 0} sin validar)`, im.completa || 0],
    ["Parciales (implementación parcial)", im.parcial || 0],
    ["Pendientes de desarrollo (no implementadas)", im.no_implementado || 0],
  ];
  return el("div", {}, [
    el("p", { class: "muted", text: "Implementación y validación se miden por separado. Cada funcionalidad cuenta una vez en cada dimensión." }),
    el("h4", { text: "Implementación" }),
    el("dl", { class: "kv" }, implRows.flatMap(([label, n]) => [el("dt", { text: label }), el("dd", { text: String(n) })])),
    el("h4", { text: "Validación" }),
    el("dl", { class: "kv" }, [
      el("dt", { text: "Pendientes de validación (construidas, sin validación funcional ni de producción)" }),
      el("dd", { text: String(s.pendingValidation || 0) }),
      el("dt", { text: "Implementadas con validación pendiente" }),
      el("dd", { text: String(s.implementedPendingValidation || 0) }),
      ...Object.entries(dv).flatMap(([key, st]) => [el("dt", { text: st.label }), el("dd", { text: String(vm[key] || 0) })]),
    ]),
    (im.sin_dato || 0) + (vm.sin_dato || 0)
      ? el("p", { class: "muted", text: `Sin clasificar: ${(im.sin_dato || 0) + (vm.sin_dato || 0)} datos de implementación o validación sin valor.` })
      : null,
  ]);
}

// Chip de navegación. Con `relation`, señalarlo (puntero o foco) muestra el camino en el mapa
// y tocarlo navega, resaltando el camino desde el nodo actual.
function chipFor(id, { relation = false } = {}) {
  const node = state.nodes.get(id);
  const attrs = {
    type: "button",
    class: "chip",
    onclick: () => goTo(id, { trail: relation }),
  };
  if (relation) {
    attrs.onpointerenter = () => setPreview(id);
    attrs.onpointerleave = () => setPreview(null);
    attrs.onfocus = () => setPreview(id);
    attrs.onblur = () => setPreview(null);
  }
  return el("button", attrs, [node.title]);
}

function moduleText(id) {
  if (id === ROOT_ID) {
    const n = childCount(ROOT_ID);
    return el("p", { text: `Es el nodo central. Agrupa los ${n} módulos principales del ecosistema.` });
  }
  const mod = moduleOf(id);
  if (depthOf(id) === 1) {
    const n = childCount(id);
    return el("p", { text: `Es un módulo principal. Agrupa ${n} ${plural(n, "elemento", "elementos")}.` });
  }
  return el("p", {}, [
    "Forma parte del módulo ",
    el("button", { type: "button", class: "chip", text: title(mod), onclick: () => goTo(mod) }),
  ]);
}

// ---------- Disponibilidad por plataforma (ficha) ----------

// Celdas de la comparación Android/Windows para un nodo. Solo usa datos del catálogo y su evidencia.
function platformCells(node, plat) {
  const p = node.platforms;
  const other = plat === "android" ? "windows" : "android";
  const d = p[plat];
  const sc = p.scope;
  const deps = (node.dependencies || []).map(title);
  let avail;
  let impl;
  let files;
  let diffs;
  if (sc === "shared") {
    avail = availLabel("shared");
    impl = p.note;
    files = p.evidence || [];
    diffs = "Ninguna registrada en el código revisado.";
  } else if (sc === "different") {
    avail = availLabel("different");
    impl = d?.implementation || p.note;
    files = d?.paths?.length ? d.paths : p.evidence || [];
    diffs = d?.differences || "Sin diferencias registradas.";
  } else if (sc === plat) {
    avail = availLabel(plat);
    impl = d?.implementation || p.note;
    files = d?.paths?.length ? d.paths : p.evidence || [];
    diffs = d?.differences || `Función exclusiva de ${PLATFORM_NAME[plat]}.`;
  } else if (sc === other) {
    avail = "Sin equivalente en el código revisado";
    impl = "No aplica en esta plataforma.";
    files = [];
    diffs = `Función exclusiva de ${PLATFORM_NAME[other]}.`;
  } else {
    avail = availLabel(sc);
    impl = p.note || "—";
    files = p.evidence || [];
    diffs = "Sin datos suficientes para comparar.";
  }
  return {
    avail,
    impl,
    files,
    deps: deps.length ? deps.join(", ") : "Sin dependencias declaradas",
    diffs,
    valid: `${statusLabel(node.status)}${node.pending?.length ? ` · Pendiente: ${node.pending[0]}` : ""}`,
  };
}

// Tabla comparativa simple: Android frente a Windows.
function comparisonCard(node) {
  const android = platformCells(node, "android");
  const windows = platformCells(node, "windows");
  const rows = [
    ["Disponibilidad", "avail"],
    ["Implementación", "impl"],
    ["Archivos relacionados", "files"],
    ["Dependencias", "deps"],
    ["Diferencias", "diffs"],
    ["Estado de validación", "valid"],
  ];
  const cell = (value) => {
    if (Array.isArray(value)) return value.length ? value.map((p) => el("div", {}, [el("code", { class: "path", text: p })])) : "—";
    return value;
  };
  return section(
    "Comparación Android y Windows",
    el("div", { class: "compare-wrap" }, [
      el("table", { class: "compare" }, [
        el("caption", { text: "Qué cambia entre plataformas, según el código revisado." }),
        el("thead", {}, [
          el("tr", {}, [
            el("th", { scope: "col", text: "Aspecto" }),
            el("th", { scope: "col", text: "Android" }),
            el("th", { scope: "col", text: "Windows" }),
          ]),
        ]),
        el(
          "tbody",
          {},
          rows.map(([label, key]) =>
            el("tr", {}, [el("th", { scope: "row", text: label }), el("td", {}, cell(android[key])), el("td", {}, cell(windows[key]))])
          )
        ),
      ]),
    ])
  );
}

// Secciones de la ficha: disponibilidad, comparación, relaciones tipadas, componentes y limitaciones.
function platformSections(id) {
  const node = state.nodes.get(id);
  const p = node.platforms;
  const out = [];
  // Un agrupador sin alcance propio no necesita la sección de plataforma.
  if (p && !(p.scope === "na" && !isLeaf(id))) {
    const details = [];
    for (const key of ["android", "windows"]) {
      const d = p[key];
      if (!d) continue;
      if (d.implementation) details.push(el("p", {}, [el("strong", { text: `${PLATFORM_NAME[key]}: ` }), plainText(d.implementation)]));
      if (d.differences) details.push(el("p", { class: "muted", text: `Diferencia en ${PLATFORM_NAME[key]}: ${plainText(d.differences)}` }));
    }
    out.push(
      section(
        "Disponibilidad por plataforma",
        el("div", {}, [
          el("p", {}, [el("span", { class: `pill pill--av pill--av-${p.scope}`, text: availLabel(p.scope) })]),
          el("p", { text: p.note || "" }),
          ...details,
          p.scope === "unverified" ? el("p", { class: "muted", text: "No se asume disponible en ninguna plataforma hasta verificarlo." }) : null,
          p.evidence?.length ? el("h4", { text: "Evidencia revisada en el código" }) : null,
          p.evidence?.length ? el("div", {}, p.evidence.map((x) => el("div", {}, [el("code", { class: "path", text: x })]))) : null,
        ])
      )
    );
    if (p.scope !== "na") {
      out.push(el("details", { class: "tech" }, [el("summary", { text: "Comparación entre Android y Windows" }), el("div", { class: "tech__body" }, [comparisonCard(node)])]));
    }
  }
  const items = [];
  if (node.includes?.length) {
    items.push(el("h4", { text: "Componentes compartidos que usa" }), el("div", { class: "chips" }, node.includes.map((i) => chipFor(i, { relation: true }))));
  }
  if (node.relations?.length) {
    items.push(
      el("h4", { text: "Relaciones tipadas" }),
      el(
        "ul",
        {},
        node.relations.map((r) =>
          el("li", {}, [
            el("strong", { text: `${state.catalog.relationKinds?.[r.kind]?.label || r.kind}: ` }),
            chipFor(r.to, { relation: true }),
            r.label ? el("span", { class: "muted", text: ` ${r.label}` }) : null,
          ])
        )
      )
    );
  }
  if (node.limitations?.length) {
    items.push(el("h4", { text: "Limitaciones de esta plataforma" }), el("ul", {}, node.limitations.map((t) => el("li", { text: t }))));
  }
  if (items.length) out.push(section("Relaciones y limitaciones", el("div", {}, items)));
  return out;
}

function nodeDetail(id) {
  const node = state.nodes.get(id);
  const cat = catOf(node);
  const parentId = state.parent.get(id);
  const kids = state.childrenOf.get(id) || [];
  const deps = node.dependencies || [];
  const dependents = state.dependents.get(id) || [];
  const open = state.expanded.has(id);
  const repoBranches = Object.keys(state.repo?.branches || {});
  const activity = state.repo?.nodeActivity?.[id] || {};
  const observations = [];
  if (node.evidence) observations.push(`Evidencia: ${plainText(node.evidence)}`);
  observations.push(...(node.notes || []).map(plainText));
  const paths = node.paths || [];
  const local = node.localOnlyPaths || [];

  const out = [
    el("p", { class: "detail__kind", text: kindOf(id) }),
    el("h2", { text: node.title }),
    el("div", { class: "detail__tags" }, [
      el("span", { class: "chip chip--static", text: cat.label }),
      el("span", { class: `pill pill--s-${node.status}`, text: statusLabel(node.status) }),
    ]),
    id === ROOT_ID ? null : botonEncargo(() => encargoNodo(id, { catalog: state.catalog, bugs: currentBugs(state.productData.bugs), local: localOf(id) })),
    section("Qué es", el("p", { class: "detail__lead", text: plainText(node.description) || "Sin descripción registrada." })),
    section("A qué módulo pertenece", moduleText(id)),
  ];

  if (node.purpose) out.push(section("Para qué sirve en SuelosAR", el("p", { text: plainText(node.purpose) })));
  if (Array.isArray(node.capabilities) && node.capabilities.length) {
    out.push(section("Qué permite hacer", el("ul", {}, node.capabilities.map((c) => el("li", { text: c })))));
  }

  out.push(section("Estado", statusBlock(node)));
  out.push(...localSection(id));

  const manual = manualTasks(id);
  if (manual.length) out.push(section("Verificaciones manuales", el("div", {}, manual.map(manualTaskCard))));

  if (id === ROOT_ID) {
    out.push(
      section(
        "Sobre el nodo central",
        el("p", {
          text: `Su estado (${statusLabel(node.status)}) es el asignado en el catálogo al nodo central. No reemplaza el estado de cada módulo ni de cada funcionalidad: cada una tiene el suyo.`,
        })
      )
    );
  }

  out.push(...platformSections(id));

  if (kids.length) {
    out.push(
      section(
        `Ítems de esta rama (${kids.length})`,
        el("div", {}, [
          el("div", { class: "chips" }, kids.map((k) => chipFor(k.id))),
          el("div", { class: "detail-actions" }, [
            el("button", {
              type: "button",
              class: "btn",
              text: open ? "Contraer esta rama" : "Expandir esta rama",
              onclick: () => toggleNode(id),
            }),
          ]),
        ])
      )
    );
  }

  const tech = el("details", { class: "tech" }, [
    el("summary", { text: "Información técnica: dependencias, archivos, observaciones y cambios" }),
    el("div", { class: "tech__body" }, [
      ...dimNotes(node),
      el("h4", { text: "Dependencias" }),
      deps.length ? el("div", { class: "chips" }, deps.map((d) => chipFor(d, { relation: true }))) : emptyP("Sin dependencias declaradas."),
      el("h4", { text: "Nodos relacionados" }),
      parentId || dependents.length
        ? el("div", {}, [
            parentId ? el("p", { class: "muted", text: "Rama o agrupador" }) : null,
            parentId ? el("div", { class: "chips" }, [chipFor(parentId)]) : null,
            dependents.length ? el("p", { class: "muted", text: dependents.length === 1 ? "Depende de este nodo" : "Dependen de este nodo" }) : null,
            dependents.length ? el("div", { class: "chips" }, dependents.map((d) => chipFor(d, { relation: true }))) : null,
          ])
        : emptyP("Sin nodos relacionados."),
      el("h4", { text: "Archivos relacionados" }),
      paths.length || local.length
        ? el("div", {}, [
            paths.map((p) => el("div", {}, [el("code", { class: "path", text: p })])),
            local.length ? el("p", { class: "muted", text: "Solo en el equipo de build (excluido de Git):" }) : null,
            local.map((p) => el("div", {}, [el("code", { class: "path", text: p }), el("span", { class: "badge-local", text: "local" })])),
          ])
        : emptyP("No hay archivos ni carpetas asociadas."),
      el("h4", { text: "Observaciones técnicas" }),
      observations.length ? el("ul", {}, observations.map((t) => el("li", { text: t }))) : emptyP("Sin observaciones registradas."),
      el("h4", { text: "Última modificación detectada" }),
      repoBranches.length
        ? el(
            "dl",
            { class: "kv" },
            repoBranches.flatMap((b) => [
              el("dt", { text: b }),
              el("dd", {
                text: activity[b]
                  ? `${formatDate(activity[b].date)} · ${activity[b].subject} (${activity[b].shortHash})`
                  : "Sin cambios detectados en sus rutas",
              }),
            ])
          )
        : emptyP("Sin datos del repositorio."),
      el("h4", { text: "Tareas pendientes" }),
      (node.pending || []).length ? el("ul", {}, node.pending.map((t) => el("li", { text: t }))) : emptyP("Sin tareas pendientes registradas."),
    ]),
  ]);
  out.push(tech);
  return out;
}

// Ficha de un estado: qué significa, cuántas funcionalidades tiene y dónde están.
function statusDetail(key) {
  const allLeaves = [...state.nodes.values()].filter((n) => inView(n.id) && isLeaf(n.id) && n.status === key);
  const isFeature = (n) => (n.kind || "funcionalidad") === "funcionalidad";
  const leaves = allLeaves.filter(isFeature);
  const others = allLeaves.filter((n) => !isFeature(n));
  const structural = [...state.nodes.values()].filter((n) => inView(n.id) && !isLeaf(n.id) && n.status === key);
  const totalLeaves = nodeStats().leaves;
  const byModule = new Map();
  for (const n of leaves) {
    const mod = moduleOf(n.id) || ROOT_ID;
    if (!byModule.has(mod)) byModule.set(mod, []);
    byModule.get(mod).push(n.id);
  }
  const groups = [...byModule.entries()].map(([mod, ids]) =>
    section(
      `${title(mod)} (${ids.length})`,
      el("div", { class: "chips" }, ids.map(chipFor))
    )
  );
  return [
    el("p", { class: "detail__kind", text: "Estado" }),
    el("h2", { text: statusLabel(key) }),
    el("div", { class: "detail__tags" }, [el("span", { class: `pill pill--s-${key}`, text: statusLabel(key) })]),
    section("Qué significa", el("div", {}, [el("p", { class: "detail__lead", text: statusMeaning(key) }), el("p", { text: STATUS_HELP[key] })])),
    section(
      "Cuántas hay",
      el("p", {
        text: `${leaves.length} de ${totalLeaves} funcionalidades tienen este estado. Las herramientas y los elementos de estructura no se cuentan.`,
      })
    ),
    ...(structural.length
      ? [
          section(
            "Nodos estructurales con este estado",
            el("div", { class: "chips" }, structural.map((n) => chipFor(n.id)))
          ),
        ]
      : []),
    ...(groups.length ? groups : [emptyP("Ninguna funcionalidad tiene este estado.")]),
    ...(others.length ? [section("Herramientas y estructura (no se cuentan)", el("div", { class: "chips" }, others.map((n) => chipFor(n.id))))] : []),
    section(
      "Dónde verlo en el mapa",
      el("p", {
        text: "Los nodos visibles con este estado se resaltan en el mapa. Los de ramas cerradas aparecen al expandirlas. Elegí una funcionalidad para ver su ficha.",
      })
    ),
  ];
}

function overviewDetail() {
  const out = [
    el("p", { class: "detail__kind", text: "Ecosistema SuelosAR" }),
    el("h2", { text: "Cómo explorar el atlas" }),
    el("p", { class: "detail__lead", text: state.catalog.project.tagline || "Mapa del ecosistema SuelosAR." }),
    ...localOverview(),
    section(
      "Pasos",
      el("ul", {}, [
        el("li", { text: "Elegí una rama para ver su ficha." }),
        el("li", { text: "«+» despliega sus ítems. «Expandir rama» despliega la rama seleccionada." }),
        el("li", { text: "El buscador encuentra módulos, funcionalidades, provincias, archivos y estados." }),
        el("li", { text: "Elegí un estado de la barra superior para ver qué significa y dónde está." }),
      ])
    ),
    section(
      "Procesos explicados",
      el("div", {}, [
        el("p", { text: "Recorridos paso a paso. Cada paso indica sus fuentes en el código o la documentación. Un proceso no ejecuta nada: solo muestra cómo se relacionan las partes." }),
        el(
          "div",
          { class: "detail-actions" },
          (state.catalog.processes || []).map((p) => el("button", { type: "button", class: "btn", text: p.title, onclick: () => startProcess(p.id) }))
        ),
      ])
    ),
    section(
      "Plataformas",
      el("p", { text: "Android y Windows derivan del mismo núcleo compartido. Las pestañas Android y Windows muestran todo lo que tiene cada versión." })
    ),
    folded("Cómo se cuenta", (() => { const n = statsNotes(nodeStats()); return el("div", {}, [el("p", { text: n.sum }), el("p", { text: n.note })]); })()),
    folded("Implementación y validación", dimensionSummary(nodeStats())),
    section("Verificaciones manuales", manualOverview()),
    folded("Alcance de los datos", el("p", { text: state.catalog.project.scope || "" })),
  ];

  const info = state.repo?.branches?.[state.branch];
  const tech = [];
  if (info?.available) {
    const s = info.lastSnapshot;
    const hasBaseline = Boolean(s.since);
    tech.push(
      el("h4", { text: `Rama ${state.branch}` }),
      el("dl", { class: "kv" }, [
        el("dt", { text: "Último commit" }),
        el("dd", { text: `${info.head.shortHash} · ${formatDate(info.head.date)}` }),
        el("dt", { text: "Mensaje" }),
        el("dd", { text: info.head.subject }),
        el("dt", { text: "Versión" }),
        el("dd", { text: info.version }),
      ]),
      el("h4", { text: "Cambios desde la última consulta" }),
      el("p", {
        text: hasBaseline ? `Desde ${s.since}: ${s.filesChanged} archivos cambiados.` : "Primera ejecución del snapshot: todavía no hay una comparación previa.",
      }),
      el("h4", { text: "Módulos afectados" }),
      s.modulesAffected.length
        ? el("ul", {}, s.modulesAffected.map((m) => el("li", { text: `${m.module} (${m.files})` })))
        : emptyP(hasBaseline ? "Sin cambios en módulos desde la última consulta." : "Sin datos de comparación todavía."),
      el("h4", { text: "Cambios detectados" })
    );
    const changes = [];
    if (s.structuralChanges.added.length) changes.push(`Carpetas nuevas: ${s.structuralChanges.added.join(", ")}`);
    if (s.structuralChanges.removed.length) changes.push(`Carpetas eliminadas: ${s.structuralChanges.removed.join(", ")}`);
    const dc = s.dependencyChanges;
    if (dc.added.length) changes.push(`Dependencias agregadas: ${dc.added.join(", ")}`);
    if (dc.removed.length) changes.push(`Dependencias quitadas: ${dc.removed.join(", ")}`);
    if (dc.changed.length) changes.push(`Dependencias con versión cambiada: ${dc.changed.join(", ")}`);
    if (s.newCartographyOrPdf.length) changes.push(`Archivos cartográficos o PDF nuevos: ${s.newCartographyOrPdf.length}`);
    if (s.testChanges.length) changes.push(`Archivos de prueba modificados: ${s.testChanges.length}`);
    tech.push(
      changes.length
        ? el("ul", {}, changes.map((t) => el("li", { text: t })))
        : emptyP(hasBaseline ? "Sin cambios de estructura, dependencias ni pruebas." : "Sin datos de comparación todavía."),
      el("h4", { text: "Actividad reciente" }),
      el("ul", {}, info.recentCommits.slice(0, 8).map((c) => el("li", {}, [el("code", { text: c.shortHash }), ` ${formatDate(c.date)} · ${c.subject}`])))
    );
  } else {
    tech.push(emptyP("No hay datos del repositorio disponibles (data/generated/repo_status.json)."));
  }

  const history = (state.repo?.history || []).filter((h) => h.branch === state.branch).slice(-8).reverse();
  tech.push(
    el("h4", { text: "Evolución (historial)" }),
    history.length
      ? el("ul", {}, history.map((h) => el("li", {}, [el("code", { text: h.shortHash }), ` ${formatDate(h.date)} · v${h.version} · ${h.subject}`])))
      : emptyP("Sin historial todavía.")
  );
  out.push(el("details", { class: "tech" }, [el("summary", { text: "Datos del repositorio" }), el("div", { class: "tech__body" }, tech)]));
  return out;
}

function renderPanel() {
  const os = osOf(state.selected) || (PLATFORM_NAME[state.scopeView] ? state.scopeView : null);
  if (os) $("panel").dataset.os = os;
  else delete $("panel").dataset.os;
  const body = $("panel-body");
  const key = state.statusView ? `status:${state.statusView}` : state.selected || "__overview";
  if (key !== state.panelKey) body.scrollTop = 0; // al cambiar de ficha, empieza arriba
  state.panelKey = key;
  let content;
  if (state.statusView) content = statusDetail(state.statusView);
  else if (state.selected) content = nodeDetail(state.selected);
  else content = overviewDetail();
  body.replaceChildren(...content);
}

// ---------- Cabecera, resumen, leyenda ----------

function renderHeader() {
  const sel = $("branch");
  const branches = Object.keys(state.repo?.branches || {});
  sel.replaceChildren(...branches.map((b) => el("option", { value: b, text: b, selected: b === state.branch })));
  sel.disabled = branches.length === 0;

  const info = state.repo?.branches?.[state.branch];
  const commit = info?.available ? info.head.shortHash : "—";
  $("header-meta").replaceChildren(
    "Actualizado ",
    el("strong", { text: formatDateTime(state.repo?.generatedAt) }),
    el("span", { class: "sep", text: " · " }),
    "Commit ",
    el("strong", { text: commit })
  );
  $("repo-link").href = `https://github.com/${state.catalog.project.repository}`;
  // Indicador de GitHub: verde solo si se cargaron datos del repositorio.
  const hasData = Boolean(state.repo?.generatedAt);
  $("repo-link").dataset.state = hasData ? "ok" : "off";
  $("repo-link").title = hasData ? `Datos del repositorio: ${formatDate(state.repo.generatedAt)}` : "Sin datos del repositorio";
}

// Chips de estado: siempre visibles junto a «Procesos». Cada chip filtra el mapa por ese estado.
function renderStats() {
  const s = nodeStats();
  state.search.statusCounts = s.counts;
  $("stat-grid").replaceChildren(
    ...Object.entries(state.catalog.statuses).map(([key, st]) => {
      // «Validación pendiente» es la dimensión de validación: cuenta lo construido y todavía sin validar.
      const isVal = key === "VALIDACION_PENDIENTE";
      const count = isVal ? s.pendingValidation : s.counts[key] || 0;
      const meaning = isVal ? "Funcionalidades ya construidas, completas o en parte, que todavía no se probaron en la app o fallaron." : st.meaning;
      const pressed = isVal ? state.validationView : state.statusView === key;
      return el("li", { class: isVal ? "is-cross" : null }, [
        isVal ? el("span", { class: "stat__cross", text: "Del total:" }) : null,
        el(
          "button",
          {
            type: "button",
            class: "stat",
            style: `--c:var(--st-${key})`,
            title: `${st.label}: ${meaning}${isVal ? " Se cruza con los demás estados: no se suma a ellos." : ""} Clic para resaltarlas; otro clic quita el filtro.`,
            "aria-label": `${st.label}: ${count}. ${meaning}`,
            "aria-pressed": String(pressed),
            "data-status": key,
            // Se evalúa al pulsar: el estado presionado puede haber cambiado desde que se dibujó el chip.
            onclick: () => ((isVal ? state.validationView : state.statusView === key) ? goOverview() : showStatus(key)),
          },
          [
            el("span", { class: "stat__count", text: String(count) }),
            el("span", { class: "stat__label" }, [el("i", { "aria-hidden": "true" }), st.label]),
          ]
        ),
      ]);
    })
  );
}

function updateStatButtons() {
  document.querySelectorAll("#stat-grid .stat").forEach((b) => {
    const key = b.dataset.status;
    const pressed = key === "VALIDACION_PENDIENTE" ? state.validationView : state.statusView === key;
    b.setAttribute("aria-pressed", String(pressed));
  });
}

// Cifras y definiciones del conteo. Se muestran en la ficha de bienvenida («Cómo se cuenta»).
function statsNotes(s) {
  const groupers = [...state.nodes.values()].filter((n) => inView(n.id) && !isLeaf(n.id) && n.id !== ROOT_ID && depthOf(n.id) >= 2).map((n) => n.title);
  const grouperText = groupers.length ? ` y ${plural(groupers.length, "el agrupador", "los agrupadores")} «${groupers.join("», «")}»` : "";
  const sc = s.scopes || {};
  const scopeText = [
    `compartidas ${sc.shared || 0}`,
    `solo Android ${sc.android || 0}`,
    `solo Windows ${sc.windows || 0}`,
    `distintas en cada plataforma ${sc.different || 0}`,
    `sin verificar ${sc.unverified || 0}`,
    `sin alcance de plataforma ${sc.na || 0}`,
  ].join(", ");
  const k = s.kinds || {};
  return {
    sum: `${s.leaves} funcionalidades · ${s.structural} nodos estructurales · ${s.assigned} de ${s.total} con estado asignado`,
    note:
      `Las tarjetas cuentan ${s.leaves} funcionalidades: hojas del catálogo que son funcionalidades de la app. ` +
      `«Validación pendiente» se cruza con los demás estados, así que no se suma a ellos; no incluye lo que todavía no está implementado. ` +
      `Por alcance de plataforma: ${scopeText}. Cada funcionalidad se cuenta una sola vez. ` +
      `Fuera de las tarjetas quedan ${k.herramienta || 0} herramientas de desarrollo o datos y ${k.estructura || 0} elementos de estructura o listas. ` +
      `Los ${s.structural} nodos estructurales (la raíz, las ${viewKids(ROOT_ID).length} ramas principales${grouperText}) también tienen estado asignado, pero no se suman a las tarjetas. ` +
      `El estado general no reemplaza las dos dimensiones de cada funcionalidad: implementación (completa, parcial o no implementada) y validación (desde «no probado» hasta «validado en producción»).`,
  };
}

function renderLegend() {
  const statuses = Object.entries(state.catalog.statuses).map(([key, s]) =>
    el("div", { class: "legend__item" }, [
      el("button", { type: "button", class: `pill pill--s-${key} legend__pill`, title: "Ver qué significa este estado", onclick: () => showStatus(key), text: s.label }),
      el("small", { text: s.meaning }),
    ])
  );
  // Tipos de relación: cada uno tiene trazo propio y un texto que lo explica (no depende solo del color).
  // Las relaciones son grises y se distinguen por el trazo; «En desarrollo» es la única con color, porque es un estado.
  const LINE_TEXT = { technical: "línea continua", dataflow: "línea de rayas", conceptual: "línea de puntos", platform: "raya y punto" };
  // Clave de líneas visible siempre, junto a los estados (la leyenda completa sigue plegada abajo).
  const LINE_KEY_LABEL = { technical: "Dependencia", dataflow: "Datos", conceptual: "Concepto", platform: "Plataforma" };
  const lineKey = Object.entries(state.catalog.relationKinds || {}).map(([key, k]) =>
    el("li", {}, [el("span", { class: `legend__line legend__line--${key}`, "aria-hidden": "true" }), LINE_KEY_LABEL[key] || k.label])
  );
  lineKey.push(el("li", {}, [el("span", { class: "legend__line legend__line--dev", "aria-hidden": "true" }), "En desarrollo"]));
  $("line-key").replaceChildren(...lineKey);
  const kinds = Object.entries(state.catalog.relationKinds || {}).map(([key, k]) =>
    el("div", { class: "legend__item" }, [el("span", { class: `legend__line legend__line--${key}`, "aria-hidden": "true" }), el("small", { text: `${k.label} (${LINE_TEXT[key] || k.line}): ${k.meaning}` })])
  );
  kinds.push(el("div", { class: "legend__item" }, [
    el("span", { class: "legend__line legend__line--dev", "aria-hidden": "true" }),
    el("small", { text: "En desarrollo (línea de rayas azul con el nodo padre; borde punteado azul en el cartel): hay trabajo iniciado." }),
  ]));
  const avails = Object.entries(state.catalog.availability || {}).map(([key, a]) =>
    el("div", { class: "legend__item" }, [el("span", { class: `pill pill--av pill--av-${key}`, text: a.label }), el("small", { text: a.meaning })])
  );
  $("legend").replaceChildren(
    el("h4", { text: "Estados (elegí uno para ver qué significa)" }),
    ...statuses,
    el("h4", { text: "Disponibilidad por plataforma" }),
    ...avails,
    el("p", { class: "muted", text: "Las tarjetas no etiquetan «Compartida», que es lo habitual. La ficha siempre indica la disponibilidad." }),
    el("h4", { text: "Tipos de relación entre nodos" }),
    ...kinds
  );
}

// Pie en una sola línea. El alcance completo está en la ficha del resumen («Alcance de los datos»).
function renderFoot() {
  const gen = state.repo?.generatedAt;
  const when = gen ? `Datos de Git del ${formatDateTime(gen)}` : "Datos de Git no disponibles";
  $("foot-text").textContent = !gen
    ? "Datos de Git no disponibles."
    : state.local
      ? "Datos de GitHub: último commit remoto. «Sin publicar» y «Sin commit» vienen de tu compu."
      : "Último commit remoto de main y beta. No incluye cambios locales.";
}

// El monitor local avisa cuando cambia lo que hay en el equipo.
document.addEventListener("atlas:local", (event) => {
  state.local = event.detail;
  if (!state.nodes.size) return; // todavía cargando: init() lo dibuja al terminar
  renderAll();
  renderFoot();
});

// ---------- Buscador ----------

function buildSearchIndex() {
  state.search.index = [...state.nodes.values()].map((n) => {
    const parts = [
      n.title, n.subtitle, n.description, statusLabel(n.status), catOf(n).label,
      ...(n.paths || []), ...(n.localOnlyPaths || []), ...(n.pending || []), ...(n.notes || []),
    ];
    return {
      id: n.id,
      hay: norm(parts.join(" \n ")),
      paths: [...(n.paths || []), ...(n.localOnlyPaths || [])].map((p) => ({ raw: p, n: norm(p) })),
    };
  });
}

// Highlight carácter por carácter, sin importar tildes ni mayúsculas.
function highlightParts(text, terms) {
  const chars = [...text];
  const normChars = chars.map((c) => {
    const n = norm(c);
    return n.length === 1 ? n : c.toLowerCase();
  });
  const joined = normChars.join("");
  const marked = new Array(chars.length).fill(false);
  for (const term of terms) {
    let from = 0;
    while (term && (from = joined.indexOf(term, from)) !== -1) {
      for (let i = from; i < from + term.length; i += 1) marked[i] = true;
      from += term.length;
    }
  }
  const parts = [];
  let buf = "";
  let inMark = false;
  chars.forEach((c, i) => {
    if (marked[i] !== inMark) {
      if (buf) parts.push(inMark ? el("mark", { text: buf }) : buf);
      buf = "";
      inMark = marked[i];
    }
    buf += c;
  });
  if (buf) parts.push(inMark ? el("mark", { text: buf }) : buf);
  return parts;
}

// Ítems para la consulta: estados que coinciden y nodos que coinciden (con la ruta del archivo si coincide).
function searchItems(query) {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  if (!terms.length) {
    const modules = (state.childrenOf.get(ROOT_ID) || []).map((m) => ({ type: "node", id: m.id, terms: [], group: "Módulos" }));
    const statuses = Object.keys(state.catalog.statuses).map((key) => ({ type: "status", key, group: "Estados" }));
    return { terms, total: 0, items: [...modules, ...statuses], suggestions: true };
  }
  const nodes = [];
  for (const item of state.search.index) {
    if (!terms.every((t) => item.hay.includes(t))) continue;
    const inTitle = terms.every((t) => norm(title(item.id)).includes(t));
    const pathHit = inTitle ? null : item.paths.find((p) => terms.some((t) => p.n.includes(t)))?.raw || null;
    nodes.push({ type: "node", id: item.id, terms, pathHit, score: inTitle ? 2 : 1 });
  }
  nodes.sort((a, b) => b.score - a.score || title(a.id).localeCompare(title(b.id), "es"));
  const statuses = Object.keys(state.catalog.statuses)
    .filter((k) => terms.every((t) => norm(statusLabel(k)).includes(t)))
    .map((key) => ({ type: "status", key, terms }));
  const all = [...statuses, ...nodes];
  return { terms, total: all.length, items: all.slice(0, 14), truncated: all.length > 14, suggestions: false };
}

function renderResults() {
  const list = $("results");
  const query = $("search").value;
  const result = searchItems(query);
  state.search.items = result.items;
  state.search.active = result.items.length ? 0 : -1;
  const nodeItems = result.items.filter((i) => i.type === "node");
  const head = result.suggestions
    ? [el("li", { class: "results__head", role: "presentation", text: "Sugerencias: módulos y estados" })]
    : [
        el("li", {
          class: "results__head",
          role: "presentation",
          text: result.total
            ? `${result.total} ${plural(result.total, "coincidencia", "coincidencias")}${result.truncated ? ` · mostrando ${result.items.length}` : ""}`
            : "",
        }),
      ];

  if (!result.suggestions && !result.total) {
    list.replaceChildren(
      el("li", { class: "result result--empty", role: "presentation", text: `Sin resultados para «${query.trim()}». Probá con un módulo, una provincia, un archivo o un estado (por ejemplo «Pendiente»).` })
    );
  } else {
    let lastGroup = null;
    const rows = [];
    result.items.forEach((item, i) => {
      if (item.group && item.group !== lastGroup) {
        lastGroup = item.group;
        rows.push(el("li", { class: "results__group", role: "presentation", text: item.group }));
      }
      rows.push(item.type === "status" ? statusResult(item, i) : nodeResult(item, i));
    });
    list.replaceChildren(...head, ...rows);
  }
  list.hidden = false;
  $("search").setAttribute("aria-expanded", "true");
  state.search.open = true;
  $("search-clear").hidden = query === "";
  updateActiveResult();
}

function nodeResult(r, i) {
  const node = state.nodes.get(r.id);
  const trail = ancestors(r.id).map(title).join(" › ");
  const metaParts = [kindOf(r.id), statusLabel(node.status), catOf(node).label];
  return el(
    "li",
    {
      class: "result",
      role: "option",
      id: `result-${i}`,
      "aria-selected": String(i === state.search.active),
      "data-index": i,
      onmousedown: (event) => {
        event.preventDefault();
        chooseResult(i);
      },
    },
    [
      el("span", { class: "result__title" }, highlightParts(node.title, r.terms)),
      el("span", { class: "result__meta", text: metaParts.join(" · ") }),
      r.pathHit ? el("span", { class: "result__meta", text: `Archivo: ${r.pathHit}` }) : trail ? el("span", { class: "result__meta", text: `En: ${trail}` }) : null,
    ]
  );
}

function statusResult(r, i) {
  const count = state.search.statusCounts[r.key] || 0;
  return el(
    "li",
    {
      class: "result result--status",
      role: "option",
      id: `result-${i}`,
      "aria-selected": String(i === state.search.active),
      "data-index": i,
      onmousedown: (event) => {
        event.preventDefault();
        chooseResult(i);
      },
    },
    [
      el("span", { class: "result__title" }, [el("span", { class: `pill pill--s-${r.key}`, text: statusLabel(r.key) })]),
      el("span", { class: "result__meta", text: `Estado · ${count} ${plural(count, "funcionalidad", "funcionalidades")} · ${statusMeaning(r.key)}` }),
    ]
  );
}

function updateActiveResult() {
  const list = $("results");
  const input = $("search");
  const active = state.search.active;
  list.querySelectorAll("[role='option']").forEach((li) => {
    li.setAttribute("aria-selected", String(Number(li.dataset.index) === active));
  });
  if (active >= 0) {
    input.setAttribute("aria-activedescendant", `result-${active}`);
    list.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  } else {
    input.removeAttribute("aria-activedescendant");
  }
}

function closeResults() {
  $("results").hidden = true;
  $("search").setAttribute("aria-expanded", "false");
  $("search").removeAttribute("aria-activedescendant");
  state.search.active = -1;
  state.search.open = false;
}

function clearSearch({ keepFocus = true } = {}) {
  const input = $("search");
  input.value = "";
  $("search-clear").hidden = true;
  closeResults();
  if (keepFocus) input.focus();
}

function chooseResult(index) {
  const item = state.search.items[index];
  if (!item) return;
  clearSearch({ keepFocus: false });
  if (item.type === "status") showStatus(item.key);
  else goTo(item.id, { focus: state.mode === "map" });
}

function setupSearch() {
  const input = $("search");
  input.addEventListener("input", () => renderResults());
  input.addEventListener("focus", () => {
    if (MQ.sheet.matches) closeSheet(); // en móvil la ficha taparía los resultados
    renderResults();
  });
  input.addEventListener("keydown", (event) => {
    const count = state.search.items.length;
    const open = state.search.open && !$("results").hidden;
    if (event.key === "ArrowDown" && count) {
      event.preventDefault();
      if (!open) renderResults();
      state.search.active = (state.search.active + 1) % count;
      updateActiveResult();
    } else if (event.key === "ArrowUp" && count) {
      event.preventDefault();
      state.search.active = (state.search.active - 1 + count) % count;
      updateActiveResult();
    } else if (event.key === "Enter" && open && state.search.active >= 0) {
      event.preventDefault();
      chooseResult(state.search.active);
    } else if (event.key === "Escape") {
      if (open && input.value === "") closeResults();
      else clearSearch();
    }
  });
  input.addEventListener("blur", () => setTimeout(closeResults, 150));
  $("search-clear").addEventListener("click", () => clearSearch());
  $("reload-atlas").addEventListener("click", () => window.location.reload());
  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      event.preventDefault();
      input.focus();
    }
  });
}

// ---------- Ayuda de primera visita ----------

function setupHelp() {
  const help = $("help");
  let seen = false;
  try {
    seen = localStorage.getItem(HELP_KEY) === "1";
  } catch {
    seen = false;
  }
  $("help-text").textContent = MQ.phone.matches
    ? "Tocá una rama para ver su ficha y «+» para desplegarla. El buscador encuentra cualquier módulo, provincia o archivo."
    : "Hacé clic en una rama para ver su ficha. Usá «+» para desplegarla y el buscador para encontrar cualquier módulo, provincia, archivo o estado.";
  help.hidden = seen || MQ.wide.matches;
  $("help-ok").addEventListener("click", () => {
    help.hidden = true;
    try {
      localStorage.setItem(HELP_KEY, "1");
    } catch {
      // Sin almacenamiento disponible, la ayuda se muestra otra vez en la próxima visita.
    }
  });
}

// ---------- Recorridos de procesos ----------
// Cada paso puede señalar un nodo del mapa (se resalta y se une con el paso anterior o con su origen).
// Los pasos sin nodo se explican solo con texto. El recorrido no mueve el mapa: el encuadre se hace una vez, al iniciarlo.

const currentProcess = () => state.catalog.processes?.find((p) => p.id === state.proc.id) || null;

function stopPlaying() {
  clearTimeout(state.proc.timer);
  state.proc.timer = null;
  state.proc.playing = false;
}

// Muestra un paso: resalta su nodo, dibuja la conexión desde el paso anterior y actualiza el texto y las fuentes.
function showStep(i) {
  const proc = currentProcess();
  if (!proc || !proc.steps.length) return;
  const last = proc.steps.length - 1;
  const index = Math.min(Math.max(i, 0), last);
  state.proc.index = index;
  const step = proc.steps[index];
  const prev = proc.steps.slice(0, index).reverse().find((s) => s.node && state.nodes.has(s.node));
  state.stepNode = step.node && state.nodes.has(step.node) ? step.node : null;
  const from = step.from || prev?.node;
  state.trail =
    state.stepNode && from && from !== state.stepNode && state.positions.has(from) && state.positions.has(state.stepNode)
      ? { from, to: state.stepNode, kind: step.kind || "dataflow" }
      : null;

  $("proc-count").textContent = `Paso ${index + 1} de ${last + 1}`;
  $("proc-text").textContent = step.text;
  $("proc-status").textContent = state.stepNode ? "" : "Este paso no señala un nodo del mapa; se explica solo con el texto.";
  const evidence = step.evidence?.length ? step.evidence.map((p) => el("li", {}, [el("code", { class: "path", text: p })])) : [el("li", { text: "Este paso no tiene fuentes registradas." })];
  $("proc-evidence").replaceChildren(...evidence);
  $("proc-play").textContent = state.proc.playing ? "Pausar" : "Reproducir";
  $("proc-play").setAttribute("aria-pressed", String(state.proc.playing));
  renderMap();
  // El recorrido ocupa alto: el nodo del paso se trae a la vista.
  if (state.stepNode && state.mode === "map") revealBox(boxOf([state.stepNode]));
}

function scheduleStep() {
  clearTimeout(state.proc.timer);
  state.proc.timer = setTimeout(() => {
    const proc = currentProcess();
    if (!proc) return stopPlaying();
    if (state.proc.index >= proc.steps.length - 1) {
      stopPlaying();
      showStep(state.proc.index);
      $("proc-status").textContent = "Fin del recorrido. Reproducir de nuevo empieza desde el primer paso.";
      return;
    }
    showStep(state.proc.index + 1);
    scheduleStep();
  }, PLAY_MS[state.proc.speed] || PLAY_MS.normal);
}

function togglePlay() {
  const proc = currentProcess();
  if (!proc) return;
  if (state.proc.playing) {
    stopPlaying();
    showStep(state.proc.index);
    return;
  }
  if (state.proc.index >= proc.steps.length - 1) state.proc.index = -1;
  state.proc.playing = true;
  showStep(state.proc.index + 1);
  scheduleStep();
}

// Anterior/siguiente: pausan el recorrido y explican los límites en texto visible.
function stepBy(delta) {
  const proc = currentProcess();
  if (!proc) return;
  stopPlaying();
  const target = state.proc.index + delta;
  if (target < 0) {
    showStep(0);
    $("proc-status").textContent = "Es el primer paso del recorrido.";
  } else if (target > proc.steps.length - 1) {
    showStep(proc.steps.length - 1);
    $("proc-status").textContent = "Es el último paso. Usá «Paso anterior» para volver o elegí otro proceso.";
  } else {
    showStep(target);
  }
}

// Inicia un proceso: abre sus ramas, fuerza la vista general y encuadra sus nodos una sola vez.
function startProcess(id) {
  const proc = state.catalog.processes?.find((p) => p.id === id);
  if (!proc) return;
  stopPlaying();
  if (state.scopeView !== "general") setScopeState("general");
  if (MQ.phone.matches) setMode("map");
  state.proc = { ...state.proc, id, index: 0, playing: false };
  const nodesIn = proc.steps.map((s) => s.node).filter((n) => n && state.nodes.has(n));
  nodesIn.forEach(revealAncestors);
  $("process").hidden = false;
  $("process-open").setAttribute("aria-expanded", "true");
  $("process-select").value = id;
  renderAll();
  if (state.mode === "map" && nodesIn.length) fitBox(boxOf(nodesIn));
  showStep(0);
}

function closeProcess() {
  stopPlaying();
  state.stepNode = null;
  state.trail = null;
  $("process").hidden = true;
  $("process-open").setAttribute("aria-expanded", "false");
  renderAll();
  $("process-open").focus();
}

function setupProcess() {
  const procs = state.catalog.processes || [];
  $("process-select").replaceChildren(...procs.map((p) => el("option", { value: p.id, text: p.title })));
  $("process-open").disabled = procs.length === 0;
}

// ---------- Vistas, paneles y responsive ----------

// Cambia entre el mapa (grafo) y la lista jerárquica. Solo una de las dos vistas queda visible.
function setMode(mode) {
  state.mode = mode;
  $("explorer").dataset.view = mode;
  $("viewport").hidden = mode !== "map";
  $("tree").hidden = mode !== "list";
  document.querySelectorAll(".view-switch [data-view]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.view === mode));
  });
  $("product").hidden = mode !== "panel";
  $("workspace").classList.toggle("is-panel-mode", mode === "panel");
  renderAll();
  if (mode === "panel") renderProduct();
  else recenter();
}

// Muestra u oculta la ficha lateral (escritorio). Sin mover el mapa salvo que lo pida el usuario.
function applyPanelHidden(hidden) {
  state.panelHidden = hidden;
  $("workspace").classList.toggle("is-panel-hidden", hidden);
  $("panel-open").hidden = !hidden;
  $("panel-collapse").setAttribute("aria-expanded", String(!hidden));
}

function setPanelHidden(hidden) {
  applyPanelHidden(hidden);
  recenter();
}

// Abre la ficha lateral en escritorio cuando un clic o una búsqueda la necesita.
function ensurePanelVisible() {
  if (state.panelHidden && MQ.wide.matches) applyPanelHidden(false);
  if (MQ.sheet.matches) openSheet();
}

function renderAll() {
  state.preview = null; // los chips del render anterior ya no existen; se limpia el camino señalado
  renderMap();
  renderList();
  renderPanel();
  renderLocation();
  updateExpandControl();
  updateStatButtons();
  if (state.search.open) renderResults();
}

function setupControls() {
  document.querySelectorAll(".view-switch [data-view]").forEach((b) => {
    b.addEventListener("click", () => setMode(b.dataset.view));
  });
  $("overview").addEventListener("click", goOverview);
  // Móvil: los filtros y acciones se despliegan con un solo botón.
  $("filters-toggle").addEventListener("click", () => {
    const open = !$("explorer").classList.contains("filters-open");
    $("explorer").classList.toggle("filters-open", open);
    $("filters-toggle").setAttribute("aria-expanded", String(open));
  });
  document.querySelectorAll("[data-scope]").forEach((b) => {
    b.addEventListener("click", () => setScope(b.dataset.scope));
  });
  $("process-open").addEventListener("click", () => ($("process").hidden ? startProcess($("process-select").value) : closeProcess()));
  $("process-select").addEventListener("change", (event) => startProcess(event.target.value));
  $("proc-prev").addEventListener("click", () => stepBy(-1));
  $("proc-next").addEventListener("click", () => stepBy(1));
  $("proc-play").addEventListener("click", togglePlay);
  $("proc-close").addEventListener("click", closeProcess);
  $("proc-speed").addEventListener("change", (event) => {
    state.proc.speed = event.target.value;
    if (state.proc.playing) scheduleStep();
  });
  $("expand-branch").addEventListener("click", expandSelected);
  $("collapse-all").addEventListener("click", collapseAll);
  $("zoom-in").addEventListener("click", () => zoomCenter(1.2));
  $("zoom-out").addEventListener("click", () => zoomCenter(1 / 1.2));
  // «Ajustar» muestra todo lo visible aunque el texto quede más chico que la escala de lectura.
  $("fit").addEventListener("click", () => fitBox(boxOf(visibleIds()), { minScale: 0.3 }));
  $("panel-collapse").addEventListener("click", () => setPanelHidden(true));
  $("panel-open").addEventListener("click", () => setPanelHidden(false));
  $("panel-close").addEventListener("click", closeSheet);
  $("branch").addEventListener("change", (event) => {
    state.branch = event.target.value;
    renderHeader();
    renderPanel();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && MQ.sheet.matches && $("panel").classList.contains("is-open") && !state.search.open) closeSheet();
  });

  let timer = null;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(recenter, 150);
  });

  // Al cruzar el breakpoint de móvil se ajusta la vista, salvo que el usuario esté en el centro de control.
  MQ.phone.addEventListener("change", () => { if (state.mode !== "panel") setMode(MQ.phone.matches ? "list" : "map"); });
  MQ.sheet.addEventListener("change", () => {
    if (!MQ.sheet.matches) closeSheet();
  });
}

// ---------- Panel: BUG TRACKER de SuelosAR ----------
// El dibujo está en control.js y las reglas en control-model.mjs. Aquí solo se entregan los archivos cargados.
function openNodeFromProduct(id) {
  if (!state.nodes.has(id)) return;
  setMode("map");
  goTo(id);
}

function renderProduct() {
  // La vista «Panel» es una grilla: cada panel es un recuadro propio. Para sumar otro, agregar otro hijo.
  const bugsPanel = document.createElement("div");
  bugsPanel.className = "panel-slot";
  $("product").replaceChildren(bugsPanel);
  mountBugTracker(bugsPanel, {
    catalog: state.catalog,
    bugs: state.productData.bugs,
    refresh: () => refreshData(),
    navigate: (id) => openNodeFromProduct(id),
  });
  const ideasPanel = document.createElement("div");
  ideasPanel.className = "panel-slot";
  $("product").append(ideasPanel);
  mountIdeas(ideasPanel, { catalog: state.catalog });
  // Cada panel se puede mover y estirar; la disposición queda en este navegador.
  arrange($("product"), [
    { id: "bugs", title: "Bugs", node: bugsPanel },
    { id: "ideas", title: "Ideas nuevas", node: ideasPanel },
  ]);
}

// ---------- Actualización incremental ----------
// Vuelve a leer los archivos de datos y aplica solo los que cambiaron, sin recargar la página.
// El catálogo define la estructura del mapa: si cambia, no se reemplaza en caliente; se pide recargar.
const DATA_SOURCES = {
  repo: { path: "data/generated/repo_status.json", label: "datos del repositorio" },
  manual: { path: "data/atlas_validaciones_manuales.json", label: "verificaciones manuales" },
  problems: { path: "data/atlas_problemas.json", label: "problemas" },
  history: { path: "data/atlas_historial.json", label: "historial" },
  snapshots: { path: "data/atlas_snapshots.json", label: "mediciones" },
  bugs: { path: "data/atlas_bugs.json", label: "bugs" },
  devices: { path: "data/atlas_pruebas_dispositivo.json", label: "registros de celular" },
  conflicts: { path: "data/atlas_conflictos.json", label: "conflictos de datos" },
  catalog: { path: "data/atlas_catalog.json", label: "catálogo" },
};

async function refreshData() {
  const applied = [];
  const needsReload = [];
  const errors = [];
  for (const [key, src] of Object.entries(DATA_SOURCES)) {
    try {
      const response = await fetch(src.path, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const text = await response.text();
      if (text === state.raw[src.path]) continue; // sin cambios
      if (key === "catalog") {
        needsReload.push(src.label); // no se guarda: sigue pendiente hasta recargar
        continue;
      }
      const parsed = JSON.parse(text);
      state.raw[src.path] = text;
      if (key === "repo") state.repo = parsed;
      else if (key === "manual") state.manual = parsed;
      else state.productData[key] = parsed;
      applied.push(src.label);
    } catch (error) {
      errors.push(`${src.label}: ${error.message}`);
    }
  }
  state.refreshedAt = new Date();
  state.refreshReport = { applied, needsReload, errors };
  if (applied.length) renderHeader();
  renderStats();
  renderAll();
  if (state.mode === "panel") renderProduct();
}

// ---------- Carga e inicio ----------

async function loadJson(path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const text = await response.text();
  state.raw[path] = text; // se guarda para detectar cambios en la actualización incremental
  return JSON.parse(text);
}

function renderLoadError(message) {
  $("panel-body").replaceChildren(el("p", { class: "bad", text: message }));
  $("foot-text").textContent = message;
}

async function init() {
  try {
    state.catalog = await loadJson("data/atlas_catalog.json");
  } catch (error) {
    renderLoadError(`No se pudo cargar el catálogo: ${error.message}. Abrí la página con scripts/serve.mjs.`);
    return;
  }
  try {
    state.repo = await loadJson("data/generated/repo_status.json");
  } catch {
    state.repo = null;
  }
  try {
    state.manual = await loadJson("data/atlas_validaciones_manuales.json");
  } catch {
    state.manual = null;
  }
  try {
    state.productData = { problems: await loadJson("data/atlas_problemas.json"), history: await loadJson("data/atlas_historial.json"), snapshots: null };
  } catch {
    state.productData = { problems: null, history: null, snapshots: null };
  }
  try {
    state.productData.snapshots = await loadJson("data/atlas_snapshots.json");
  } catch {
    state.productData.snapshots = null;
  }
  try {
    state.productData.bugs = await loadJson("data/atlas_bugs.json");
  } catch {
    state.productData.bugs = null;
  }
  try {
    state.productData.devices = await loadJson("data/atlas_pruebas_dispositivo.json");
  } catch {
    state.productData.devices = null;
  }
  try {
    state.productData.conflicts = await loadJson("data/atlas_conflictos.json");
  } catch {
    state.productData.conflicts = null;
  }

  indexCatalog(state.catalog.root);
  const defaultBranch = state.catalog.project.defaultBranch || "beta";
  state.branch = state.repo?.branches?.[defaultBranch]?.available
    ? defaultBranch
    : Object.keys(state.repo?.branches || {})[0] || null;

  buildSearchIndex();
  renderHeader();
  initLocalProject({
    getGithub: (branch) => {
      const head = state.repo?.branches?.[branch]?.head;
      return head ? { hash: head.hash, shortHash: head.shortHash, generatedAt: state.repo.generatedAt } : null;
    },
  });
  renderStats();
  renderLegend();
  renderFoot();
  setupControls();
  setupSearch();
  setupViewport();
  setupHelp();
  setupProcess();
  setScopeState(state.scopeView);
  // Escritorio: mapa de arquitectura. Móvil: lista, que es más cómoda para navegar con el dedo.
  setMode(MQ.phone.matches ? "list" : "map");
}

init();
