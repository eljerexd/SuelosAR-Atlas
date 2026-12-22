// Panel de SuelosAR Atlas: registro simple de bugs. Reglas en control-model.mjs.
// Sin innerHTML: los datos entran solo con textContent o nodos DOM (CLAUDE.md).
import * as M from "./control-model.mjs";
import { botonEncargo } from "./encargo.js";
import { encargoBug } from "./encargo-model.mjs";

const KEY = "atlas.bugs-locales.v1";
const PLAT = { android: "Android", windows: "Windows", navegador: "Navegador", ambas: "Android y Windows" };
const SHORT_STATE = { posible: "Posible", abierto: "Abierto", corregido_pendiente_validacion: "Corregido", cerrado: "Cerrado" };
const HIDDEN_STATES = ["corregido_pendiente_validacion", "cerrado"];

export function el(tag, props = {}, kids = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "text") node.textContent = String(v);
    else if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of [].concat(kids)) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { local: M.emptyLocal(), notice: "" };
    const parsed = JSON.parse(raw);
    if (parsed.schemaVersion !== M.LOCAL_SCHEMA || typeof parsed.bugs !== "object") {
      return { local: M.emptyLocal(), notice: "Los reportes guardados en este navegador tienen otro formato y no se muestran." };
    }
    return { local: parsed, notice: "" };
  } catch {
    return { local: M.emptyLocal(), notice: "No se pudieron leer los reportes guardados en este navegador." };
  }
}

