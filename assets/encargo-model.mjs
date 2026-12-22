// Texto del botón «Copiar encargo»: reúne lo que Atlas sabe de un bug o de una tarjeta para pegarlo
// en Claude Code. Sin DOM: también corre en Node. Solo usa datos del catálogo y del registro de bugs.
import { STATE_LABEL, PRIORITY_LABEL } from "./control-model.mjs";
import { TYPES } from "./ideas-model.mjs";

const PROYECTO = "Proyecto: SuelosAR (app Flutter de suelos, Android y Windows).";
const PLAT = { android: "Android", windows: "Windows", navegador: "Navegador", ambas: "Android y Windows" };
const CERRADOS = ["cerrado", "corregido_pendiente_validacion"];

const lista = (items) => items.map((x) => `- ${x}`).join("\n");
const bloque = (titulo, cuerpo) => (cuerpo ? `${titulo}:\n${cuerpo}` : null);
const linea = (titulo, valor) => (valor ? `${titulo}: ${valor}` : null);
const unicos = (items) => [...new Set(items.filter(Boolean))];
const armar = (partes) => partes.filter(Boolean).join("\n\n") + "\n";

function indice(catalog) {
  const nodos = new Map();
  const padres = new Map();
  (function walk(n, padre) {
    if (!n) return;
    nodos.set(n.id, n);
    if (padre) padres.set(n.id, padre);
    (n.children || []).forEach((c) => walk(c, n.id));
  })(catalog?.root, null);
  return { nodos, padres };
}

// Rutas de una tarjeta: las propias y las de cada plataforma.
function rutas(n) {
  return unicos([...(n?.paths || []), ...(n?.localOnlyPaths || []), ...(n?.platforms?.android?.paths || []), ...(n?.platforms?.windows?.paths || [])]);
}

function cuidados(archivos) {
  return lista([
    "Antes de tocar nada, leé CLAUDE.md y PROJECT.md del proyecto.",
    ...(archivos.some((p) => p.startsWith("lib/gis")) ? ["El motor GIS solo se modifica ante un error demostrado."] : []),
    "No cambies la versión, las claves ni la firma. No hagas commit ni push sin que te lo pida.",
    "Estos datos salen de un registro cargado a mano: comprobalos contra el código.",
  ]);
}

// Las ocurrencias de la fecha más reciente: lo último que se vio pesa más que la descripción original.
function ultimas(bug) {
  const vistas = bug.occurrences || [];
  const fecha = vistas.map((o) => o.date).sort().pop();
  return vistas.filter((o) => o.date === fecha && o.observed).map((o) => `${o.date}, ${PLAT[o.platform] || o.platform || "sin plataforma indicada"}: ${o.observed}`);
}

export function encargoBug(bug, { catalog } = {}) {
  const { nodos } = indice(catalog);
  const afectadas = (bug.functionalityIds || []).map((id) => nodos.get(id)).filter(Boolean);
  // Los archivos anotados en el bug mandan; si no hay, los de las tarjetas afectadas.
  const archivos = bug.files?.length ? bug.files : unicos(afectadas.flatMap(rutas));
  const posible = bug.state === "posible";
  return armar([
    PROYECTO,
    posible
      ? `Tarea: investigar si esto es un bug real (${bug.id}): ${bug.title}\nNo cambies código hasta confirmarlo con evidencia.`
      : `Tarea: arreglar el bug ${bug.id}: ${bug.title}`,
    linea("Qué pasa", bug.description),
    linea("Impacto", bug.impact),
    linea("Plataformas", (bug.platforms || []).map((p) => PLAT[p] || p).join(", ")),
    linea("Prioridad", PRIORITY_LABEL[bug.priority]),
    bloque("Cómo reproducirlo", (bug.stepsToReproduce || []).map((x, i) => `${i + 1}. ${x}`).join("\n")),
    linea("Se esperaba", bug.expected),
    linea("Se observó", bug.observed),
    bloque("Vez más reciente", ultimas(bug).length ? lista(ultimas(bug)) : ""),
    bug.confirmedCause ? linea("Causa confirmada", bug.confirmedCause) : linea("Posible causa (sin confirmar)", bug.possibleCause),
    bloque("Ya se probó y no sirvió", bug.attempts?.length ? lista(bug.attempts) : ""),
    bloque("Archivos para mirar", archivos.length ? lista(archivos) : ""),
    bloque("Tiene que pasar", bug.tests?.length ? lista(bug.tests) : ""),
    linea("Afecta a", afectadas.map((n) => n.title).join(", ")),
    linea("Estado en el registro", STATE_LABEL[bug.state]),
    bloque("Cuidados", cuidados(archivos)),
  ]);
}

