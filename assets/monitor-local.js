// Sección «Monitor local» de Atlas: habla con el servicio de scripts/monitor-local.mjs (solo localhost).
// Solo escribe con textContent (sin innerHTML). Nunca agrega nodos ni cambia el catálogo: las propuestas
// se muestran para que el usuario decida y las agregue a mano si corresponde.
const BASE = "http://127.0.0.1:4180";
const ETIQUETA = {
  IDENTIFICADO: "Identificado", DETECTADO: "Detectado", PROPUESTA: "Propuesta",
  INCORPORADO: "Incorporado", VALIDADO: "Validado",
};
const RELACION_TEXTO = {
  AMPLIACION: "Ampliación de un módulo existente",
  POSIBLE_EXISTENTE: "Posible nodo existente (revisar)",
  INDEPENDIENTE: "Podría ser una tecnología independiente",
  FUNCIONALIDAD: "Funcionalidad nueva posible",
  DESCONOCIDO: "No hay información suficiente para clasificarla",
};

function el(tag, props = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "text") n.textContent = v;
    else if (k === "onclick") n.addEventListener("click", v);
    else if (k === "class") n.className = v;
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const h of hijos.flat()) if (h !== null && h !== undefined && h !== false) n.append(h);
  return n;
}

async function api(ruta, { metodo = "GET", cuerpo } = {}) {
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), 4000);
  try {
    const r = await fetch(BASE + ruta, {
      method: metodo,
      headers: cuerpo ? { "Content-Type": "application/json" } : {},
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      signal: control.signal,
    });
    const datos = await r.json();
    if (!r.ok) throw new Error(datos.error || `Error ${r.status}`);
    return datos;
  } finally {
    clearTimeout(corte);
  }
}

const estado = { conectado: false, info: null, hallazgos: null, local: null, visto: null, error: "", analizando: false, abiertas: new Set(), evidencia: new Map() };
let raiz = null;
let timerSondeo = null;

function fecha(iso) {
  if (!iso) return "nunca";
  return new Date(iso).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
}

function pastilla(estadoTexto) {
  return el("span", { class: "monitor-pill", "data-estado": estadoTexto, text: ETIQUETA[estadoTexto] || estadoTexto });
}

async function refrescar() {
  try {
    estado.info = await api("/api/estado");
    estado.conectado = true;
    estado.error = "";
    // El monitor puede haber analizado solo: si hay un análisis nuevo se vuelve a pedir todo.
    if (!estado.hallazgos || estado.visto !== estado.info.ultimoAnalisis) {
      estado.hallazgos = await api("/api/hallazgos");
      // Un monitor anterior a esta función no tiene /api/local: se avisa en lugar de fallar.
      estado.local = await api("/api/local").catch(() => ({ desactualizado: true }));
      estado.visto = estado.info.ultimoAnalisis;
    }
  } catch {
    estado.conectado = false;
    estado.info = null;
    estado.local = null;
    estado.hallazgos = null;
    estado.error = "";
  }
  publicar();
  render();
}

async function analizar(completo = false) {
  estado.analizando = true;
  render();
  try {
    estado.hallazgos = await api(`/api/analizar${completo ? "?completo=1" : ""}`, { metodo: "POST" });
    estado.error = "";
    estado.evidencia.clear();
    await refrescar();
  } catch (e) {
    estado.error = `No se pudo analizar: ${e.message}`;
  } finally {
    estado.analizando = false;
    render();
  }
}

async function cambiarMonitor(activo) {
  try {
    estado.info = await api("/api/monitor", { metodo: "POST", cuerpo: { activo } });
    estado.error = "";
  } catch (e) {
    estado.error = `No se pudo cambiar el monitor: ${e.message}`;
  }
  render();
}

async function detener() {
  if (!window.confirm("¿Detener el monitor local? Atlas dejará de recibir análisis hasta que lo vuelvas a iniciar.")) return;
  try {
    await api("/api/detener", { metodo: "POST", cuerpo: {} });
  } catch { /* el servicio puede cerrar antes de responder */ }
  estado.conectado = false; estado.info = null; estado.hallazgos = null; estado.local = null; estado.error = "";
  publicar();
  setTimeout(refrescar, 600);
  render();
}

