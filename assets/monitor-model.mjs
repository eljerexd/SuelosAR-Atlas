// Monitor local de SuelosAR: interpretación de un escaneo. Sin DOM ni disco: corre en Node
// (scripts/monitor-local.mjs, tests) y puede probarse con datos ficticios.
// Entrada: el resultado de scanRepository (assets/local-scan.js), el escaneo anterior (o null),
// el catálogo de Atlas y las decisiones del usuario. Salida: hallazgos con su evidencia.
// Regla: detectar código no significa que esté implementado ni que funcione. Nunca marca VALIDADO
// ni agrega nodos: las propuestas quedan para que el usuario las apruebe y edite el catálogo.

import { reconocerProvincias, camelDe } from "./provincias-model.mjs";
import { isSensitive, isExcludedDir } from "./local-scan.js";
import { analizarDesarrollos } from "./arquitectura-model.mjs";
export const ESTADOS_DETECCION = ["DETECTADO", "IDENTIFICADO", "PROPUESTA", "INCORPORADO", "VALIDADO"];
export const RELACIONES = {
  AMPLIACION: "Ampliación de un módulo existente",
  POSIBLE_EXISTENTE: "Posible nodo existente (revisar)",
  INDEPENDIENTE: "Podría ser una tecnología independiente",
  FUNCIONALIDAD: "Funcionalidad nueva posible",
  DESCONOCIDO: "No hay información suficiente para clasificarla",
};
// Carpetas genéricas que no sirven para relacionar con el catálogo.
const GENERIC = new Set(["lib", "src", "core", "common", "shared", "utils", "util", "app", "test", "assets", "data", "models", "widgets", "pages", "screens", "services", "android", "windows", "compartido", "raíz"]);

