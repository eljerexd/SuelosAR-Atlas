// Vista «Panel»: los recuadros están fijos. Con «Editar paneles» se arrastran por el título y se estiran
// por el borde derecho, el de abajo o la esquina. La disposición queda en este navegador. En el teléfono
// siguen apilados.
import * as P from "./panels-model.mjs";

const KEY = "atlas.panel-layout.v1";
let cleanup = null;

export function arrange(container, panels) {
  cleanup?.();
  const free = window.matchMedia("(min-width: 761px)");
  let layout = {};
  let editing = false; // Siempre arranca fijo: mover sin querer molesta más que un clic de más.
  try { layout = P.parseLayout(localStorage.getItem(KEY) || ""); } catch { /* sin almacenamiento */ }
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ schemaVersion: P.LAYOUT_SCHEMA, panels: layout })); } catch { /* sin almacenamiento */ }
  };
  const size = () => ({ width: container.clientWidth, height: container.clientHeight });

  function place({ id, node }) {
    const r = layout[id];
    if (!r) return;
    const shown = P.reachable(r, size().width);
    Object.assign(node.style, { left: `${shown.x}px`, top: `${shown.y}px`, width: `${r.w}px`, height: `${r.h}px`, zIndex: String(r.z || 1) });
  }

  function paint() {
    container.classList.toggle("control--free", free.matches);
    if (!free.matches) {
      for (const { node } of panels) node.removeAttribute("style");
      return;
    }
    if (!size().width) return; // La vista está oculta: se acomoda al mostrarse.
    const defaults = P.defaultRects(panels.map((p) => p.id), size());
    for (const p of panels) {
      layout[p.id] ||= { ...defaults[p.id], z: 1 };
      place(p);
    }
  }

  function front(panel) {
    const top = Math.max(1, ...Object.values(layout).map((r) => r.z || 1));
    if (!layout[panel.id] || (layout[panel.id].z === top && top > 1)) return;
    layout[panel.id].z = top + 1;
    panel.node.style.zIndex = String(top + 1);
    save();
  }

  function change(panel, rect) {
    layout[panel.id] = { ...rect, z: layout[panel.id].z };
    place(panel);
  }

  function drag(panel, event, update) {
    if (!free.matches || !editing || event.button !== 0) return;
    event.preventDefault();
    const start = { x: event.clientX, y: event.clientY, rect: { ...layout[panel.id] } };
    const target = event.currentTarget;
    target.setPointerCapture?.(event.pointerId);
    const move = (e) => change(panel, update(start.rect, e.clientX - start.x, e.clientY - start.y));
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
      container.classList.remove("control--dragging");
      save();
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
    container.classList.add("control--dragging");
  }

  for (const panel of panels) {
    const { node, title } = panel;
    node.addEventListener("pointerdown", () => front(panel));
    const bar = node.querySelector(".bt-bar");
    const grip = document.createElement("button");
    grip.type = "button";
    grip.className = "panel-grip";
    grip.textContent = "⠿";
    grip.title = "Arrastrá para mover. Con el teclado: flechas mueven, Mayús + flechas cambian el tamaño.";
    grip.setAttribute("aria-label", `Mover o cambiar el tamaño del panel ${title}. Flechas para mover, Mayús y flechas para el tamaño.`);
    grip.addEventListener("keydown", (event) => {
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!dir || !free.matches || !editing) return;
      event.preventDefault();
      const [dx, dy] = dir.map((v) => v * P.STEP * 2);
      change(panel, (event.shiftKey ? P.resized : P.moved)(layout[panel.id], dx, dy));
      save();
    });
    bar.prepend(grip);
    bar.addEventListener("pointerdown", (event) => {
      // El título arrastra; los botones de la barra siguen siendo botones.
      if (event.target.closest("button:not(.panel-grip), input, a")) return;
      drag(panel, event, P.moved);
    });
    for (const [side, update] of [
      ["e", (r, dx) => P.resized(r, dx, 0)],
      ["s", (r, dx, dy) => P.resized(r, 0, dy)],
      ["se", P.resized],
    ]) {
      const handle = document.createElement("div");
      handle.className = `panel-resize panel-resize--${side}`;
      handle.setAttribute("aria-hidden", "true");
      handle.addEventListener("pointerdown", (event) => drag(panel, event, update));
      node.append(handle);
    }
  }

  const tools = document.createElement("div");
  tools.className = "panel-tools";
  const reset = document.createElement("button");
  reset.type = "button";
  reset.className = "bt-btn";
  reset.textContent = "Restablecer";
  reset.addEventListener("click", () => {
    layout = {};
    paint();
    save();
    container.scrollTo(0, 0);
  });
  const toggle = document.createElement("button");
  toggle.type = "button";
  const setEditing = (value) => {
    editing = value;
    container.classList.toggle("control--editing", editing);
    toggle.className = editing ? "bt-btn bt-fix" : "bt-btn";
    toggle.textContent = editing ? "✓ Listo" : "✎ Editar paneles";
    toggle.setAttribute("aria-pressed", String(editing));
    reset.hidden = !editing;
  };
  toggle.addEventListener("click", () => setEditing(!editing));
  const escape = (event) => { if (editing && event.key === "Escape") { setEditing(false); toggle.focus(); } };
  container.addEventListener("keydown", escape);
  setEditing(false);
  tools.append(reset, toggle);
  container.prepend(tools);

  const observer = new ResizeObserver(() => paint());
  observer.observe(container);
  free.addEventListener("change", paint);
  cleanup = () => {
    observer.disconnect();
    free.removeEventListener("change", paint);
    container.removeEventListener("keydown", escape);
  };
  paint();
}