async function decidir(id, accion) {
  try {
    estado.hallazgos = await api("/api/decision", { metodo: "POST", cuerpo: { id, accion } });
    estado.error = "";
  } catch (e) {
    estado.error = `No se pudo registrar la decisión: ${e.message}`;
  }
  render();
}

async function verEvidencia(id) {
  if (estado.abiertas.has(id)) { estado.abiertas.delete(id); render(); return; }
  estado.abiertas.add(id);
  if (!estado.evidencia.has(id)) {
    try { estado.evidencia.set(id, await api(`/api/evidencia?id=${encodeURIComponent(id)}`)); }
    catch (e) { estado.error = `No se pudo leer la evidencia: ${e.message}`; }
  }
  render();
}

// Pasa al mapa lo que hay en el equipo y todavía no en GitHub.
let publicado = "";
function publicar() {
  const l = estado.local?.porNodo ? estado.local : null;
  const commits = l?.commits?.length || 0;
  document.documentElement.dataset.localSummary = commits
    ? `${commits} ${commits === 1 ? "commit" : "commits"} sin publicar`
    : l?.archivosSinCommit ? `${l.archivosSinCommit} sin commit` : "";
  const firma = JSON.stringify(l && { ...l, analizado: null });
  if (firma === publicado) return;
  publicado = firma;
  document.dispatchEvent(new CustomEvent("atlas:local", { detail: l }));
}

function seccionLocal() {
  const l = estado.local;
  if (!l || l.sinAnalisis) return [];
  const titulo = el("h4", { class: "monitor-sub", text: "En tu compu, todavía no en GitHub" });
  if (l.desactualizado) return [titulo, el("p", { class: "monitor-help", text: "El monitor que está corriendo es anterior a esta función: detenelo y volvé a iniciarlo para ver lo que está sin publicar." })];
  const partes = [titulo];
  if (l.commits === null) partes.push(el("p", { class: "monitor-help", text: "No se pudo consultar Git: no se sabe qué commits faltan publicar." }));
  else if (l.commits.length) {
    partes.push(el("p", { class: "monitor-help", text: `${l.commits.length} commit(s) de la rama ${l.rama || "actual"} sin publicar, según lo último que Git trajo de GitHub:` }));
    partes.push(el("ul", { class: "monitor-list" }, l.commits.map((c) => el("li", { text: `${c.hash} · ${fecha(c.fecha)} · ${c.asunto} (${c.archivos} archivos)` }))));
  } else partes.push(el("p", { class: "monitor-help", text: "Todos los commits de la rama están publicados." }));
  partes.push(el("p", { class: "monitor-help", text: `Archivos sin commit: ${l.archivosSinCommit}.` }));
  const tarjetas = Object.values(l.porNodo);
  if (tarjetas.length) partes.push(el("p", { class: "monitor-help", text: `Tarjetas con cambios (${tarjetas.length}): ${tarjetas.map((t) => t.titulo).join(", ")}.` }));
  if (l.sinTarjeta.total) {
    partes.push(el("p", { class: "monitor-help", text: `${l.sinTarjeta.total} archivo(s) cambiados no corresponden a ninguna tarjeta:` }));
    partes.push(el("ul", { class: "monitor-list" }, Object.entries(l.sinTarjeta.carpetas).sort((a, b) => b[1] - a[1]).map(([k, n]) => el("li", { text: `${k}: ${n}` }))));
  }
  return partes;
}

