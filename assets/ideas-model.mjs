// Panel «Ideas»: modelo de datos. Sin DOM: también corre en Node.
// Las ideas son del responsable y viven en este navegador (localStorage); no cambian el mapa ni el catálogo.

export const IDEAS_SCHEMA = 1;
// Cada tipo se distingue por forma, color y texto.
export const TYPES = {
  funcion: "Función nueva",
  mejora: "Mejora",
  diseno: "Diseño",
  datos: "Datos y mapas",
};
export const STATES = ["pendiente", "hecha", "descartada"];
export const STATE_LABEL = { pendiente: "Pendiente", hecha: "Hecha", descartada: "Descartada" };

const ID_RE = /^I-\d{3,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIdea(x) {
  return Boolean(x && ID_RE.test(x.id || "") && String(x.title || "").trim() && TYPES[x.type] && STATES.includes(x.state) && DATE_RE.test(x.createdAt || ""));
}

export function nextIdeaId(list) {
  const max = list.reduce((m, x) => Math.max(m, Number(String(x.id).replace(/\D/g, "")) || 0), 0);
  return `I-${String(max + 1).padStart(3, "0")}`;
}

// Solo el título es obligatorio: anotar una idea tiene que llevar segundos.
export function buildIdea(form, { id, today, previous = null }) {
  const title = String(form.title || "").trim();
  if (!title) return { errors: ["Falta el título de la idea."] };
  return {
    idea: {
      id: previous?.id || id,
      title,
      detail: String(form.detail || "").trim(),
      type: TYPES[form.type] ? form.type : "funcion",
      area: String(form.area || ""),
      star: previous?.star || false,
      state: previous?.state || "pendiente",
      createdAt: previous?.createdAt || today,
      updatedAt: today,
    },
  };
}

export function groupIdeas(list) {
  const recientes = [...list].sort((a, b) => (a.createdAt === b.createdAt ? b.id.localeCompare(a.id) : b.createdAt.localeCompare(a.createdAt)));
  return {
    proximas: recientes.filter((x) => x.state === "pendiente" && x.star),
    pensar: recientes.filter((x) => x.state === "pendiente" && !x.star),
    archivo: recientes.filter((x) => x.state !== "pendiente"),
  };
}

export function exportIdeas(list, today) {
  return { schemaVersion: IDEAS_SCHEMA, origen: "atlas-ideas", exportado: today, ideas: list };
}

// Importar nunca pisa una idea existente: la misma idea se salta y, si el número ya está usado, toma otro.
export function importIdeas(list, payload) {
  const out = [...list];
  const report = { nuevas: 0, repetidas: 0, invalidas: 0 };
  if (!payload || !Array.isArray(payload.ideas)) return { ideas: out, report, error: "El archivo no tiene una lista de ideas." };
  for (const x of payload.ideas) {
    if (!isIdea(x)) { report.invalidas++; continue; }
    if (out.some((y) => y.title === x.title && y.createdAt === x.createdAt)) { report.repetidas++; continue; }
    out.push(out.some((y) => y.id === x.id) ? { ...x, id: nextIdeaId(out) } : { ...x });
    report.nuevas++;
  }
  return { ideas: out, report };
}

// ---------- Archivo elegido por el usuario (por ejemplo, en Drive o OneDrive) ----------
// `stamp` marca cada escritura: si el del archivo es el último que vio este navegador, nadie más lo cambió.
export function fileText(list, stamp) {
  return JSON.stringify({ ...exportIdeas(list, stamp.slice(0, 10)), guardado: stamp }, null, 2) + "\n";
}

export function parseFile(text) {
  if (!String(text).trim()) return { empty: true };
  try {
    const data = JSON.parse(text);
    if (data.schemaVersion !== IDEAS_SCHEMA || !Array.isArray(data.ideas)) return { error: "El archivo no es un archivo de ideas de Atlas." };
    return { ideas: data.ideas.filter(isIdea), stamp: data.guardado || "" };
  } catch {
    return { error: "El archivo no es un JSON válido." };
  }
}

// Junta dos listas sin perder nada. Para la misma idea (número y fecha) gana la modificada más tarde.
export function mergeIdeas(fromFile, local) {
  const same = (a, b) => a.id === b.id && a.createdAt === b.createdAt;
  const out = fromFile.map((f) => {
    const mine = local.find((l) => same(l, f));
    return mine && mine.updatedAt >= f.updatedAt ? mine : f;
  });
  return importIdeas(out, { ideas: local.filter((l) => !fromFile.some((f) => same(l, f))) }).ideas;
}

// Qué lista vale cuando hay archivo. `local`: { ideas, stamp, pending }.
export function reconcile(local, file) {
  if (file.empty) return local.ideas;
  if (local.stamp && file.stamp === local.stamp) return local.ideas;
  if (!local.stamp || local.pending) return mergeIdeas(file.ideas, local.ideas);
  return file.ideas;
}
