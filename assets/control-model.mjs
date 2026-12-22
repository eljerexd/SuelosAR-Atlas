// BUG TRACKER de SuelosAR (vista Panel): modelo de datos. Sin DOM: también corre en Node.
// Fuente oficial: data/atlas_bugs.json. Los cambios hechos en el navegador viven aparte (localStorage)
// y nunca reemplazan el archivo oficial. Ver docs/ATLAS_PANEL_PRODUCTO.md.

export const PRIORITIES = ["P0", "P1", "P2", "P3"];
export const PRIORITY_LABEL = { P0: "Crítica", P1: "Alta", P2: "Media", P3: "Baja" };
export const STATES = ["posible", "abierto", "corregido_pendiente_validacion", "cerrado"];
export const STATE_LABEL = {
  posible: "Posible bug",
  abierto: "Abierto",
  corregido_pendiente_validacion: "Corregido, pendiente de validación",
  cerrado: "Cerrado",
};
export const ORIGINS = ["auditoria", "prueba_automatizada", "prueba_dispositivo", "validacion_manual", "revision_tecnica", "manual"];
export const ORIGIN_LABEL = {
  auditoria: "Auditoría o revisión de datos",
  prueba_automatizada: "Prueba automatizada",
  prueba_dispositivo: "Prueba en dispositivo",
  validacion_manual: "Validación manual",
  revision_tecnica: "Revisión técnica",
  manual: "Registro manual desde Atlas",
};
export const PLATFORMS = ["android", "windows", "ambas", "navegador"];
export const EVIDENCE_TYPES = ["captura", "log", "test", "informe", "registro"];
export const GROUPS = {
  sin_cerrar: { label: "Sin cerrar", states: ["posible", "abierto", "corregido_pendiente_validacion"] },
  posibles: { label: "Posibles (sin confirmar)", states: ["posible"] },
  corregidos: { label: "Corregidos, pendientes de validación", states: ["corregido_pendiente_validacion"] },
  cerrados: { label: "Cerrados", states: ["cerrado"] },
  todos: { label: "Todos", states: STATES },
};
export const LOCAL_SCHEMA = 3;

const ID_RE = /^B-\d{3,}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PRIORITY_RANK = Object.fromEntries(PRIORITIES.map((p, i) => [p, i]));

export function hashText(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(16);
}

export function isDate(value) {
  return typeof value === "string" && DATE_RE.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"));
}

// Plataforma en el tracker: «ambas» equivale a android y windows.
export function platformList(value) {
  return value === "ambas" ? ["android", "windows"] : [value];
}

export function validateBug(b) {
  const e = [];
  if (!b || typeof b !== "object") return ["El registro no es un objeto."];
  if (!ID_RE.test(b.id || "")) e.push(`${b.id}: id inválido (formato B-000).`);
  if (!b.title || !String(b.title).trim()) e.push(`${b.id}: falta el título.`);
  if (!STATES.includes(b.state)) e.push(`${b.id}: estado «${b.state}» no existe.`);
  if (b.state === "posible") {
    if (b.priority !== null) e.push(`${b.id}: un posible bug no tiene prioridad hasta confirmarse.`);
  } else if (!PRIORITIES.includes(b.priority) && !(b.state === "cerrado" && b.priority === null)) {
    e.push(`${b.id}: prioridad «${b.priority}» no existe (P0 a P3).`);
  }
  if (!Array.isArray(b.platforms)) e.push(`${b.id}: la plataforma debe ser una lista.`);
  if (!isDate(b.detectedAt)) e.push(`${b.id}: fecha de detección inválida (AAAA-MM-DD).`);
  if (!ORIGINS.includes(b.origin)) e.push(`${b.id}: origen «${b.origin}» no existe.`);
  if (!Array.isArray(b.stepsToReproduce)) e.push(`${b.id}: los pasos deben ser una lista.`);
  for (const ev of b.evidence || []) {
    if (!EVIDENCE_TYPES.includes(ev.type) || !ev.ref) e.push(`${b.id}: evidencia incompleta.`);
  }
  if (b.confirmedCause && (!b.evidence || b.evidence.length === 0)) {
    e.push(`${b.id}: una causa confirmada exige evidencia.`);
  }
  for (const o of b.occurrences || []) {
    if (!o.id || !isDate(o.date)) e.push(`${b.id}: ocurrencia ${o.id || "?"} sin fecha válida.`);
  }
  if (b.state === "cerrado" && !(b.closure && b.closure.evidence && b.closure.evidence.length)) {
    e.push(`${b.id}: un bug cerrado exige evidencia de la validación.`);
  }
  return e;
}