function render() {
  // Avisa al indicador «Local» del encabezado.
  document.documentElement.dataset.monitor = estado.conectado ? "on" : "off";
  document.dispatchEvent(new CustomEvent("atlas:monitor"));
  if (!raiz) return;
  raiz.replaceChildren();
  raiz.append(el("h3", { class: "monitor-title", id: "monitor-title", text: "Monitor local" }));

  if (!estado.conectado) {
    raiz.append(
      el("p", { class: "monitor-state", "data-state": "off", text: "No conectado." }),
      el("p", { class: "monitor-help", text: "Para volver a iniciarlo, desde la carpeta de Atlas (solo escucha en este equipo):" }),
      el("pre", { class: "monitor-code", text: "powershell -ExecutionPolicy Bypass -File scripts\\monitor-local-tarea.ps1 -Accion arrancar -Repo <ruta-a-SuelosAR>" }),
      el("p", { class: "monitor-help", text: "Si la tarea automática está instalada, se inicia sola al abrir sesión. Registro de errores: monitor-tarea.log en la carpeta privada del monitor." }),
      el("button", { type: "button", class: "btn btn--ghost", text: "Reintentar conexión", onclick: refrescar })
    );
    return;
  }

  const info = estado.info || {};
  const h = estado.hallazgos || {};
  raiz.append(el("p", { class: "monitor-state", "data-state": "on", text: `Conectado (solo este equipo). Rama: ${info.rama || "sin dato"}${info.head ? `, commit ${info.head}` : ""}.` }));
  raiz.append(el("p", { class: "monitor-help", text: `Último análisis: ${fecha(info.ultimoAnalisis)}.` }));
  if (estado.error) raiz.append(el("p", { class: "monitor-error", role: "alert", text: estado.error }));

  const controles = el("div", { class: "monitor-row" },
    el("button", {
      type: "button", class: "btn", text: estado.analizando ? "Analizando…" : "Analizar ahora",
      disabled: estado.analizando || undefined, onclick: () => analizar(false),
    }),
    el("button", { type: "button", class: "btn btn--ghost", text: "Detener monitor", onclick: detener }),
    el("button", {
      type: "button", class: "btn btn--ghost", role: "switch", "aria-checked": String(!!info.monitorActivo),
      text: `Monitor automático: ${info.monitorActivo ? "activado" : "desactivado"}`,
      onclick: () => cambiarMonitor(!info.monitorActivo),
    })
  );
  raiz.append(controles);
  raiz.append(el("p", { class: "monitor-help", text: info.monitorActivo
    ? "Observa el proyecto y analiza tras una pausa de 5 s, como mucho una vez por minuto."
    : "Cuando está desactivado, solo analiza al pulsar «Analizar ahora»." }));

  if (!h || h.sinAnalisis) {
    raiz.append(el("p", { class: "monitor-help", text: "Todavía no hay análisis. Pulsá «Analizar ahora» para tomar la primera referencia." }));
    return;
  }

  raiz.append(...seccionLocal());
  const c = h.cambios || { gitSinCommit: {}, desdeUltimoAnalisis: {} };
  const g = c.gitSinCommit || {};
  raiz.append(el("h4", { class: "monitor-sub", text: "Cambios detectados" }));
  raiz.append(el("p", { class: "monitor-help", text: `Sin commit: ${g.nuevos?.length || 0} nuevo(s), ${g.modificados?.length || 0} modificado(s), ${g.eliminados?.length || 0} eliminado(s).` }));
  if (h.lineaBase) raiz.append(el("p", { class: "monitor-help", text: "Primer análisis: esta es la referencia para comparar los próximos." }));
  else {
    const d = c.desdeUltimoAnalisis || {};
    raiz.append(el("p", { class: "monitor-help", text: `Desde el análisis anterior: ${d.nuevos?.length || 0} nuevo(s), ${d.modificados?.length || 0} modificado(s), ${d.eliminados?.length || 0} eliminado(s) (archivos de texto).` }));
  }
  const mods = Object.entries(h.modulosModificados || {}).sort((a, b) => b[1] - a[1]);
  if (mods.length) {
    raiz.append(el("p", { class: "monitor-help", text: "Módulos modificados:" }));
    raiz.append(el("ul", { class: "monitor-list" }, mods.map(([m, n]) => el("li", { text: `${m}: ${n} archivo(s)` }))));
  }
  if (h.pruebasNuevas?.length) raiz.append(el("p", { class: "monitor-help", text: `Tests nuevos (${h.pruebasNuevas.length}): ${h.pruebasNuevas.join(", ")}` }));
  if (h.docsNuevos?.length) raiz.append(el("p", { class: "monitor-help", text: `Documentación nueva: ${h.docsNuevos.join(", ")}` }));
  if (h.dependenciasNuevas?.length) raiz.append(el("p", { class: "monitor-help", text: `Dependencias nuevas: ${h.dependenciasNuevas.join(", ")}` }));

  raiz.append(el("h4", { class: "monitor-sub", text: "Tecnologías y funcionalidades nuevas" }));
  const techs = (h.tecnologias || []).filter((t) => t.estado !== "DESCARTADO");
  if (!techs.length) {
    raiz.append(el("p", { class: "monitor-help", text: "No se identificaron tecnologías nuevas. Un grupo necesita al menos dos archivos nuevos de código fuera de tests." }));
  }
  for (const t of techs) raiz.append(tarjeta(t));

  raiz.append(el("h4", { class: "monitor-sub", text: "Desarrollos detectados" }));
  const devs = (h.desarrollos || []).filter((d) => d.decision !== "DESCARTADO");
  if (!devs.length) raiz.append(el("p", { class: "monitor-help", text: "No hay desarrollos nuevos sin commit que analizar." }));
  for (const d of devs) raiz.append(desarrollo(d));

  raiz.append(el("h4", { class: "monitor-sub", text: "Integraciones provinciales" }));
  const provs = (h.integracionesProvinciales || []).filter((p) => p.decision !== "DESCARTADO");
  if (!provs.length) raiz.append(el("p", { class: "monitor-help", text: "No se reconoce ninguna integración provincial en el repositorio." }));
  for (const p of provs) raiz.append(provincia(p));

  raiz.append(el("p", { class: "monitor-help", text: "Detectar código no significa que esté implementado ni que funcione. Atlas no agrega nodos ni cambia estados: las propuestas son sugerencias para revisar." }));
}

