// Analizador general de arquitectura de SuelosAR.
// Puro: recibe el escaneo (solo metadatos y señales, nunca contenido), el conocimiento versionado
// (data/atlas_arquitectura.json) y el catálogo. No lee disco ni escribe nada.
//
// Un archivo pertenece a un módulo conocido por:
//  - ser uno de los archivos de evidencia del módulo (+3);
//  - importar un paquete de su firma (+2) o declarar una clase que coincide con su firma (+1).
//  Umbral 2. Si dos módulos empatan, el archivo queda sin módulo y se muestra como «En análisis».
// Un desarrollo por módulo reúne sus archivos aunque no se importen entre sí. Un archivo sin módulo
// se adjunta solo si está conectado por imports con exactamente un desarrollo.
// Paquetes nuevos dentro de un módulo conocido son dependencias nuevas (ampliación), no tecnologías.
// Un nombre de archivo o una clase suelta nunca crea un desarrollo.
//
// Estados separados: detección, identificación, análisis, implementación y validación.
// La implementación nunca pasa a «completa» por encontrar archivos; la validación nunca pasa a
// «funcional» por encontrar tests (solo «automatizada», como en el catálogo).

import { slugDeRuta } from "./provincias-model.mjs";

export const ESTADOS_ANALISIS = ["DETECTADO", "IDENTIFICADO", "EN_ANALISIS", "PROPUESTA", "INCORPORADO", "VALIDADO"];
const UMBRAL = 2;
const PESO_EVIDENCIA = 3;
const CODIGO = new Set(["dart", "test", "nativo", "pubspec"]);

