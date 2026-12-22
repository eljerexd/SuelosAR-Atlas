// Panel «Ideas»: anotar ideas nuevas al lado de los bugs. Reglas en ideas-model.mjs.
// Sin innerHTML: los datos entran solo con textContent o nodos DOM (CLAUDE.md).
import * as I from "./ideas-model.mjs";
import * as F from "./ideas-file.js";
import { el, todayISO, download } from "./control.js";
import { botonEncargo } from "./encargo.js";
import { encargoIdea } from "./encargo-model.mjs";

const KEY = "atlas.ideas.v1";

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ideas: [], stamp: "", pending: false, notice: "", readOnly: false };
    const parsed = JSON.parse(raw);
    if (parsed.schemaVersion !== I.IDEAS_SCHEMA || !Array.isArray(parsed.ideas)) throw new Error("formato");
    return { ideas: parsed.ideas.filter(I.isIdea), stamp: parsed.stamp || "", pending: Boolean(parsed.pending), notice: "", readOnly: false };
  } catch {
    // No se sobrescribe lo que no se pudo leer.
    return { ideas: [], stamp: "", pending: false, notice: "No se pudieron leer las ideas guardadas en este navegador. No se va a pisar lo que haya.", readOnly: true };
  }
}

const shape = (type) => el("span", { class: `idea-shape idea-shape--${type}`, "aria-hidden": "true" });