export function encargoIdea(idea, { catalog } = {}) {
  const { nodos } = indice(catalog);
  const area = nodos.get(idea.area);
  return armar([
    PROYECTO,
    `Tarea: desarrollar esta idea: ${idea.title}`,
    linea("Tipo", TYPES[idea.type]),
    linea("Parte de la app", area?.title),
    linea("Detalle", idea.detail),
    "Antes de escribir código, revisá qué hay hecho, proponé un plan corto y esperá mi OK.",
    bloque("Cuidados", cuidados(area ? rutas(area) : [])),
  ]);
}

export function encargoNodo(id, { catalog, bugs = [], local = null } = {}) {
  const { nodos, padres } = indice(catalog);
  const n = nodos.get(id);
  if (!n) return "";
  const camino = [];
  for (let p = padres.get(id); p && p !== catalog.root.id; p = padres.get(p)) camino.unshift(nodos.get(p).title);
  const dentro = [];
  (function walk(x) {
    dentro.push(x);
    (x.children || []).forEach(walk);
  })(n);
  const ids = new Set(dentro.map((x) => x.id));
  const archivos = unicos(dentro.flatMap(rutas));
  const etiqueta = (dim, v) => catalog.dimensions?.[dim]?.[v]?.label;
  const estado = [
    `Estado: ${catalog.statuses?.[n.status]?.label || n.status}.`,
    etiqueta("implementation", n.implementation) ? `Implementación: ${etiqueta("implementation", n.implementation)}.` : "",
    etiqueta("validation", n.validation) ? `Validación: ${etiqueta("validation", n.validation)}.` : "",
  ].filter(Boolean).join(" ");
  const abiertos = bugs.filter((b) => !CERRADOS.includes(b.state) && (b.functionalityIds || []).some((x) => ids.has(x)));
  const sinTerminar = (n.children || []).filter((c) => c.status !== "IMPLEMENTADO");
  const cambiados = unicos([...(local?.sinPublicar?.archivos || []), ...(local?.sinCommit?.archivos || [])]);
  return armar([
    PROYECTO,
    `Tema: «${n.title}»${camino.length ? ` (${camino.join(" › ")})` : ""}`,
    linea("Qué es", n.description),
    estado,
    linea("Implementación", n.implementationNote),
    linea("Última validación", n.validationNote),
    bloque("Qué falta", n.pending?.length ? lista(n.pending) : ""),
    bloque("Notas", n.notes?.length ? lista(n.notes) : ""),
    bloque("Sin terminar dentro de este tema", sinTerminar.length
      ? lista(sinTerminar.map((c) => `${c.title}: ${catalog.statuses?.[c.status]?.label || c.status}`)) : ""),
    bloque("Bugs sin cerrar", abiertos.length ? lista(abiertos.map((b) => `${b.id} (${STATE_LABEL[b.state]}): ${b.title}`)) : ""),
    bloque("Archivos para mirar", archivos.length ? lista(archivos) : ""),
    linea("Depende de", (n.dependencies || []).map((x) => nodos.get(x)?.title).filter(Boolean).join(", ")),
    bloque("Cambios en mi compu que no están en GitHub", cambiados.length ? lista(cambiados) : ""),
    bloque("Cuidados", cuidados(archivos)),
    "Lo que quiero que hagas: ",
  ]);
}