const sinAcentos = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const tokens = (s) => sinAcentos(s).split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !GENERIC.has(t));
const slug = (s) => sinAcentos(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Clave de agrupación: lib/gis/engine/... -> "lib/gis/engine"; android/x/... -> "android/x"; resto -> módulo.
export function groupKey(rel) {
  const p = rel.split("/");
  if (p[0] === "lib" && p.length > 3) return p.slice(0, 3).join("/");
  if (p[0] === "lib" && p.length > 2) return p.slice(0, 2).join("/");
  if ((p[0] === "android" || p[0] === "windows") && p.length > 2) return p.slice(0, 2).join("/");
  return p.length > 1 ? p[0] : "raíz";
}

// Cambios desde el último análisis (comparando firmas de los archivos de texto analizados)
// y cambios de Git sin commit (los que informa el lector a partir del índice).
export function cambiosDesdeUltimo(scan, prev) {
  const cur = scan.code?.files || {};
  const old = prev?.code?.files || null;
  if (!old) return { linea_base: true, nuevos: [], modificados: [], eliminados: [] };
  const nuevos = [], modificados = [], eliminados = [];
  for (const [p, r] of Object.entries(cur)) {
    if (!old[p]) nuevos.push(p);
    else if (old[p].sig !== r.sig) modificados.push(p);
  }
  for (const p of Object.keys(old)) if (!cur[p]) eliminados.push(p);
  return { linea_base: false, nuevos: nuevos.sort(), modificados: modificados.sort(), eliminados: eliminados.sort() };
}

// Resumen de Git sin commit: lista tal cual la informa el lector.
export function cambiosGit(scan) {
  const changes = scan.git?.changes || [];
  return {
    nuevos: changes.filter((c) => c.kind === "nuevo").map((c) => c.path),
    modificados: changes.filter((c) => c.kind === "modificado").map((c) => c.path),
    eliminados: changes.filter((c) => c.kind === "eliminado").map((c) => c.path),
  };
}

// Relación con el catálogo: ¿ya existe un nodo que cubra estos archivos o esta carpeta?
export function relacionarConCatalogo(key, archivos, nodos, nuevaClases) {
  // Una carpeta de un solo nivel (assets, test) es demasiado genérica para relacionarla por prefijo.
  const profundo = key.split("/").length >= 2;
  const conRuta = nodos.filter((n) => (n.paths || []).some((p) => archivos.includes(p) || (profundo && (p === key || p.startsWith(key + "/")))));
  if (conRuta.length) return { relacion: "AMPLIACION", clave: RELACIONES.AMPLIACION, nodos: conRuta.map((n) => n.id) };
  const tk = new Set([...tokens(key), ...nuevaClases.flatMap((c) => tokens(c))]);
  const porTitulo = nodos.filter((n) => tokens(n.title || "").some((t) => tk.has(t)));
  if (porTitulo.length) return { relacion: "POSIBLE_EXISTENTE", clave: RELACIONES.POSIBLE_EXISTENTE, nodos: porTitulo.map((n) => n.id) };
  if (nuevaClases.length && archivos.length >= 3) return { relacion: "INDEPENDIENTE", clave: RELACIONES.INDEPENDIENTE, nodos: [] };
  if (archivos.length >= 2) return { relacion: "FUNCIONALIDAD", clave: RELACIONES.FUNCIONALIDAD, nodos: [] };
  return { relacion: "DESCONOCIDO", clave: RELACIONES.DESCONOCIDO, nodos: [] };
}

// Agrupa los archivos nuevos o modificados por carpeta y propone tecnologías candidatas.
export function identificarTecnologias({ scan, cambios, nodos, decisiones = {}, prevExternals = [] }) {
  const files = scan.code?.files || {};
  const todasNuevas = new Set([...cambios.nuevos, ...(scan.git?.changes || []).filter((c) => c.kind === "nuevo").map((c) => c.path)]);
  const edges = scan.code?.summary?.edges || [];
  const candidatos = new Set([...cambios.nuevos, ...cambios.modificados, ...(scan.git?.changes || []).map((c) => c.path)]);
  const grupos = new Map();
  for (const p of candidatos) {
    if (!files[p] && !(scan.git?.changes || []).some((c) => c.path === p)) continue;
    const k = groupKey(p);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(p);
  }
  const nuevosSet = new Set([...cambios.nuevos, ...(scan.git?.changes || []).filter((c) => c.kind === "nuevo").map((c) => c.path)]);
  const salida = [];
  for (const [key, archivos] of grupos) {
    // Una tecnología candidata necesita al menos dos archivos nuevos de código fuera de tests.
    // Tests, documentos y binarios solos se listan aparte; los cambios en módulos existentes también.
    const esCodigo = (p) => { const k = files[p]?.kind; return k === "dart" || k === "nativo"; };
    const nuevos = archivos.filter((p) => nuevosSet.has(p));
    const nuevosCodigo = nuevos.filter((p) => esCodigo(p) && files[p]?.kind !== "test");
    if (nuevosCodigo.length < 2) continue;
    const info = archivos.map((p) => ({ path: p, ...(files[p] || {}) }));
    // Tests y documentos nuevos que pertenecen a este grupo: importan sus archivos o llevan su nombre.
    const nombreGrupo = tokens(key.split("/").at(-1))[0] || "";
    const asociada = (p) => (files[p]?.imports || []).some((i) => archivos.includes(i)) || (!!nombreGrupo && sinAcentos(p).includes(nombreGrupo));
    const pruebasNuevas = [...todasNuevas].filter((p) => files[p]?.kind === "test" && asociada(p));
    const docsNuevos = [...todasNuevas].filter((p) => files[p]?.kind === "documento" && nombreGrupo && sinAcentos(p).includes(nombreGrupo));
    const tests = [...new Set([...info.filter((r) => r.kind === "test").map((r) => r.path), ...pruebasNuevas])].sort();
    const docs = [...new Set([...info.filter((r) => r.kind === "documento").map((r) => r.path), ...docsNuevos])].sort();
    // Nombres de clases y servicios solo de código de producción (los tests traen fakes y helpers).
    const deProduccion = info.filter((r) => r.kind !== "test");
    const clases = [...new Set(deProduccion.flatMap((r) => r.declarations || []))].filter((c) => !c.startsWith("_"));
    const servicios = [...new Set(deProduccion.flatMap((r) => r.services || []))].filter((c) => !c.startsWith("_"));
    const externosNuevos = [...new Set(info.flatMap((r) => r.externals || []))].filter((x) => !prevExternals.includes(x));
    const modulo = [...new Set(info.map((r) => r.module).filter(Boolean))].join(", ") || key;
    const plataformas = [...new Set(info.map((r) => r.platform).filter(Boolean))];
    const plataforma = plataformas.length === 1 ? plataformas[0] : "compartido";
    const rel = relacionarConCatalogo(key, archivos, nodos, [...servicios, ...clases]);
    const id = slug(key) || "raiz";
    const relacionados = edges.filter((e) => key.startsWith(e.from) || e.from === modulo).filter((e) => e.to !== modulo).slice(0, 6);
    const identificado = nuevos.length >= 2 && (servicios.length > 0 || tests.length > 0);
    // Entre varios servicios, el nombre sugerido es el de mayor peso (Engine antes que Cache).
    const PESO = ["Engine", "Service", "Manager", "Controller", "Repository", "Parser", "Resolver", "Client", "Provider", "Handler", "Store", "Cache"];
    const pesoDe = (c) => { const i = PESO.findIndex((s) => c.endsWith(s)); return i < 0 ? PESO.length : i; };
    const nombreClase = [...servicios].sort((a, b) => pesoDe(a) - pesoDe(b))[0] || null;
    const estadoAuto = identificado ? "IDENTIFICADO" : "DETECTADO";
    const estado = decisiones[id]?.estado || estadoAuto;
    salida.push({
      id,
      carpeta: key,
      estado,
      estadoAutomatico: estadoAuto,
      nombreSugerido: nombreClase ? nombreClase.replace(/([a-z])([A-Z])/g, "$1 $2") : `Componente nuevo en ${key} (nombre por confirmar)`,
      nombreConfirmado: !!nombreClase,
      archivos: archivos.sort(),
      archivosNuevos: nuevos.sort(),
      tests: tests.sort(),
      docs: docs.sort(),
      clases: clases.slice(0, 40),
      servicios,
      dependenciasNuevas: externosNuevos.slice(0, 20),
      plataforma,
      modulo,
      relaciones: relacionados.map((e) => ({ con: e.to, imports: e.count })),
      catalogo: rel,
      propuesta: {
        nombre: nombreClase ? nombreClase.replace(/([a-z])([A-Z])/g, "$1 $2") : "Por confirmar",
        descripcion: `Código nuevo detectado en ${key}: ${archivos.length} archivo(s), ${tests.length} test(s). Pendiente de revisión: el código existe, no significa que esté implementado ni que funcione.`,
        ubicacion: rel.nodos.length ? `Junto a: ${rel.nodos.join(", ")}` : "Por confirmar",
        plataforma,
        estadoSugerido: "INVESTIGAR",
        archivosJustificativos: archivos.sort(),
      },
    });
  }
  return salida.sort((a, b) => b.archivos.length - a.archivos.length);
}

// Hallazgos completos para la interfaz. No escribe nada.
export function construirHallazgos({ scan, prev = null, catalogo, decisiones = {}, conocimiento = {} }) {
  const nodos = [];
  const walk = (n) => { if (n) { nodos.push(n); (n.children || []).forEach(walk); } };
  walk(catalogo?.root);
  const cambios = cambiosDesdeUltimo(scan, prev);
  const git = cambiosGit(scan);
  const prevExternals = prev?.code?.summary?.externals || [];
  const tecnologiasDeCarpeta = identificarTecnologias({ scan, cambios, nodos, decisiones, prevExternals });
  const integracionesProvinciales = reconocerProvincias({ scan, nodos, decisiones });
  const nuevos = new Set([...cambios.nuevos, ...git.nuevos]);
  const desarrollos = analizarDesarrollos({ scan, cambiados: [...new Set([...nuevos, ...cambios.modificados, ...git.modificados])], nuevos, conocimiento, nodos, decisiones });
  // Una carpeta no es una tecnología: si el análisis por desarrollos ya explica alguno de sus archivos, no se propone por carpeta.
  // «En análisis» no cuenta como explicado.
  const explicados = new Set(desarrollos.filter((d) => d.tipo !== "en_analisis").flatMap((d) => d.archivos));
  const tecnologias = tecnologiasDeCarpeta.filter((t) => !t.archivos.some((p) => explicados.has(p)));
  const todosNuevos = [...new Set([...cambios.nuevos, ...git.nuevos])];
  const pruebas = todosNuevos.filter((p) => (scan.code?.files?.[p]?.kind === "test"));
  const docs = todosNuevos.filter((p) => (scan.code?.files?.[p]?.kind === "documento"));
  const dependencias = [...new Set(Object.values(scan.code?.files || {}).flatMap((r) => r.externals || []))].filter((x) => !prevExternals.includes(x));
  const modulosModificados = {};
  for (const p of [...cambios.modificados, ...git.modificados, ...git.nuevos]) {
    const k = groupKey(p);
    modulosModificados[k] = (modulosModificados[k] || 0) + 1;
  }
  return recalcularDecisiones({
    escaneadoEn: scan.scannedAt,
    repo: { rama: scan.repo?.branch || null, detached: !!scan.repo?.detached, head: scan.repo?.headSha ? scan.repo.headSha.slice(0, 7) : null, version: scan.repo?.version || null },
    lineaBase: cambios.linea_base,
    cambios: { desdeUltimoAnalisis: cambios, gitSinCommit: git, total: todosNuevos.length + cambios.modificados.length + cambios.eliminados.length },
    modulosModificados,
    pruebasNuevas: pruebas,
    docsNuevos: docs,
    dependenciasNuevas: dependencias.slice(0, 40),
    tecnologias,
    propuestas: [],
    integracionesProvinciales,
    desarrollos,
    limites: scan.limits || [],
  }, decisiones);
}

// Aplica las decisiones guardadas a los hallazgos ya calculados (sin releer el repositorio).
export function recalcularDecisiones(hallazgos, decisiones = {}) {
  const tecnologias = (hallazgos.tecnologias || []).map((t) => ({ ...t, estado: decisiones[t.id]?.estado || t.estadoAutomatico }));
  const integracionesProvinciales = (hallazgos.integracionesProvinciales || []).map((p) => ({ ...p, decision: decisiones[p.id]?.estado || null }));
  const desarrollosActuales = (hallazgos.desarrollos || []).map((d) => ({ ...d, decision: decisiones[d.id]?.estado || null }));
  const propuestas = [
    ...tecnologias.filter((t) => t.estado === "PROPUESTA" || t.estado === "INCORPORADO").map((t) => ({ id: t.id, estado: t.estado, ...t.propuesta })),
    ...integracionesProvinciales.filter((p) => p.propuesta && p.decision !== "DESCARTADO").map((p) => ({ ...p.propuesta, id: p.id, tipo: "provincia", estado: p.decision || "DETECTADO" })),
    ...desarrollosActuales.filter((d) => d.propuesta && d.decision !== "DESCARTADO").map((d) => ({ ...d.propuesta, id: d.id, tipo: "desarrollo", estado: d.decision || "DETECTADO" })),
  ];
  return { ...hallazgos, tecnologias, integracionesProvinciales, desarrollos: desarrollosActuales, propuestas };
}

// Decisiones del usuario. Solo cambian el estado del hallazgo; nunca tocan el catálogo.
// aceptar: pasa a PROPUESTA (lista para que el usuario la agregue al catálogo a mano).
// descartar: se oculta. incorporado: solo si ya era PROPUESTA (lo marca el usuario tras editar el catálogo).
// VALIDADO no se asigna desde el monitor: exige evidencia de funcionamiento fuera de él.
// Busca la propuesta actual de un hallazgo, para guardar su justificación y evidencia con la decisión.
export function propuestaDe(hallazgos, id) {
  const todas = [...(hallazgos?.integracionesProvinciales || []), ...(hallazgos?.desarrollos || []), ...(hallazgos?.tecnologias || [])];
  const h = todas.find((x) => x.id === id);
  if (!h) return null;
  return { motivo: h.propuesta?.motivo || h.motivo || null, evidencia: h.propuesta?.evidencia || h.evidencia || [], nombre: h.propuesta?.nombre || h.nombreSugerido || h.nombre || null };
}

export function aplicarDecision(decisiones, id, accion, ahora = new Date().toISOString(), snapshot = null) {
  const d = { ...decisiones };
  if (accion === "aceptar") d[id] = { estado: "PROPUESTA", fecha: ahora, justificacion: snapshot?.motivo || null, evidencia: snapshot?.evidencia || [] };
  else if (accion === "descartar") d[id] = { estado: "DESCARTADO", fecha: ahora };
  else if (accion === "incorporado") {
    if (d[id]?.estado !== "PROPUESTA") throw new Error("Solo se puede marcar como incorporada una propuesta aceptada.");
    d[id] = { estado: "INCORPORADO", fecha: ahora };
  } else throw new Error(`Acción desconocida: ${accion}`);
  return d;
}

// ---------- Lo que está en el equipo y todavía no en GitHub ----------

// Salida de `git log --name-status --format=%x01%h%x09%cI%x09%s`.
export function parsearLog(salida) {
  return String(salida || "").split("\x01").filter((b) => b.trim()).map((bloque) => {
    const [cabecera, ...lineas] = bloque.split("\n");
    const [hash, fecha, ...asunto] = cabecera.split("\t");
    const archivos = lineas.map((l) => l.trim().split("\t")).filter((p) => p.length > 1).map((p) => p.at(-1));
    return { hash, fecha, asunto: asunto.join("\t").trim(), archivos };
  });
}

// Archivos que cambian por cualquier motivo: no dicen nada de una tarjeta en particular.
const RUTAS_GENERICAS = new Set(["pubspec.yaml", "pubspec.lock"]);
const MAX_ARCHIVOS = 12;

function rutasDeNodo(n) {
  const p = n.platforms || {};
  return [...(n.paths || []), ...(n.localOnlyPaths || []), ...(p.android?.paths || []), ...(p.windows?.paths || [])]
    .filter((r) => !RUTAS_GENERICAS.has(r));
}

// Una carpeta de un solo nivel (lib, android, docs) es demasiado amplia para atribuirle cambios.
const coincide = (archivo, ruta) => archivo === ruta || (ruta.includes("/") && archivo.startsWith(`${ruta}/`));

// Archivos de una provincia: su evidencia exclusiva y los que llevan su nombre.
function archivosDeProvincia(p, provincias, archivos) {
  const usos = new Map();
  for (const q of provincias) for (const f of new Set((q.componentes || []).flatMap((c) => c.evidencia))) usos.set(f, (usos.get(f) || 0) + 1);
  const propias = new Set((p.componentes || []).flatMap((c) => c.evidencia).filter((f) => usos.get(f) === 1));
  const nombres = [p.slug, camelDe(p.slug)].map((x) => x.toLowerCase());
  return archivos.filter((f) => propias.has(f) || nombres.some((n) => f.toLowerCase().includes(n)));
}

// Qué hay en la copia local que GitHub no tiene, y a qué tarjetas toca. No dice que funcione.
// `commits` es null cuando no se pudo consultar Git.
export function resumenLocal({ scan, commits, catalogo, provincias = [] }) {
  const visible = (p) => !isSensitive(p) && !isExcludedDir(p);
  const sinPublicar = new Set((commits || []).flatMap((c) => c.archivos).filter(visible));
  const sinCommit = new Set((scan.git?.changes || []).map((c) => c.path).filter(visible));
  const todos = [...new Set([...sinPublicar, ...sinCommit])].sort();

  const porArchivo = new Map(); // nodo -> archivos cambiados que le corresponden
  const nodos = [];
  const walk = (n, depth) => { if (!n) return; if (depth > 0) nodos.push(n); (n.children || []).forEach((h) => walk(h, depth + 1)); };
  walk(catalogo?.root, 0);
  for (const n of nodos) {
    const rutas = rutasDeNodo(n);
    const hits = todos.filter((f) => rutas.some((r) => coincide(f, r)));
    if (hits.length) porArchivo.set(n.id, new Set(hits));
  }
  for (const p of provincias) {
    if (!p.nodo) continue;
    const hits = archivosDeProvincia(p, provincias, todos);
    if (hits.length) porArchivo.set(p.nodo, new Set([...(porArchivo.get(p.nodo) || []), ...hits]));
  }

  const grupo = (lista) => ({ total: lista.length, archivos: lista.slice(0, MAX_ARCHIVOS) });
  const porNodo = {};
  const conTarjeta = new Set();
  for (const n of nodos) {
    const hits = [...(porArchivo.get(n.id) || [])].sort();
    if (!hits.length) continue;
    hits.forEach((f) => conTarjeta.add(f));
    porNodo[n.id] = {
      titulo: n.title,
      sinPublicar: grupo(hits.filter((f) => sinPublicar.has(f))),
      sinCommit: grupo(hits.filter((f) => sinCommit.has(f))),
    };
  }
  const carpetas = {};
  for (const f of todos.filter((x) => !conTarjeta.has(x))) carpetas[groupKey(f)] = (carpetas[groupKey(f)] || 0) + 1;

  return {
    analizado: scan.scannedAt,
    rama: scan.repo?.branch || null,
    commits: commits ? commits.map((c) => ({ hash: c.hash, fecha: c.fecha, asunto: c.asunto, archivos: c.archivos.length })) : null,
    archivosSinPublicar: sinPublicar.size,
    archivosSinCommit: sinCommit.size,
    porNodo,
    sinTarjeta: { total: todos.length - conTarjeta.size, carpetas },
  };
}