function tarjeta(t) {
  const ev = estado.evidencia.get(t.id);
  const acciones = [];
  if (t.estado === "PROPUESTA") {
    acciones.push(el("button", { type: "button", class: "btn", text: "Marcar como incorporada", onclick: () => decidir(t.id, "incorporado") }));
  } else if (t.estado === "IDENTIFICADO" || t.estado === "DETECTADO") {
    acciones.push(el("button", { type: "button", class: "btn", text: "Aceptar propuesta", onclick: () => decidir(t.id, "aceptar") }));
    acciones.push(el("button", { type: "button", class: "btn btn--ghost", text: "Descartar", onclick: () => decidir(t.id, "descartar") }));
  }
  if (t.estado === "INCORPORADO") acciones.push(el("p", { class: "monitor-help", text: "Ya fue incorporada a mano. VALIDADO requiere evidencia de funcionamiento: el monitor no lo asigna." }));

  const prop = t.propuesta || {};
  return el("article", { class: "monitor-card" },
    el("div", { class: "monitor-row" }, pastilla(t.estado), el("strong", { text: t.nombreSugerido })),
    el("p", { class: "monitor-help", text: `${t.archivos.length} archivo(s) relacionados · ${t.tests.length} test(s) · ${t.plataforma} · módulo ${t.modulo}` }),
    el("p", { class: "monitor-help", text: `Relación con el catálogo: ${RELACION_TEXTO[t.catalogo?.relacion] || "Sin dato"}${t.catalogo?.nodos?.length ? ` (${t.catalogo.nodos.join(", ")})` : ""}` }),
    t.relaciones?.length ? el("p", { class: "monitor-help", text: `Se conecta con: ${t.relaciones.map((r) => `${r.con} (${r.imports})`).join(", ")}` }) : null,
    el("div", { class: "monitor-row" },
      el("button", { type: "button", class: "btn btn--ghost", text: estado.abiertas.has(t.id) ? "Ocultar evidencia" : "Ver evidencia", "aria-expanded": String(estado.abiertas.has(t.id)), onclick: () => verEvidencia(t.id) }),
      acciones
    ),
    estado.abiertas.has(t.id) && ev ? evidencia(ev) : null,
    prop && t.estado === "PROPUESTA" ? propuesta(prop, t) : null
  );
}

const TEXTO_CONFIANZA = { alta: "alta", media: "media", baja: "baja (identidad débil; revisar a mano)" };