export function mount(root, input) {
  const loaded = load();
  const state = { ideas: loaded.ideas, stamp: loaded.stamp, pending: loaded.pending, notice: loaded.notice, open: new Set(), showForm: false, editing: null, showArchive: false, removed: null };
  // Archivo conectado: handle, si hay permiso y el último problema al leerlo o escribirlo.
  const file = { handle: null, ready: false, error: "" };
  let queue = Promise.resolve();

  const areas = new Map((input.catalog?.root?.children || []).map((n) => [n.id, n.title]));

  const notice = el("p", { class: "bt-note bt-notice", role: "status" });
  const formHolder = el("div", {});
  const listHolder = el("div", { class: "bt-scroll" });
  const footer = el("details", { class: "bt-foot" });
  const fileBar = el("div", { class: "idea-file", role: "status" });
  const addBtn = el("button", { type: "button", class: "bt-btn bt-btn--primary", "aria-expanded": "false", text: "+ Nueva idea", onclick: () => {
    if (state.showForm) closeForm(); else openForm(null);
  } });
  root.replaceChildren(el("section", { class: "bt bt--ideas", "aria-labelledby": "ideas-title" }, [
    el("div", { class: "bt-bar" }, [el("h2", { id: "ideas-title", class: "bt-title", text: "IDEAS NUEVAS" }), addBtn]),
    notice,
    formHolder,
    listHolder,
    fileBar,
    footer,
  ]));

  function saveBrowser() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ schemaVersion: I.IDEAS_SCHEMA, ideas: state.ideas, stamp: state.stamp, pending: state.pending }));
    } catch {
      state.notice = "No se pudo guardar en este navegador (almacenamiento lleno o bloqueado). Exportá las ideas para no perderlas.";
    }
  }

  // Aplica un cambio (lista → lista) sobre lo más nuevo y lo guarda en el navegador y, si hay, en el archivo.
  // En fila: dos cambios seguidos no escriben el archivo a la vez.
  function commit(update, message) {
    queue = queue.then(async () => {
      if (loaded.readOnly) { state.notice = loaded.notice; return; }
      let online = false;
      if (file.handle && file.ready) {
        try {
          const found = I.parseFile(await F.readText(file.handle));
          if (found.error) file.error = found.error;
          else {
            state.ideas = I.reconcile(state, found);
            online = true;
          }
        } catch {
          file.error = "No se pudo leer el archivo.";
        }
      }
      if (update) {
        state.ideas = update(state.ideas);
        state.notice = message;
      }
      if (online) {
        const stamp = new Date().toISOString();
        try {
          await F.writeText(file.handle, I.fileText(state.ideas, stamp));
          Object.assign(state, { stamp, pending: false });
          file.error = "";
        } catch {
          file.error = "No se pudo escribir en el archivo.";
          state.pending = true;
        }
      } else if (file.handle && update) {
        state.pending = true;
      }
      saveBrowser();
    }).then(paint);
    return queue;
  }

  async function change(id, patch, message) {
    state.removed = null;
    await commit((list) => list.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: todayISO() } : x)), message);
    listHolder.querySelector(`[data-idea="${id}"]`)?.focus();
  }

  async function remove(idea) {
    state.removed = idea;
    await commit((list) => list.filter((x) => x.id !== idea.id), `Idea ${idea.id} borrada.`);
    notice.querySelector("button")?.focus();
  }

  function restore() {
    const idea = state.removed;
    state.removed = null;
    commit((list) => [...list, idea], `Idea ${idea.id} recuperada.`);
  }

  // ---------- Archivo ----------
  async function connect(pick) {
    let handle;
    try {
      handle = await pick();
    } catch {
      return; // La ventana se cerró sin elegir.
    }
    try {
      if (!(await F.allowed(handle, true))) { state.notice = "Sin permiso para escribir en ese archivo."; paint(); return; }
      const found = I.parseFile(await F.readText(handle));
      if (found.error) { state.notice = `${found.error} Elegí otro: ese no se modificó.`; paint(); return; }
    } catch {
      state.notice = "No se pudo abrir ese archivo.";
      paint();
      return;
    }
    Object.assign(file, { handle, ready: true, error: "" });
    // Archivo nuevo para este navegador: se juntan sus ideas con las de acá.
    state.stamp = "";
    await F.remember(handle);
    await commit((list) => list, `Conectado a ${handle.name}.`);
  }

  async function reconnect() {
    if (!(await F.allowed(file.handle, true))) return;
    Object.assign(file, { ready: true, error: "" });
    await commit((list) => list, "Archivo conectado otra vez.");
  }

  async function disconnect() {
    await F.forget();
    Object.assign(file, { handle: null, ready: false, error: "" });
    Object.assign(state, { stamp: "", pending: false, notice: "Archivo desconectado. No se borró; las ideas siguen en este navegador." });
    saveBrowser();
    paint();
  }

  function paintFile() {
    const button = (text, onclick, extra = "") => el("button", { type: "button", class: `bt-btn ${extra}`.trim(), text, onclick });
    const line = (text, extra = "") => el("p", { class: `bt-note ${extra}`.trim(), text });
    let parts;
    if (!F.supported()) {
      parts = [line("Se guardan solo en este navegador. Guardar en un archivo funciona en Edge o Chrome de escritorio.")];
    } else if (!file.handle) {
      parts = [
        line("Se guardan solo en este navegador. Elegí un archivo (por ejemplo en Drive o OneDrive) para que queden ahí."),
        el("div", { class: "bt-actions" }, [
          button("Crear archivo…", () => connect(F.createFile), "bt-btn--primary"),
          button("Usar uno que ya tengo…", () => connect(F.openFile)),
        ]),
      ];
    } else if (!file.ready) {
      parts = [
        line(`Falta tu permiso para escribir en ${file.handle.name}. Mientras tanto se guarda en este navegador.`, "idea-file--warn"),
        el("div", { class: "bt-actions" }, [button("Reconectar archivo", reconnect, "bt-btn--primary"), button("Desconectar", disconnect, "bt-btn--ghost")]),
      ];
    } else {
      parts = [
        file.error
          ? line(`${file.error} Tus cambios quedan en este navegador.`, "idea-file--warn")
          : line(`✓ Guardando en ${file.handle.name}`, "idea-file--ok"),
        el("div", { class: "bt-actions" }, [button("Desconectar", disconnect, "bt-btn--ghost")]),
      ];
    }
    fileBar.replaceChildren(...parts);
  }

  // ---------- Formulario (nueva o editar) ----------
  function closeForm() {
    state.showForm = false;
    state.editing = null;
    formHolder.replaceChildren();
    addBtn.setAttribute("aria-expanded", "false");
  }

  function openForm(idea) {
    state.showForm = true;
    state.editing = idea;
    addBtn.setAttribute("aria-expanded", "true");
    const title = el("input", { type: "text", class: "bt-input", required: true, maxlength: "140" });
    title.value = idea?.title || "";
    const detail = el("textarea", { class: "bt-input", rows: "3" });
    detail.value = idea?.detail || "";
    const current = idea?.type || "funcion";
    const radios = Object.entries(I.TYPES).map(([key, label]) => {
      const radio = el("input", { type: "radio", name: "idea-type", value: key, class: "idea-type__radio" });
      radio.checked = key === current;
      return { radio, node: el("label", { class: `idea-type idea-type--${key}` }, [radio, shape(key), el("span", { text: label })]) };
    });
    const area = el("select", { class: "bt-input" }, [
      el("option", { value: "", text: "Sin indicar" }),
      ...[...areas].map(([id, name]) => el("option", { value: id, text: name })),
    ]);
    area.value = idea?.area || "";
    const error = el("div", { class: "bt-errors", role: "alert" });
    const form = el("form", { class: "bt-form", novalidate: true }, [
      el("h3", { class: "bt-form__title", text: idea ? `Editar ${idea.id}` : "Nueva idea" }),
      el("label", { class: "bt-field" }, [el("span", { text: "La idea *" }), title]),
      el("label", { class: "bt-field" }, [el("span", { text: "Contá más (opcional)" }), detail]),
      el("fieldset", { class: "idea-types" }, [el("legend", { text: "Tipo" }), ...radios.map((r) => r.node)]),
      el("label", { class: "bt-field" }, [el("span", { text: "Parte de la app (opcional)" }), area]),
      error,
      el("div", { class: "bt-actions" }, [
        el("button", { type: "submit", class: "bt-btn bt-btn--primary", text: idea ? "Guardar cambios" : "Guardar idea" }),
        el("button", { type: "button", class: "bt-btn bt-btn--ghost", text: "Cancelar", onclick: () => { closeForm(); addBtn.focus(); } }),
      ]),
    ]);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = { title: title.value, detail: detail.value, type: radios.find((r) => r.radio.checked)?.radio.value, area: area.value };
      const previous = state.editing;
      const build = (list) => I.buildIdea(values, { id: I.nextIdeaId(list), today: todayISO(), previous });
      const check = build(state.ideas);
      if (check.errors) { error.textContent = check.errors.join(" "); title.focus(); return; }
      state.removed = null;
      closeForm();
      // El número se asigna sobre la lista más nueva, así no choca con uno que haya llegado por el archivo.
      await commit((list) => {
        const { idea } = build(list);
        state.open.add(idea.id);
        return previous ? list.map((x) => (x.id === idea.id ? idea : x)) : [...list, idea];
      }, "Idea guardada.");
      addBtn.focus();
    });
    formHolder.replaceChildren(form);
    title.focus();
  }

  // ---------- Lista ----------
  function actions(x) {
    const button = (text, onclick, extra = "") => el("button", { type: "button", class: `bt-btn ${extra}`.trim(), text, onclick });
    const encargo = botonEncargo(() => encargoIdea(x, { catalog: input.catalog }), "bt-btn");
    const list = x.state === "pendiente"
      ? [
        button("✓ Marcar como hecha", () => change(x.id, { state: "hecha" }, `${x.id} marcada como hecha.`), "bt-fix"),
        button(x.star ? "Quitar de próximas" : "★ Pasar a próximas", () => change(x.id, { star: !x.star }, x.star ? `${x.id} salió de próximas.` : `${x.id} pasó a próximas.`)),
        encargo,
        button("Editar", () => openForm(x), "bt-btn--ghost"),
        button("Descartar", () => change(x.id, { state: "descartada" }, `${x.id} descartada.`), "bt-btn--ghost"),
      ]
      : [
        button("Volver a pendientes", () => change(x.id, { state: "pendiente" }, `${x.id} volvió a pendientes.`)),
        button("Borrar", () => remove(x), "bt-btn--ghost"),
      ];
    return el("div", { class: "bt-actions bt-actions--top" }, list);
  }

  function card(x) {
    const open = state.open.has(x.id);
    const detailId = `idea-d-${x.id}`;
    const meta = [I.TYPES[x.type], areas.get(x.area), x.state === "pendiente" ? null : I.STATE_LABEL[x.state]].filter(Boolean).join(" · ");
    return el("li", { class: `bt-card idea-card idea-card--${x.type}` }, [
      el("button", {
        type: "button", class: "bt-card__btn", "data-idea": x.id, "aria-expanded": String(open), "aria-controls": detailId,
        onclick: () => {
          if (state.open.has(x.id)) state.open.delete(x.id); else state.open.add(x.id);
          paint();
          listHolder.querySelector(`[data-idea="${x.id}"]`)?.focus();
        },
      }, [
        el("span", { class: "bt-card__title", text: x.title }),
        el("span", { class: "bt-card__meta" }, [shape(x.type), el("span", { class: "bt-where", text: meta })]),
      ]),
      open
        ? el("div", { id: detailId, class: "bt-detail" }, [
          x.detail ? el("p", { class: "idea-detail", text: x.detail }) : null,
          actions(x),
          el("p", { class: "bt-where", text: `${x.id} · anotada el ${x.createdAt}` }),
        ])
        : el("div", { id: detailId, hidden: true }),
    ]);
  }

  function paint() {
    notice.textContent = state.notice;
    if (state.removed) notice.append(" ", el("button", { type: "button", class: "bt-btn", text: "Deshacer", onclick: restore }));

    const groups = I.groupIdeas(state.ideas);
    const shown = [
      { key: "proximas", title: "Próximas", items: groups.proximas },
      { key: "pensar", title: "Para pensar", items: groups.pensar },
      ...(state.showArchive ? [{ key: "archivo", title: "Hechas y descartadas", items: groups.archivo }] : []),
    ].filter((g) => g.items.length);
    const body = shown.length
      ? shown.map((g) => el("section", { class: `bt-group idea-group--${g.key}`, "aria-label": g.title }, [
        el("h3", { class: "bt-group__title" }, [el("span", { text: g.title }), el("span", { class: "bt-group__count", text: g.items.length })]),
        el("ol", { class: "bt-list" }, g.items.map(card)),
      ]))
      : [el("p", { class: "bt-empty", text: "No hay ideas pendientes. Anotá una con «+ Nueva idea»." })];
    const toggle = groups.archivo.length
      ? el("button", {
        type: "button", class: "bt-btn bt-btn--ghost bt-toggle-closed idea-toggle", "aria-pressed": String(state.showArchive),
        text: state.showArchive ? "Ocultar hechas y descartadas" : `Ver hechas y descartadas (${groups.archivo.length})`,
        onclick: () => { state.showArchive = !state.showArchive; paint(); listHolder.querySelector(".idea-toggle")?.focus(); },
      })
      : null;
    listHolder.replaceChildren(...body, ...(toggle ? [toggle] : []));
    paintFile();
    paintFooter();
  }

  function paintFooter() {
    const file = el("input", { type: "file", accept: "application/json,.json", class: "bt-file" });
    file.addEventListener("change", async () => {
      const picked = file.files && file.files[0];
      if (!picked) return;
      try {
        const payload = JSON.parse(await picked.text());
        const { report, error } = I.importIdeas(state.ideas, payload);
        state.removed = null;
        await commit((list) => I.importIdeas(list, payload).ideas,
          error || `Importado: ${report.nuevas} nueva(s), ${report.repetidas} repetida(s), ${report.invalidas} no válida(s).`);
      } catch {
        state.notice = "El archivo no es un JSON válido. No se importó nada.";
        paint();
      }
    });
    footer.replaceChildren(
      el("summary", { text: `${state.ideas.length} idea(s) · copias de respaldo` }),
      el("p", { class: "bt-note", text: "Una copia suelta de las ideas, para guardar aparte o pasar a otro navegador." }),
      el("div", { class: "bt-actions" }, [
        state.ideas.length
          ? el("button", { type: "button", class: "bt-btn", text: "Exportar ideas (JSON)", onclick: () => {
            download(`atlas_ideas_${todayISO()}.json`, JSON.stringify(I.exportIdeas(state.ideas, todayISO()), null, 2) + "\n");
          } })
          : null,
        el("label", { class: "bt-btn bt-btn--file" }, [el("span", { text: "Importar ideas (JSON)" }), file]),
      ]),
    );
  }

  paint();
  // Si ya había un archivo elegido, se vuelve a leer al abrir Atlas.
  if (F.supported()) {
    F.savedHandle().then(async (handle) => {
      if (!handle) return;
      file.handle = handle;
      file.ready = await F.allowed(handle).catch(() => false);
      if (file.ready) await commit(null);
      else paint();
    });
  }
}