function saveLocal(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state.local));
    return true;
  } catch {
    state.notice = "No se pudo guardar en este navegador (almacenamiento lleno o bloqueado). Exportá los reportes para no perderlos.";
    return false;
  }
}

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = el("a", { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Bugs tal como los ve el Panel: el registro oficial más lo anotado en este navegador.
export function currentBugs(official) {
  return M.effectiveBugs(official || { bugs: [] }, loadLocal().local).bugs;
}

export const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function prioPill(priority) {
  if (!priority) return el("span", { class: "bt-prio bt-prio--none", text: "Sin prioridad" });
  return el("span", { class: `bt-prio bt-prio--${priority}`, text: M.PRIORITY_LABEL[priority] });
}

export function mount(root, input) {
  const official = input.bugs || { bugs: [] };
  const loaded = loadLocal();
  const state = { local: loaded.local, notice: loaded.notice, showClosed: false, showForm: false, open: new Set(), errors: [], undo: null };

  const eff = () => M.effectiveBugs(official, state.local).bugs;

  // Nombres de las tarjetas del mapa, para decir a qué afecta cada bug.
  const names = new Map();
  (function walk(n) {
    if (!n) return;
    names.set(n.id, n.title);
    (n.children || []).forEach(walk);
  })(input.catalog?.root);

  // ---------- Esqueleto (una vez): un panel autónomo, para convivir con otros ----------
  const notice = el("p", { class: "bt-note bt-notice", role: "status" });
  const formHolder = el("div", {});
  const listHolder = el("div", { class: "bt-scroll" });
  const footer = el("details", { class: "bt-foot" });

  const addBtn = el("button", { type: "button", class: "bt-btn bt-btn--primary", "aria-expanded": "false", text: "+ Reportar bug" });
  addBtn.addEventListener("click", () => {
    state.showForm = !state.showForm;
    state.errors = [];
    addBtn.setAttribute("aria-expanded", String(state.showForm));
    paintForm();
  });

  const frame = el("section", { class: "bt", "aria-labelledby": "bt-title" }, [
    el("div", { class: "bt-bar" }, [el("h2", { id: "bt-title", class: "bt-title", text: "BUGS — SUELOSAR" }), addBtn]),
    notice,
    formHolder,
    listHolder,
    footer,
  ]);
  root.replaceChildren(frame);

  // ---------- Formulario «Reportar bug» ----------
  // El formulario se construye una vez: un error de validación solo actualiza su aviso y no borra lo escrito.
  let formNode = null;
  let errHolder = null;
  function showErrors() {
    errHolder.replaceChildren(...(state.errors.length
      ? [el("ul", { class: "bt-errors" }, state.errors.map((x) => el("li", { text: x })))] : []));
  }
  function paintForm() {
    if (!state.showForm) { formHolder.replaceChildren(); formNode = null; return; }
    if (formNode) { showErrors(); return; }
    const title = el("input", { type: "text", name: "title", class: "bt-input", required: true, maxlength: "140" });
    const desc = el("textarea", { name: "description", class: "bt-input", rows: "3", required: true });
    const prio = el("select", { name: "priority", class: "bt-input", required: true }, [
      el("option", { value: "", text: "Elegir prioridad" }),
      ...M.PRIORITIES.map((p) => el("option", { value: p, text: M.PRIORITY_LABEL[p] })),
    ]);
    const plat = el("select", { name: "platform", class: "bt-input" }, [
      el("option", { value: "", text: "No indicada" }),
      ...Object.entries(PLAT).filter(([k]) => k !== "ambas").map(([k, v]) => el("option", { value: k, text: v })),
    ]);
    const capture = el("input", { type: "text", name: "evidenceRef", class: "bt-input", placeholder: "Ruta o enlace de la captura" });
    errHolder = el("div", { role: "alert" });

    const form = el("form", { class: "bt-form", novalidate: true }, [
      el("h3", { class: "bt-form__title", text: "Reportar un bug" }),
      el("label", { class: "bt-field" }, [el("span", { text: "Título del error *" }), title]),
      el("label", { class: "bt-field" }, [el("span", { text: "Descripción del error *" }), desc]),
      el("label", { class: "bt-field" }, [el("span", { text: "Prioridad *" }), prio]),
      el("label", { class: "bt-field" }, [el("span", { text: "Plataforma (opcional)" }), plat]),
      el("label", { class: "bt-field" }, [el("span", { text: "Captura (opcional)" }), capture]),
      errHolder,
      el("div", { class: "bt-actions" }, [
        el("button", { type: "submit", class: "bt-btn bt-btn--primary", text: "Guardar bug" }),
        el("button", { type: "button", class: "bt-btn bt-btn--ghost", text: "Cancelar", onclick: () => {
          state.showForm = false; state.errors = []; addBtn.setAttribute("aria-expanded", "false"); paintForm(); addBtn.focus();
        } }),
      ]),
    ]);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const id = M.nextBugId(eff());
      const res = M.buildQuickBug({
        title: title.value, description: desc.value, priority: prio.value, platform: plat.value, evidenceRef: capture.value,
      }, { id, today: todayISO() });
      if (res.errors) {
        state.errors = res.errors;
        showErrors();
        return;
      }
      state.local.bugs[res.bug.id] = { bug: res.bug, baseHash: null };
      if (saveLocal(state)) {
        state.notice = `Bug ${res.bug.id} guardado en este navegador.`;
      }
      state.showForm = false;
      state.errors = [];
      state.undo = null;
      addBtn.setAttribute("aria-expanded", "false");
      state.open.add(res.bug.id);
      paintAll();
      addBtn.focus();
    });
    formNode = form;
    formHolder.replaceChildren(form);
    showErrors();
    title.focus();
  }

  // ---------- Lista agrupada por estado; la ficha se abre debajo de cada bug ----------
  const GROUPS = [
    { key: "abierto", title: "Abiertos", states: ["abierto"] },
    { key: "posible", title: "Posibles", states: ["posible"] },
    { key: "cerrado", title: "Cerrados y corregidos", states: HIDDEN_STATES },
  ];

  function paintList() {
    const all = M.sortBugs(eff());
    const hiddenCount = all.filter((b) => HIDDEN_STATES.includes(b.state)).length;
    const groups = GROUPS
      .filter((g) => g.key !== "cerrado" || state.showClosed)
      .map((g) => ({ ...g, items: all.filter((b) => g.states.includes(b.state)) }))
      .filter((g) => g.items.length);
    // «Ver cerrados» solo aparece si hay bugs cerrados o corregidos: sin ellos no ocupa lugar.
    const toggle = hiddenCount || state.showClosed
      ? el("button", {
        type: "button", class: "bt-btn bt-btn--ghost bt-toggle-closed", "aria-pressed": String(state.showClosed),
        text: state.showClosed ? "Ocultar cerrados y corregidos" : `Ver cerrados y corregidos (${hiddenCount})`,
        onclick: () => { state.showClosed = !state.showClosed; paintList(); listHolder.querySelector(".bt-toggle-closed")?.focus(); },
      })
      : null;
    const body = groups.length
      ? groups.map((g) => el("section", { class: `bt-group bt-group--${g.key}`, "aria-label": g.title }, [
        el("h3", { class: "bt-group__title" }, [el("span", { text: g.title }), el("span", { class: "bt-group__count", text: g.items.length })]),
        el("ol", { class: "bt-list" }, g.items.map(card)),
      ]))
      : [el("p", { class: "bt-empty", text: "No hay bugs abiertos. Si encontrás uno, usá «+ Reportar bug»." })];
    listHolder.replaceChildren(...body, ...(toggle ? [toggle] : []));
  }

  const platforms = (b) => (b.platforms || []).map((p) => PLAT[p] || p).join(" · ");
  const where = (b) => (b.local ? "Solo en este navegador" : "Registro oficial");
  const section = (title, body) => (body ? el("div", { class: "bt-sec" }, [el("h4", { text: title }), body]) : null);
  const text = (value) => (value ? el("p", { text: value }) : null);

  // ---------- «Marcar como arreglado»: una marca en este navegador, que se puede deshacer ----------
  function markFixed(b) {
    (state.local.fixed ||= {})[b.id] = M.fixMark(b, todayISO());
    state.open.delete(b.id);
    state.undo = b.id;
    if (saveLocal(state)) state.notice = `${b.id} marcado como arreglado.`;
    paintAll();
    notice.querySelector("button")?.focus();
  }

  function reopen(id) {
    delete state.local.fixed?.[id];
    state.undo = null;
    state.open.add(id);
    if (saveLocal(state)) state.notice = `${id} volvió a abrirse.`;
    paintAll();
    listHolder.querySelector(`[data-bug="${id}"]`)?.focus();
  }

  function fixButton(b) {
    if (b.fixedByUser) return el("button", { type: "button", class: "bt-btn", text: "Volver a abrir", onclick: () => reopen(b.id) });
    if (b.state === "cerrado") return null;
    return el("button", { type: "button", class: "bt-btn bt-fix", text: "✓ Marcar como arreglado", onclick: () => markFixed(b) });
  }

  function stateText(b) {
    if (b.fixedByUser) return `Arreglado: lo marcaste el ${b.fixedByUser}. Guardado en este navegador.`;
    const mark = state.local.fixed?.[b.id];
    const again = mark && b.state !== "cerrado" ? ` Lo marcaste como arreglado el ${mark.date}, pero después se registró que volvió a pasar.` : "";
    return `${SHORT_STATE[b.state]} · ${where(b)}${again}`;
  }

  function card(b) {
    const open = state.open.has(b.id);
    const detailId = `bt-d-${b.id}`;
    const button = el("button", {
      type: "button", class: "bt-card__btn", "data-bug": b.id, "aria-expanded": String(open), "aria-controls": detailId,
      onclick: () => {
        if (state.open.has(b.id)) state.open.delete(b.id); else state.open.add(b.id);
        paintList();
        listHolder.querySelector(`[data-bug="${b.id}"]`)?.focus();
      },
    }, [
      el("span", { class: "bt-card__title", text: b.title }),
      el("span", { class: "bt-card__meta" }, [prioPill(b.priority), el("span", { class: "bt-where", text: [b.id, platforms(b)].filter(Boolean).join(" · ") })]),
    ]);
    return el("li", { class: `bt-card bt-card--${b.priority || "none"}` }, [
      button,
      open ? detail(b, detailId) : el("div", { id: detailId, hidden: true }),
    ]);
  }

  function detail(b, id) {
    const steps = b.stepsToReproduce || [];
    const related = (b.functionalityIds || []).filter((x) => names.has(x));
    return el("div", { id, class: "bt-detail" }, [
      el("div", { class: "bt-actions bt-actions--top" }, [fixButton(b), botonEncargo(() => encargoBug(b, { catalog: input.catalog }), "bt-btn")]),
      section("Qué pasa", text(b.description)),
      section("Posible causa", text(b.possibleCause || "Pendiente de investigar.")),
      section("Impacto", text(b.impact)),
      section("Cómo reproducirlo", steps.length ? el("ol", { class: "bt-steps" }, steps.map((x) => el("li", { text: x }))) : null),
      section("Afecta a", related.length
        ? el("div", { class: "bt-actions" }, related.map((x) => el("button", {
          type: "button", class: "bt-btn", text: names.get(x), title: "Ver en el mapa", onclick: () => input.navigate?.(x),
        })))
        : null),
      section("Estado", text(stateText(b))),
    ]);
  }

  // ---------- Pie plegado: qué está guardado dónde ----------
  function paintFooter() {
    const all = eff();
    const localCount = all.filter((b) => b.local).length;
    const fixedCount = all.filter((b) => b.fixedByUser).length;
    const exportBtn = localCount || fixedCount
      ? el("button", { type: "button", class: "bt-btn", text: "Exportar cambios de este navegador (JSON)", onclick: () => {
        download(`atlas_bugs_locales_${todayISO()}.json`, JSON.stringify(M.exportLocal(state.local), null, 2) + "\n");
      } })
      : null;
    const importInput = el("input", { type: "file", accept: "application/json,.json", class: "bt-file" });
    importInput.addEventListener("change", async () => {
      const file = importInput.files && importInput.files[0];
      if (!file) return;
      try {
        const { local, report } = M.importLocal(state.local, JSON.parse(await file.text()), official);
        state.local = local;
        saveLocal(state);
        state.undo = null;
        state.notice = `Importado: ${report.nuevos} nuevo(s), ${report.ocurrencias} ocurrencia(s), ${report.arreglados} arreglado(s). ${report.errores.join(" ")}`.trim();
      } catch {
        state.notice = "El archivo no es un JSON válido. No se importó nada.";
      }
      paintAll();
    });
    footer.replaceChildren(
      el("summary", { text: `Guardado: ${all.length - localCount} en el registro, ${localCount} en este navegador${fixedCount ? `, ${fixedCount} marcado(s) como arreglado(s)` : ""}` }),
      el("p", { class: "bt-note", text: "Los reportes y las marcas de arreglado de este navegador no están en el registro oficial hasta que se exportan e incorporan con scripts/bugs.mjs importar. No hay sincronización automática." }),
      el("div", { class: "bt-actions" }, [
        exportBtn,
        el("label", { class: "bt-btn bt-btn--file" }, [el("span", { text: "Importar archivo (JSON)" }), importInput]),
      ]),
    );
  }

  function paintAll() {
    notice.textContent = state.notice;
    if (state.undo) notice.append(" ", el("button", { type: "button", class: "bt-btn", text: "Deshacer", onclick: () => reopen(state.undo) }));
    paintList();
    paintFooter();
  }

  paintAll();
  return { refresh: paintAll };
}