// Un bug se cierra solo con una validación posterior a una corrección, con evidencia.
export function canClose(b) {
  if (b.state === "cerrado") return { ok: false, reason: "Ya está cerrado." };
  if (b.state !== "corregido_pendiente_validacion") {
    return { ok: false, reason: "Primero hay que marcarlo como corregido. Cerrar exige una validación posterior." };
  }
  const validation = (b.occurrences || []).find((o) => o.kind === "validacion" && (o.evidence || []).length > 0);
  if (!validation) {
    return { ok: false, reason: "Falta una validación con evidencia. Registrarla como ocurrencia de tipo «validación» con su captura, log o resultado de prueba." };
  }
  return { ok: true, validation };
}

export function sortBugs(list) {
  return [...list].sort((a, b) => {
    const pa = a.priority === null ? 99 : PRIORITY_RANK[a.priority];
    const pb = b.priority === null ? 99 : PRIORITY_RANK[b.priority];
    if (pa !== pb) return pa - pb;
    if (a.detectedAt !== b.detectedAt) return a.detectedAt < b.detectedAt ? 1 : -1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function filterBugs(list, { group = "sin_cerrar", priority = "todas", platform = "todas", query = "" } = {}) {
  const states = (GROUPS[group] || GROUPS.sin_cerrar).states;
  const q = normalize(query);
  return sortBugs(list).filter((b) => {
    if (!states.includes(b.state)) return false;
    if (priority !== "todas" && b.priority !== priority) return false;
    if (platform !== "todas" && !b.platforms.some((p) => platformList(platform).includes(p))) return false;
    if (q) {
      const hay = normalize([b.id, b.title, b.description, ...(b.functionalityIds || []), ...(b.legacyIds || [])].join(" "));
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function groupCounts(list) {
  const out = {};
  for (const [key, g] of Object.entries(GROUPS)) out[key] = list.filter((b) => g.states.includes(b.state)).length;
  return out;
}

export function priorityCounts(list) {
  const open = list.filter((b) => b.state !== "cerrado" && b.priority);
  return Object.fromEntries(PRIORITIES.map((p) => [p, open.filter((b) => b.priority === p).length]));
}

function normalize(text) {
  return String(text || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function nextBugId(list) {
  const max = list.reduce((m, b) => Math.max(m, Number(String(b.id).replace(/\D/g, "")) || 0), 0);
  return `B-${String(max + 1).padStart(3, "0")}`;
}

// Marca «arreglado» del usuario. Vive aparte de las copias locales para no congelar el resto del bug:
// si el registro oficial suma datos, se ven; si suma una detección nueva, el bug vuelve a abrirse.
const detections = (b) => (b.occurrences || []).filter((o) => o.kind !== "validacion").length;

export function fixMark(bug, today) {
  return { date: today, detections: detections(bug) };
}

export function applyFixMark(bug, mark) {
  if (!mark || bug.state === "cerrado" || detections(bug) > mark.detections) return bug;
  const b = JSON.parse(JSON.stringify(bug));
  const note = `Marcado como arreglado en el Panel el ${mark.date}.`;
  (b.history ||= []).push({ date: mark.date, event: "Estado", detail: `${STATE_LABEL[b.state]} → Cerrado. ${note}` });
  b.state = "cerrado";
  b.closure = { date: mark.date, reason: "confirmado_usuario", evidence: [{ type: "registro", ref: note, note: "" }] };
  b.fixedByUser = mark.date;
  return b;
}

// Combina el archivo oficial con los cambios locales. Un cambio local sobre un bug oficial
// queda marcado si el archivo oficial cambió después (su hash de base ya no coincide).
export function effectiveBugs(official, local) {
  const base = (official && official.bugs) || [];
  const overrides = (local && local.bugs) || {};
  const notices = [];
  const byId = new Map(base.map((b) => [b.id, b]));
  for (const [id, entry] of Object.entries(overrides)) {
    const bug = { ...entry.bug, local: true };
    if (byId.has(id) && hashText(JSON.stringify(byId.get(id))) !== entry.baseHash) {
      notices.push(`${id}: el archivo oficial cambió después de tu copia local. Tu copia puede no incluir esos cambios.`);
    }
    byId.set(id, bug);
  }
  for (const [id, mark] of Object.entries(local?.fixed || {})) {
    if (byId.has(id)) byId.set(id, applyFixMark(byId.get(id), mark));
  }
  return { bugs: sortBugs([...byId.values()]), notices };
}

export function emptyLocal() {
  return { schemaVersion: LOCAL_SCHEMA, bugs: {} };
}

// Siguiente número de ocurrencia libre (no reutiliza números aunque haya huecos o importaciones).
export function nextOccurrenceNumber(bug) {
  const max = (bug.occurrences || []).reduce((m, o) => Math.max(m, Number(String(o.id).replace(/\D/g, "")) || 0), 0);
  return max + 1;
}

// Aplica un cambio a un bug y devuelve una copia nueva con su historial. No muta el original.
// change: { type: "estado" | "prioridad" | "comentario" | "evidencia" | "asociar" | "ocurrencia" | "corregido", ... }
export function applyChange(bug, change, today) {
  const b = JSON.parse(JSON.stringify(bug));
  const hist = (event, detail) => b.history.push({ date: today, event, detail });
  if (change.type === "estado") {
    const next = change.value;
    if (!STATES.includes(next)) return { error: "Estado no válido." };
    if (next === "posible") return { error: "Un bug confirmado no vuelve a posible. Crear un registro nuevo si hace falta." };
    if (b.state === "posible" && next !== "posible") {
      // Confirmar un posible bug: exige prioridad en el mismo cambio.
      if (!PRIORITIES.includes(change.priority)) return { error: "Para confirmar un posible bug, elegir su prioridad (P0 a P3) en el mismo cambio." };
      if (!change.note) return { error: "Explicar por qué el defecto queda confirmado." };
      b.priority = change.priority;
      b.priorityBasis = change.note;
      b.priorityConfirmed = false;
      hist("Prioridad", `${change.priority}. ${change.note}`);
    }
    if (next === "cerrado" && change.motivo === "no_reproducido") {
      // Cierre sin corrección: el defecto no volvió a aparecer en las pruebas. No hay validación de arreglo.
      if (b.state !== "abierto") return { error: "Solo un bug abierto puede cerrarse como no reproducido." };
      if (!b.evidence || b.evidence.length === 0) return { error: "Cerrar como no reproducido exige evidencia registrada en el bug." };
      if (!change.note) return { error: "Explicar por qué el defecto ya no se reproduce." };
      b.closure = { date: today, evidence: [...b.evidence], reason: "no_reproducido", note: change.note };
    } else if (next === "cerrado") {
      const c = canClose(b);
      if (!c.ok) return { error: c.reason };
      b.closure = { date: today, evidence: c.validation.evidence, occurrenceId: c.validation.id };
    }
    if (next === "corregido_pendiente_validacion" && !change.note) return { error: "Registrar qué se corrigió y cómo se verificó la corrección." };
    if (b.state === next) return { error: "El bug ya está en ese estado." };
    hist("Estado", `${STATE_LABEL[b.state]} → ${STATE_LABEL[next]}${change.note ? ". " + change.note : ""}`);
    b.state = next;
  } else if (change.type === "prioridad") {
    if (!PRIORITIES.includes(change.value)) return { error: "Prioridad no válida (P0 a P3)." };
    if (b.state === "posible") return { error: "Un posible bug no tiene prioridad hasta confirmarse. Cambiar primero el estado a Abierto, con su prioridad." };
    if (!change.note) return { error: "Explicar por qué cambia la prioridad." };
    hist("Prioridad", `${b.priority || "sin prioridad"} → ${change.value}. ${change.note}`);
    b.priority = change.value;
    b.priorityBasis = change.note;
    b.priorityConfirmed = false;
  } else if (change.type === "comentario") {
    if (!String(change.text || "").trim()) return { error: "El comentario está vacío." };
    b.comments.push({ date: today, text: change.text.trim() });
    hist("Comentario", change.text.trim().slice(0, 120));
  } else if (change.type === "evidencia") {
    if (!EVIDENCE_TYPES.includes(change.evidence.type) || !change.evidence.ref) return { error: "La evidencia necesita tipo y referencia." };
    b.evidence.push(change.evidence);
    hist("Evidencia", `${change.evidence.type}: ${change.evidence.ref}`);
  } else if (change.type === "asociar") {
    const ref = String(change.ref || "").trim();
    if (/^PF-\d{3}$/.test(ref)) b.relatedChecks = [...new Set([...b.relatedChecks, ref])];
    else if (/^PR-\d{3}$/.test(ref)) b.relatedRuns = [...new Set([...b.relatedRuns, ref])];
    else if (/^MV-\d{3}$/.test(ref)) b.relatedManualTasks = [...new Set([...b.relatedManualTasks, ref])];
    else return { error: "Usar un identificador de prueba: PF-000, PR-000 o MV-000." };
    hist("Asociación", ref);
  } else if (change.type === "ocurrencia") {
    const occ = change.occurrence;
    if (!isDate(occ.date) || !ORIGINS.includes(occ.origin) || !occ.observed) return { error: "La ocurrencia necesita fecha, origen y resultado observado." };
    const n = nextOccurrenceNumber(b);
    b.occurrences.push({ ...occ, id: `O-${n}`, kind: occ.kind === "validacion" ? "validacion" : "deteccion", evidence: occ.evidence || [] });
    if (occ.kind === "validacion" && b.state === "corregido_pendiente_validacion") hist("Validación", occ.observed);
    else hist("Nueva ocurrencia", `${occ.origin}: ${occ.observed}`);
  } else {
    return { error: "Cambio no reconocido." };
  }
  return { bug: b };
}

// Reporte rápido desde el Panel: solo título, descripción y prioridad son obligatorios.
// Fecha y estado inicial («Abierto») se asignan solos. La causa no se pide.
export function buildQuickBug(form, { id, today }) {
  const errors = [];
  const title = String(form.title || "").trim();
  const description = String(form.description || "").trim();
  if (!title) errors.push("Falta el título del error.");
  if (!description) errors.push("Falta la descripción del error.");
  if (!PRIORITIES.includes(form.priority)) errors.push("Elegir la prioridad: crítica, alta, media o baja.");
  const platform = String(form.platform || "");
  if (platform && !PLATFORMS.includes(platform)) errors.push("La plataforma no es válida.");
  const evidence = String(form.evidenceRef || "").trim();
  if (errors.length) return { errors };
  const bug = {
    id, title, description, priority: form.priority,
    priorityBasis: "Asignada al reportar. Sin confirmar por el responsable.", priorityConfirmed: false,
    state: "abierto", possibleCause: null, confirmedCause: null, impact: "No registrado.",
    platforms: platform ? platformList(platform) : [],
    appVersions: [], functionalityIds: [], relatedChecks: [], relatedRuns: [], relatedManualTasks: [], legacyIds: [],
    stepsToReproduce: [], expected: "No registrado.", observed: description,
    evidence: evidence ? [{ type: "captura", ref: evidence, note: "" }] : [],
    detectedAt: today, origin: "manual", nextAction: "Pendiente de investigar.",
    occurrences: [], comments: [],
    history: [{ date: today, event: "Reportado", detail: "Reportado desde el Panel." }], closure: null,
  };
  const problems = validateBug(bug);
  if (problems.length) return { errors: problems };
  return { bug };
}

// Recorre el catálogo y devuelve el título de una funcionalidad por id.
export function functionalityTitle(catalog, id) {
  if (!catalog || !catalog.root) return null;
  let found = null;
  const walk = (n) => {
    if (found) return;
    if (n.id === id) { found = n.title; return; }
    (n.children || []).forEach(walk);
  };
  walk(catalog.root);
  return found;
}

// Importa un archivo exportado desde el navegador al registro local. Nunca cambia campos de bugs oficiales,
// salvo añadir ocurrencias y comentarios nuevos. Devuelve un informe de lo aplicado y lo rechazado.
export function importLocal(local, payload, official) {
  const report = { nuevos: 0, ocurrencias: 0, comentarios: 0, arreglados: 0, ignorados: [], errores: [] };
  const next = JSON.parse(JSON.stringify(local));
  const officialById = new Map(((official && official.bugs) || []).map((b) => [b.id, b]));
  if (!payload || !Array.isArray(payload.bugs)) {
    report.errores.push("El archivo no tiene una lista de bugs.");
    return { local: next, report };
  }
  for (const incoming of payload.bugs) {
    const errs = validateBug(incoming);
    if (errs.length) { report.errores.push(...errs); continue; }
    const existing = next.bugs[incoming.id]?.bug || officialById.get(incoming.id);
    if (!existing) {
      next.bugs[incoming.id] = { bug: { ...incoming, local: undefined }, baseHash: null };
      report.nuevos++;
      continue;
    }
    if (existing.title !== incoming.title) {
      report.errores.push(`${incoming.id}: el identificador ya existe con otro título. No se importó.`);
      continue;
    }
    const hadLocal = Boolean(next.bugs[incoming.id]);
    const base = next.bugs[incoming.id] || { bug: JSON.parse(JSON.stringify(existing)), baseHash: hashText(JSON.stringify(officialById.get(incoming.id) || existing)) };
    const b = base.bug;
    const before = b.occurrences.length + b.comments.length;
    for (const occ of incoming.occurrences || []) {
      if (!b.occurrences.some((o) => o.date === occ.date && o.observed === occ.observed)) {
        b.occurrences.push({ ...occ, id: `O-${nextOccurrenceNumber(b)}` });
        report.ocurrencias++;
      }
    }
    for (const c of incoming.comments || []) {
      if (!b.comments.some((x) => x.date === c.date && x.text === c.text)) {
        b.comments.push(c);
        report.comentarios++;
      }
    }
    if (incoming.state !== existing.state || incoming.priority !== existing.priority) {
      report.ignorados.push(`${incoming.id}: cambio de estado o prioridad. Se aplica desde el Panel con su motivo o con el script.`);
    }
    // Un registro oficial sin novedades no genera copia local: solo se guarda si ya existía
    // o si el archivo aporta ocurrencias o comentarios nuevos.
    if (hadLocal || b.occurrences.length + b.comments.length !== before) next.bugs[incoming.id] = base;
  }
  for (const f of payload.arreglados || []) {
    if (!(officialById.has(f?.id) || next.bugs[f?.id]) || !isDate(f.date) || !Number.isInteger(f.detections)) {
      report.errores.push(`${f?.id}: marca de arreglado incompleta o de un bug que no existe.`);
      continue;
    }
    (next.fixed ||= {})[f.id] = { date: f.date, detections: f.detections };
    report.arreglados++;
  }
  return { local: next, report };
}

// Exporta solo los registros creados o modificados en el navegador, en el formato que importa importLocal().
export function exportLocal(local) {
  return {
    schemaVersion: LOCAL_SCHEMA,
    origen: "atlas-local",
    exportado: new Date().toISOString().slice(0, 10),
    bugs: Object.values(local.bugs).map((e) => e.bug),
    arreglados: Object.entries(local.fixed || {}).map(([id, mark]) => ({ id, ...mark })),
  };
}