function normalizar(texto) {
  return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function humano(paquete) {
  const s = paquete.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function puntuarModulo(rec, modulo, ruta = null) {
  let score = 0;
  const motivo = [];
  if (ruta && (modulo.evidencia || []).includes(ruta)) { score += PESO_EVIDENCIA; motivo.push("es archivo de evidencia del módulo"); }
  for (const p of modulo.firmas?.paquetes || []) {
    if ((rec.externals || []).includes(p)) { score += 2; motivo.push(`usa el paquete ${p}`); }
  }
  for (const pat of modulo.firmas?.declaraciones || []) {
    const re = new RegExp(pat);
    const hit = (rec.declarations || []).filter((d) => re.test(d));
    if (hit.length) { score += 1; motivo.push(`declara ${hit.slice(0, 3).join(", ")}`); }
  }
  return { score, motivo };
}

// Módulo de un archivo. Si dos módulos empatan con la mejor puntuación, no se elige ninguno.
function clasificar(ruta, rec, conocimiento) {
  const cand = [];
  for (const m of conocimiento.modulos || []) {
    const r = puntuarModulo(rec, m, ruta);
    if (r.score >= UMBRAL) cand.push({ modulo: m, ...r });
  }
  if (!cand.length) return null;
  cand.sort((a, b) => b.score - a.score);
  if (cand.length > 1 && cand[0].score === cand[1].score) {
    return { modulo: null, score: cand[0].score, motivo: [], empate: cand.filter((c) => c.score === cand[0].score).map((c) => c.modulo.id) };
  }
  return cand[0];
}

// Componentes conexos por imports entre archivos de código. Dos archivos se unen si uno importa al otro
// y ninguno de los dos tiene un módulo conocido distinto del otro.
// Tests y documentos cambiados se adjuntan al grupo que importan o que mencionan.
export function agruparCambios(files, cambiados, moduloDe = () => null) {
  const set = new Set(cambiados.filter((p) => files[p] && CODIGO.has(files[p].kind)));
  const padre = new Map([...set].map((p) => [p, p]));
  const raiz = (p) => { while (padre.get(p) !== p) p = padre.get(p); return p; };
  for (const p of set) {
    for (const t of files[p].imports || []) {
      if (!set.has(t)) continue;
      const mp = moduloDe(p), mt = moduloDe(t);
      if (mp && mt && mp !== mt) continue;
      padre.set(raiz(p), raiz(t));
    }
  }
  const grupos = new Map();
  for (const p of set) {
    const r = raiz(p);
    if (!grupos.has(r)) grupos.set(r, []);
    grupos.get(r).push(p);
  }
  const salida = [...grupos.values()].map((g) => g.sort());
  for (const p of cambiados) {
    const rec = files[p];
    if (!rec || set.has(p)) continue;
    if (rec.kind !== "test" && rec.kind !== "documento") continue;
    const g = salida.find((grp) => grp.some((f) => (rec.imports || []).includes(f)) ||
      (rec.kind === "documento" && grp.some((f) => (files[f].declarations || []).some((d) => (rec.menciones?.identificadores || []).includes(d)))));
    if (g) g.push(p);
  }
  return salida;
}

function satisfaceEsperado(esp, archivosScan, modulo, gruposArchivos) {
  if (esp.tipo === "prueba") {
    return Object.entries(archivosScan).some(([p, r]) => r.kind === "test" && (r.imports || []).some((t) => gruposArchivos.has(t)));
  }
  const patron = esp.patron || "";
  if (patron.startsWith("class ")) {
    const re = new RegExp("^" + patron.slice(6).trim() + "$");
    return Object.values(archivosScan).some((r) => (r.declarations || []).some((d) => re.test(d)));
  }
  const nombres = patron.match(/package:(\w+)\//g)?.map((x) => x.slice(8, -1)) || patron.split("|").map((x) => x.trim()).filter((x) => /^\w+$/.test(x));
  return Object.values(archivosScan).some((r) => (r.externals || []).some((p) => nombres.includes(p)));
}

function estadoDe(d) {
  return {
    detectado: true,
    identificado: d.categoria !== "modulo_nuevo",
    analisis: d.faltantes.length ? "EN_ANALISIS" : "PROPUESTA",
    implementacion: d.faltantes.length ? "en_desarrollo" : "parcial",
    validacion: d.pruebas.length ? "automatizada" : "pendiente",
  };
}

export function analizarDesarrollos({ scan, cambiados, nuevos = null, conocimiento, nodos = [], decisiones = {} }) {
  const files = scan?.code?.files || {};
  const todos = Object.keys(files);
  const archivosCambiados = (cambiados || []).filter((p) => files[p]);
  // Solo la configuración provincial (slugsConfig) la explica el reconocedor provincial. Una ruta de asset
  // que menciona una provincia no basta: un repositorio compartido sigue siendo código compartido.
  const sinProvincia = archivosCambiados.filter((p) => files[p].kind === "documento" || !(files[p].menciones?.slugsConfig?.length));
  const esNuevo = (p) => !nuevos || nuevos.has(p);

  const clasCache = new Map();
  const clasif = (p) => {
    if (!clasCache.has(p)) clasCache.set(p, files[p] ? clasificar(p, files[p], conocimiento) : null);
    return clasCache.get(p);
  };
  const moduloDe = (p) => clasif(p)?.modulo?.id || null;
  const esCodigo = (p) => files[p].kind === "dart" || files[p].kind === "nativo";
  const codigo = sinProvincia.filter(esCodigo);

  // 1. Un desarrollo por módulo: todos los archivos clasificados con ese módulo.
  const porModulo = new Map();
  for (const p of codigo) {
    const m = moduloDe(p);
    if (m) porModulo.set(m, [...(porModulo.get(m) || []), p]);
  }
  // 2. Archivos sin módulo: se adjuntan a un desarrollo si sus imports lo conectan con exactamente uno.
  //    Un import saliente (depende de ese módulo) pesa más que uno entrante (lo usa otro módulo).
  //    Se usan solo los archivos ya clasificados, para que el resultado no dependa del orden.
  const base = new Map([...porModulo].map(([m, a]) => [m, [...a]]));
  const pendientes = [];
  for (const u of codigo.filter((p) => !moduloDe(p))) {
    const salientes = new Set(), entrantes = new Set();
    for (const [m, archivos] of base) {
      if (archivos.some((f) => (files[u].imports || []).includes(f))) salientes.add(m);
      if (archivos.some((f) => (files[f].imports || []).includes(u))) entrantes.add(m);
    }
    const todosEnlaces = new Set([...salientes, ...entrantes]);
    const elegido = salientes.size === 1 ? [...salientes][0] : todosEnlaces.size === 1 ? [...todosEnlaces][0] : null;
    if (elegido) porModulo.get(elegido).push(u);
    else pendientes.push(u);
  }
  // 3. Pendientes nuevos sin módulo: grupos de código nuevo que se explican por tecnología, herramienta, pantalla o módulo.
  //    Los modificados sin firma no forman desarrollo: quedan en «En análisis».
  const grupos0 = agruparCambios(files, pendientes.filter(esNuevo), () => null);

  const categorias = conocimiento.categorias || {};
  const paquetesCat = conocimiento.paquetes || {};
  const catalogoTitulos = new Map(nodos.map((n) => [normalizar(n.title), n]));
  const usadosPor = (f) => new Set(todos.filter((p) => !f.includes(p)).flatMap((p) => files[p].externals || []));

  // Un grupo de código (módulo o no) se convierte en desarrollo.
  const desarrollos = [];
  const construir = (codigoGrupo, moduloId) => {
    const grupo = [...codigoGrupo].sort();
    const dentro = new Set(grupo);
    const modulo = moduloId ? conocimiento.modulos.find((m) => m.id === moduloId) : null;
    const fuera = usadosPor(grupo);
    const paquetesIntroducidos = [...new Set(grupo.flatMap((p) => files[p].externals || []))]
      .filter((x) => !fuera.has(x) && !["flutter", "flutter_test"].includes(x));
    // Un paquete que ya figura en la firma de cualquier módulo conocido no es tecnología nueva.
    const firmaPaquetes = modulo?.firmas?.paquetes || [];
    const enFirmas = new Set((conocimiento.modulos || []).flatMap((m) => m.firmas?.paquetes || []));
    const dependenciasNuevas = paquetesIntroducidos.filter((x) => modulo ? !firmaPaquetes.includes(x) : !enFirmas.has(x));
    const herramienta = grupo.some((p) => files[p].menciones?.esMain && !p.startsWith("lib/"));
    const pantallas = grupo.filter((p) => (files[p].declarations || []).some((d) => /(Screen|Page|Sheet|Dialog)$/.test(d)));
    const servicios = grupo.flatMap((p) => files[p].declarations || []).filter((d) => /(Service|Engine|Repository|Manager|Controller)$/.test(d));

    let tipo = null, categoria = null, nombre = null;
    if (modulo) { tipo = "ampliacion"; categoria = modulo.categoria; nombre = modulo.titulo; }
    else if (dependenciasNuevas.length) {
      const pk = dependenciasNuevas.find((x) => paquetesCat[x]) || dependenciasNuevas[0];
      tipo = "tecnologia_nueva"; categoria = paquetesCat[pk] || "modulo_nuevo"; nombre = humano(pk);
    }
    else if (herramienta) { tipo = "herramienta"; categoria = "herramienta"; nombre = "Herramienta " + (grupo.find((p) => files[p].menciones?.esMain) || "").split("/").pop().replace(/\.dart$/, ""); }
    else if (pantallas.length) { tipo = "funcionalidad"; categoria = "funcionalidad"; nombre = (files[pantallas[0]].declarations || []).find((d) => /(Screen|Page|Sheet|Dialog)$/.test(d)); }
    else if (servicios.length >= 2) { tipo = "modulo_nuevo"; categoria = "modulo_nuevo"; nombre = servicios[0]; }
    else return null; // sin firma ni paquete: no es un desarrollo, aunque el nombre del archivo sugiera otra cosa

    const categoriaInfo = categorias[categoria] || { titulo: categoria, rama: null };
    const rama = categoriaInfo.rama;
    const nombreFinal = nombre || categoriaInfo.titulo;

    // Relaciones: un módulo conocido por cada import directo a otro módulo; sin repetir módulos ni el propio.
    const relaciones = [];
    const vistos = new Set();
    for (const p of grupo) {
      for (const t of files[p].imports || []) {
        if (dentro.has(t) || !files[t]) continue;
        const m = clasif(t)?.modulo;
        if (!m || m.id === modulo?.id || vistos.has(m.id)) continue;
        vistos.add(m.id);
        relaciones.push({ con: m.id, nodo: m.nodoCatalogo || null, evidencia: `${p} importa ${t}` });
      }
    }

    // Las pruebas se asignan después de construir todos los desarrollos (ver «Tests» más abajo).
    const faltantes = [];
    if (modulo) {
      for (const esp of modulo.esperados || []) {
        if (!satisfaceEsperado(esp, files, modulo, dentro)) faltantes.push(esp.rol);
      }
    }

    const documentacion = [];
    const d = {
      id: null, tipo, categoria, rama, modulo: modulo?.id || null, nombre: nombreFinal,
      archivos: grupo, pruebas: [], pruebasPorIdentificador: [], pruebasTransversales: [], documentacion,
      relaciones, faltantes,
      evidencia: grupo.map((p) => { const c = clasif(p); return c ? `${p}: ${c.motivo.join("; ")}` : null; }).filter(Boolean)
        .concat(dependenciasNuevas.map((x) => `dependencia nueva ${x}: usada solo por archivos de este desarrollo`)),
      cruzado: relaciones.some((r) => r.con.startsWith("dev:")),
      paquetesNuevos: dependenciasNuevas, paquetesSinCategoria: [], dependenciasNuevas,
    };
    d.id = modulo ? `dev:${modulo.id}` : `dev:${tipo}:${normalizar(nombreFinal).replace(/ /g, "-")}:${grupo[0]}`;
    if (desarrollos.some((x) => x.id === d.id)) d.id = `${d.id}:${grupo[0]}`;
    return { d, categoriaInfo, rama, nombreFinal, modulo, grupo };
  };

  const hechos = [];
  for (const [m, archivos] of porModulo) {
    const h = construir(archivos, m);
    if (h) hechos.push(h);
  }
  for (const g of grupos0) {
    const h = construir(g, null);
    if (h) hechos.push(h);
  }

  // Un import se considera del desarrollo si el archivo es suyo, o si es de un módulo que tiene desarrollo.
  const devDeArchivo = new Map(hechos.flatMap((h) => h.grupo.map((f) => [f, h])));
  const devDeModulo = (m) => { const c = hechos.filter((h) => h.modulo?.id === m); return c.length === 1 ? c[0] : null; };
  const devDeImport = (x) => devDeArchivo.get(x) || (moduloDe(x) ? devDeModulo(moduloDe(x)) : null);

  // Tests: un test cuenta para un desarrollo solo si sus imports tocan un único módulo (o un único desarrollo sin módulo).
  // Si tocan dos o más módulos distintos, es transversal: se lista en cada desarrollo que toca, sin contar como prueba de ninguno.
  const claveDe = (x) => {
    const m = moduloDe(x);
    if (m) return `mod:${m}`;
    const h = devDeArchivo.get(x);
    return h ? `dev:${h.d.id}` : null;
  };
  for (const [t, r] of Object.entries(files)) {
    if (r.kind !== "test") continue;
    const claves = new Set((r.imports || []).map(claveDe).filter(Boolean));
    const tocados = [...new Set((r.imports || []).map(devDeImport).filter(Boolean))];
    if (!tocados.length) continue;
    if (claves.size <= 1 && tocados.length === 1) tocados[0].d.pruebas.push(t);
    else for (const h of tocados) h.d.pruebasTransversales.push(t);
  }

  // Tests que solo se nombran por identificador (sin import al desarrollo): se asocian si el identificador tiene un único dueño.
  const duenoDeDecl = new Map();
  for (const p of todos) if (files[p].kind === "dart") for (const x of files[p].declarations || []) duenoDeDecl.set(x, [...(duenoDeDecl.get(x) || []), p]);
  const resolverDev = (f) => {
    if (devDeArchivo.has(f)) return devDeArchivo.get(f);
    const m = moduloDe(f);
    if (m) return devDeModulo(m);
    // Sin módulo fuerte: un único módulo cuya firma declara un identificador del archivo.
    const debil = (conocimiento.modulos || []).filter((mod) => puntuarModulo(files[f], mod).score >= 1);
    return debil.length === 1 ? devDeModulo(debil[0].id) : null;
  };
  const yaAtados = new Set(hechos.flatMap((h) => [...h.d.pruebas, ...h.d.pruebasTransversales]));
  const porIdentificador = new Map();
  for (const t of archivosCambiados) {
    if (files[t].kind !== "test" || yaAtados.has(t)) continue;
    const dueños = [...new Set((files[t].usos || []).flatMap((u) => duenoDeDecl.get(u) || []).map(resolverDev).filter(Boolean))];
    if (dueños.length === 1) porIdentificador.set(t, dueños[0]);
  }
  for (const [t, h] of porIdentificador) {
    h.d.pruebasPorIdentificador.push(t);
    h.d.pruebas.push(t);
  }

  // Documentos cambiados: se adjuntan al desarrollo cuyos archivos declaran un identificador que el documento menciona.
  const docsSueltos = sinProvincia.filter((p) => files[p].kind === "documento" && esNuevo(p) === true);
  const docsAdjuntos = new Set();
  for (const p of sinProvincia.filter((x) => files[x].kind === "documento")) {
    const ids = files[p].menciones?.identificadores || [];
    const cand = hechos.filter((h) => h.grupo.some((f) => (files[f].declarations || []).some((x) => ids.includes(x))));
    if (cand.length === 1) { cand[0].d.documentacion.push(p); docsAdjuntos.add(p); }
  }

  for (const h of hechos) {
    const { d, categoriaInfo, rama, nombreFinal, modulo, grupo } = h;
    d.pruebas = [...new Set(d.pruebas)];
    if (!d.modulo && !d.pruebas.length) d.faltantes.push("pruebas");
    d.estado = estadoDe(d);
    d.decision = decisiones[d.id]?.estado || null;

    // Propuesta: ampliación de un nodo existente, nodo nuevo, o nueva rama (siempre pendiente de aprobación).
    let propuesta = null;
    const nodoExistente = modulo?.nodoCatalogo || catalogoTitulos.get(normalizar(nombreFinal))?.id || null;
    if (nodoExistente) propuesta = { tipo: "ampliacion", nodoExistente, rama: rama || null };
    else if (!rama) propuesta = { tipo: "nueva_rama", nodoExistente: null, rama: null, alternativas: alternativas(d.relaciones) };
    else propuesta = { tipo: "nodo_nuevo", nodoExistente: null, rama };
    // Identificador sugerido sin duplicar: si ya existe un nodo con ese id o título, es una ampliación.
    const slug = normalizar(nombreFinal).replace(/ /g, "-");
    const idSugerido = rama ? `${rama}-${slug}` : null;
    const idLibre = idSugerido && !nodos.some((n) => n.id === idSugerido);
    if (!nodoExistente && !idLibre && idSugerido) propuesta = { tipo: "ampliacion", nodoExistente: idSugerido, rama };
    d.idSugerido = idLibre ? idSugerido : null;
    d.propuesta = {
      ...propuesta,
      idSugerido: d.idSugerido,
      nombre: nombreFinal,
      descripcion: `${categoriaInfo.titulo}. Detectado en ${grupo.length} archivo(s) de código sin commit.`,
      motivo: motivoDe(d.tipo, modulo, d.dependenciasNuevas, d.archivos.some((p) => files[p].menciones?.esMain)),
      modulo: modulo?.id || null,
      relaciones: d.relaciones.map((r) => ({ con: r.con, evidencia: r.evidencia })),
      evidencia: grupo.slice(0, 12),
      faltantes: d.faltantes,
      estadoImplementacion: d.estado.implementacion,
      estadoValidacion: d.estado.validacion,
    };
    desarrollos.push(d);
  }

  // Código que ningún desarrollo explica: «En análisis», sin propuesta ni tecnología. Incluye modificados sin firma.
  const clasificados = new Set(desarrollos.flatMap((d) => d.archivos));
  const sinExplicar = codigo.filter((p) => !clasificados.has(p) && !files[p].menciones?.esMain);
  const empates = sinExplicar.filter((p) => clasif(p)?.empate).map((p) => ({ archivo: p, modulos: clasif(p).empate }));
  const docsSinAdjuntar = docsSueltos.filter((p) => !docsAdjuntos.has(p));
  const pruebasSueltas = sinProvincia.filter((p) => files[p]?.kind === "test" && !clasificados.has(p) && !yaAtados.has(p) && !porIdentificador.has(p));
  if (sinExplicar.length || docsSinAdjuntar.length || pruebasSueltas.length) {
    desarrollos.push({
      id: "dev:en-analisis", tipo: "en_analisis", categoria: null, rama: null, modulo: null,
      nombre: "Código nuevo en análisis", archivos: sinExplicar, pruebas: pruebasSueltas, documentacion: docsSinAdjuntar,
      empates, relaciones: [], faltantes: ["firma reconocible"], evidencia: [], cruzado: false, paquetesNuevos: [], paquetesSinCategoria: [], dependenciasNuevas: [],
      estado: { detectado: true, identificado: false, analisis: "EN_ANALISIS", implementacion: "en_desarrollo", validacion: "pendiente" },
      decision: decisiones["dev:en-analisis"]?.estado || null,
      propuesta: null,
    });
  }
  return desarrollos;
}

function motivoDe(tipo, modulo, dependencias, herramienta) {
  if (tipo === "ampliacion") {
    const dep = dependencias?.length ? ` Trae dependencias nuevas (${dependencias.join(", ")}): revisar si cambian el alcance del nodo.` : "";
    return `Los archivos pertenecen al módulo conocido «${modulo.titulo}»: es una ampliación, no una tecnología nueva.${dep}`;
  }
  if (tipo === "tecnologia_nueva") return `Usa paquetes que ningún otro archivo del proyecto usa (${dependencias.join(", ")}): es una tecnología nueva.`;
  if (tipo === "herramienta") return herramienta ? "Tiene un punto de entrada main() fuera de la aplicación: es una herramienta." : "Herramienta.";
  if (tipo === "funcionalidad") return "Declara pantallas nuevas: es una funcionalidad de la aplicación.";
  return "Tiene varias clases de servicio sin firma conocida: es un módulo nuevo.";
}

function alternativas(relaciones) {
  const mods = [...new Set(relaciones.filter((r) => r.nodo).map((r) => r.nodo))];
  return [
    ...mods.map((n) => `Ampliar el nodo «${n}» si la funcionalidad pertenece a ese módulo.`),
    "Crear una rama independiente (por ejemplo «Servicios externos») si no encaja en ninguna existente.",
  ];
}