// Integración provincial: lo encontrado, lo que falta, lo desconocido y la propuesta. Solo lectura.
function provincia(p) {
  const encontrados = (p.componentes || []).filter((c) => c.encontrado);
  const acciones = [];
  if (p.decision === "PROPUESTA") acciones.push(el("button", { type: "button", class: "btn", text: "Marcar como incorporada", onclick: () => decidir(p.id, "incorporado") }));
  else if (p.propuesta && !p.decision) {
    acciones.push(el("button", { type: "button", class: "btn", text: "Aceptar propuesta", onclick: () => decidir(p.id, "aceptar") }));
    acciones.push(el("button", { type: "button", class: "btn btn--ghost", text: "Descartar", onclick: () => decidir(p.id, "descartar") }));
  }
  let textoPropuesta;
  if (p.estadoSugerido === null) textoPropuesta = "No se sugiere estado: revisar la cartografía a mano.";
  else if (!p.propuesta) textoPropuesta = "Sin propuesta: el catálogo ya está igual o más avanzado que lo detectado.";
  else if (p.propuesta.accion === "nuevo nodo") textoPropuesta = `Propuesta: crear un nodo en Provincias y cobertura con estado ${p.propuesta.estado}. Atlas no lo agrega: se copia a mano en data/atlas_catalog.json.`;
  else textoPropuesta = `Propuesta: pasar ${p.propuesta.nodo} de ${p.propuesta.de} a ${p.propuesta.a}. Atlas no cambia el estado: se edita a mano.`;
  return el("article", { class: "monitor-card" },
    el("div", { class: "monitor-row" }, pastilla(p.estadoSugerido || "Sin estado sugerido"), el("strong", { text: p.nombre })),
    el("p", { class: "monitor-help", text: `Confianza de la identificación: ${TEXTO_CONFIANZA[p.confianza] || p.confianza}. En el catálogo: ${p.estadoCatalogo || "sin nodo"}.` }),
    el("p", { class: "monitor-help", text: `Encontrado (${encontrados.length} de ${p.componentes.length}): ${encontrados.map((c) => c.rol).join(", ") || "nada"}.` }),
    el("p", { class: "monitor-help", text: `Falta en el núcleo: ${p.faltantes.join(", ") || "nada"}.` }),
    el("ul", { class: "monitor-list" }, encontrados.map((c) => el("li", { text: `${c.rol}: ${c.evidencia.join(", ")}` }))),
    el("p", { class: "monitor-help", text: "Aspectos desconocidos:" }),
    el("ul", { class: "monitor-list" }, (p.desconocido || []).map((t) => el("li", { text: t }))),
    el("p", { class: "monitor-help", text: textoPropuesta }),
    acciones.length ? el("div", { class: "monitor-row" }, acciones) : null
  );
}

const TEXTO_TIPO = { ampliacion: "Ampliación de un módulo conocido", tecnologia_nueva: "Tecnología nueva", herramienta: "Herramienta", funcionalidad: "Funcionalidad nueva", modulo_nuevo: "Módulo nuevo", en_analisis: "Código en análisis" };
const TEXTO_ANALISIS = { DETECTADO: "Detectado", IDENTIFICADO: "Identificado", EN_ANALISIS: "En análisis", PROPUESTA: "Propuesta", INCORPORADO: "Incorporado", VALIDADO: "Validado" };

