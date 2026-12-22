// Disposición de los paneles: posición y tamaño. Sin DOM: también corre en Node.
export const LAYOUT_SCHEMA = 1;
export const MIN_W = 320;
export const MIN_H = 240;
export const STEP = 10; // todo se ajusta a múltiplos de 10 px, así los bordes quedan alineados
const GAP = 20;

const snap = (v) => Math.round(v / STEP) * STEP;

export function normalize(rect) {
  return {
    x: Math.max(0, snap(rect.x)),
    y: Math.max(0, snap(rect.y)),
    w: Math.max(MIN_W, snap(rect.w)),
    h: Math.max(MIN_H, snap(rect.h)),
  };
}

export const moved = (rect, dx, dy) => normalize({ ...rect, x: rect.x + dx, y: rect.y + dy });
export const resized = (rect, dw, dh) => normalize({ ...rect, w: rect.w + dw, h: rect.h + dh });

// De entrada, uno al lado del otro; si no entran, siguen abajo.
export function defaultRects(ids, { width, height }) {
  const perRow = Math.max(1, Math.min(ids.length, Math.floor((width - GAP) / (MIN_W + GAP))));
  const w = Math.min(460, Math.floor((width - GAP) / perRow) - GAP);
  const h = height - 2 * GAP;
  return Object.fromEntries(ids.map((id, i) => [id, normalize({
    x: GAP + (i % perRow) * (snap(w) + GAP),
    y: GAP + Math.floor(i / perRow) * (snap(h) + GAP),
    w,
    h,
  })]));
}

export function parseLayout(text) {
  try {
    const data = JSON.parse(text);
    if (data.schemaVersion !== LAYOUT_SCHEMA) return {};
    return Object.fromEntries(Object.entries(data.panels || {})
      .filter(([, r]) => r && [r.x, r.y, r.w, r.h].every(Number.isFinite))
      .map(([id, r]) => [id, { ...normalize(r), z: Number(r.z) || 0 }]));
  } catch {
    return {};
  }
}

// Si la ventana se achicó, ningún panel queda fuera de alcance por la derecha.
export const reachable = (rect, width) => ({ ...rect, x: Math.min(rect.x, Math.max(0, snap(width - 120))) });