// Desarrollo detectado por el analizador de arquitectura: qué es, qué falta y qué propone. Solo lectura.
function desarrollo(d) {
  const acciones = [];
  if (d.propuesta && !d.decision) {
    acciones.push(el("button", { type: "button", class: "btn", text: "Aceptar propuesta", onclick: () => decidir(d.id, "aceptar") }));
    acciones.push(el("button", { type: "button", class: "btn btn--ghost", text: "Descartar", onclick: () => decidir(d.id, "descartar") }));
  } else if (d.decision === "PROPUESTA") {
    acciones.push(el("button", { type: "button", class: "btn", text: "Marcar como incorporada", onclick: () => decidir(d.id, "incorporado") }));
  }
  const propuestaTexto = !d.propuesta ? "Sin propuesta: revisar a mano." :
    d.propuesta.tipo === "ampliacion" ? `Propuesta: ampliar el nodo «${d.propuesta.nodoExistente}». Atlas no lo edita.` :
    d.propuesta.tipo === "nodo_nuevo" ? `Propuesta: nodo nuevo en la rama «${d.propuesta.rama}»${d.propuesta.idSugerido ? ` con id sugerido «${d.propuesta.idSugerido}»` : ""}. Atlas no lo agrega.` :
    "Propuesta: nueva rama (requiere tu aprobación). Alternativas: " + (d.propuesta.alternativas || []).join(" ");
  return el("article", { class: "monitor-card" },
    el("div", { class: "monitor-row" }, el("span", { class: "monitor-pill", "data-estado": d.estado.analisis, text: TEXTO_ANALISIS[d.estado.analisis] || d.estado.analisis }), el("strong", { text: d.nombre })),
    el("p", { class: "monitor-help", text: `${TEXTO_TIPO[d.tipo] || d.tipo} · ${d.archivos.length} archivo(s) · ${d.pruebas.length} test(s) · rama ${d.rama || "sin rama"}` }),
    el("p", { class: "monitor-help", text: `Implementación: ${d.estado.implementacion.replace("_", " ")}. Validación: ${d.estado.validacion}. No se marca completa ni validada por encontrar archivos.` }),
    d.faltantes.length ? el("p", { class: "monitor-help", text: `Falta: ${d.faltantes.join(", ")}.` }) : null,
    d.relaciones.length ? el("p", { class: "monitor-help", text: `Se conecta con: ${[...new Set(d.relaciones.map((r) => r.con))].join(", ")}` }) : null,
    el("p", { class: "monitor-help", text: propuestaTexto }),
    el("details", { class: "monitor-details" },
      el("summary", { text: "Ver archivos y evidencia" }),
      el("ul", { class: "monitor-list" }, d.archivos.map((a) => el("li", { text: a }))),
      d.pruebas.length ? el("p", { class: "monitor-help", text: `Tests: ${d.pruebas.join(", ")}` }) : null,
      d.evidencia.length ? el("ul", { class: "monitor-list" }, d.evidencia.slice(0, 8).map((e) => el("li", { text: e }))) : null
    ),
    acciones.length ? el("div", { class: "monitor-row" }, acciones) : null
  );
}

function evidencia(ev) {
  return el("div", { class: "monitor-evidence" },
    el("p", { class: "monitor-help", text: `Carpeta: ${ev.carpeta}` }),
    el("ul", { class: "monitor-list" }, ev.archivos.map((a) =>
      el("li", { text: `${a.path} · ${a.tipo}${a.lineas ? ` · ${a.lineas} líneas` : ""}${a.clases?.length ? ` · clases: ${a.clases.join(", ")}` : ""}` })
    )),
    ev.tests?.length ? el("p", { class: "monitor-help", text: `Tests: ${ev.tests.join(", ")}` }) : null,
    ev.dependenciasNuevas?.length ? el("p", { class: "monitor-help", text: `Dependencias nuevas: ${ev.dependenciasNuevas.join(", ")}` }) : null
  );
}

function propuesta(p, t) {
  const borrador = {
    id: `<id-del-nodo>`,
    title: p.nombre,
    description: p.descripcion,
    status: p.estadoSugerido,
    category: "por-confirmar",
    paths: p.archivosJustificativos,
    dependencies: [],
    pending: ["Revisar la implementación real antes de marcar un estado."],
    notes: `Detectado por el monitor local. Ubicación sugerida: ${p.ubicacion}.`,
  };
  return el("div", { class: "monitor-evidence" },
    el("p", { class: "monitor-help", text: "Borrador para data/atlas_catalog.json (copialo y editalo a mano; Atlas no lo escribe):" }),
    el("pre", { class: "monitor-code", text: JSON.stringify(borrador, null, 2) })
  );
}

// Arranque: se engancha al diálogo de Proyecto local cuando se abre.
export function initMonitorLocal() {
  raiz = document.getElementById("monitor-local");
  if (!raiz) return;
  const dialogo = document.getElementById("local-dialog");
  dialogo?.addEventListener("close", () => clearInterval(timerSondeo));
  dialogo?.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });
  document.getElementById("local-project")?.addEventListener("click", () => {
    refrescar();
    clearInterval(timerSondeo);
    timerSondeo = setInterval(refrescar, 30000);
  });
  render();
  // Solo con Atlas servido en este equipo: desde una página publicada no se consulta la red local al cargar.
  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    refrescar();
    setInterval(() => { if (!document.hidden) refrescar(); }, 60000);
  }
}

initMonitorLocal();
