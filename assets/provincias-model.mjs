// Reconocimiento semántico de integraciones provinciales de SuelosAR.
//
// Dos partes puras y sin acceso a disco:
//  1. extraerMenciones(rel, texto): se llama desde local-scan.js mientras el archivo ya está
//     leído. Devuelve SOLO identificadores estructurados (ids de provincia, rutas de assets,
//     nombres de clases con marca de función). Nunca guarda el contenido del archivo.
//  2. reconocerProvincias({scan, nodos, decisiones}): cruza esas señales con la arquitectura
//     conocida (componentes de una integración provincial) y devuelve hallazgos con evidencia.
//
// Reglas de identidad (todas por contenido, nunca por nombre de archivo o carpeta):
//  - ProvinceConfig(id: 'x') en código Dart, o
//  - un JSON con "province": "x" (metadatos, series o referencia), o
//  - una ruta assets/maps/x_soil_polygons.pmtiles referenciada en al menos dos archivos
//    (por ejemplo, la constante en Dart y la declaración en pubspec.yaml).
// Un nombre suelto, como la serie «San Luis Beltrán», no identifica a una provincia.

// Componentes de una integración completa (patrón observado en Santa Fe y Córdoba).
export const NUCLEO = ["configuracion", "cobertura", "constantes", "cartografia", "integridad", "pruebas"];
export const OPCIONALES = ["entrega", "series", "referencia", "metadatos", "documentacion"];
export const ROLES = [...NUCLEO, ...OPCIONALES];

const SLUG_RE = /^[a-z]+(?:_[a-z]+)*$/;
const RUTA_RE = /assets\/[\w./-]+\.(?:pmtiles|sha256)/g;
const RUTA_SLUG_RE = /^assets\/maps\/([a-z]+(?:_[a-z]+)*)_soil_polygons\.pmtiles/;
const MARCA_CAMEL_RE = /(Gis|Pm|Province|Coverage|Series|Delivery|Asset)/;
const MAX = 200;

export function camelDe(slug) {
  return slug.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function unicos(lista, max = MAX) {
  return [...new Set(lista)].slice(0, max);
}

function lowerFirst(s) {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

function tipoJsonDe(obj) {
  if (!obj || typeof obj !== "object") return null;
  if ((obj.features && typeof obj.features === "object") || (obj.units && typeof obj.units === "object")) return "metadatos";
  if (obj.series && typeof obj.series === "object") return "series";
  if (obj.crs || obj.projection) return "referencia";
  return null;
}

// Señales de un archivo de texto. Solo identificadores, rutas y conteos; ningún contenido.
export function extraerMenciones(rel, texto) {
  const m = {
    slugsConfig: [], metaSlugs: [], tipoJson: null, rutas: [], literales: [],
    definiciones: { cobertura: [], entrega: [], series: [] }, sha256: null, configRefs: [], constantes: {},
  };
  if (rel.endsWith(".sha256")) m.sha256 = /^[0-9a-f]{64}(?=\s|$)/i.test(texto.trim());
  if (rel.endsWith(".json")) {
    try {
      const obj = JSON.parse(texto);
      if (typeof obj?.province === "string" && SLUG_RE.test(obj.province)) m.metaSlugs.push(obj.province);
      m.tipoJson = tipoJsonDe(obj);
    } catch { /* JSON no válido: no aporta identidad */ }
  }
  if (rel.endsWith(".dart")) {
    // El id puede ir escrito en la configuración o venir de una constante `id` de la misma clase.
    const idPropio = /static\s+const\s+String\s+id\s*=\s*['"]([a-z_]+)['"]/.exec(texto)?.[1] || null;
    const bloques = [...texto.matchAll(/ProvinceConfig\s*\(\s*id:\s*(?:['"]([a-z_]+)['"]|(id)\b)/g)];
    bloques.forEach((x, i) => {
      const slug = x[1] || idPropio;
      if (!slug) return;
      m.slugsConfig.push(slug);
      // Constantes de assets que usa esa configuración: asocian mapas cuyo nombre no lleva la provincia.
      const bloque = texto.slice(x.index, Math.min(bloques[i + 1]?.index ?? texto.length, x.index + 1500));
      m.configRefs.push({ slug, constantes: unicos([...bloque.matchAll(/AssetPaths\.(\w+)/g)].map((y) => y[1])) });
    });
    for (const x of texto.matchAll(/static\s+const\s+String\s+(\w+)\s*=\s*['"](assets\/[\w./-]+)['"]/g)) m.constantes[x[1]] = x[2];
    // Definiciones reales: MapCoverage declarado, y clases *PmtilesDelivery / *SeriesRepository.
    m.definiciones.cobertura = unicos([...texto.matchAll(/(?:final|const)\s+MapCoverage\s+([a-z]\w*)\s*=/g)].map((x) => x[1]));
    m.definiciones.entrega = unicos([...texto.matchAll(/class\s+([A-Z]\w*?)Pmtiles?Delivery\b/g)].map((x) => lowerFirst(x[1])));
    m.definiciones.series = unicos([...texto.matchAll(/class\s+([A-Z]\w*?)SeriesRepository\b/g)].map((x) => lowerFirst(x[1])));
  }
  m.rutas = unicos([...texto.matchAll(RUTA_RE)].map((x) => x[0]));
  // Identificadores en comillas invertidas (p. ej. `SyncEngine`): sirven para asociar documentos.
  m.identificadores = unicos([...texto.matchAll(/`([A-Z]\w{2,})`/g)].map((x) => x[1]));
  m.esMain = /^void\s+main\s*\(/m.test(texto);
  m.literales = unicos([...texto.matchAll(/['"`]([a-z]+(?:_[a-z]+)*)['"`]/g)].map((x) => x[1]).filter((s) => SLUG_RE.test(s)));
  return m;
}

// Slug de provincia de una ruta de PMTiles, solo si sigue el patrón <slug>_soil_polygons.pmtiles.
export function slugDeRuta(ruta) {
  const x = RUTA_SLUG_RE.exec(ruta);
  return x ? x[1] : null;
}

const ORDEN_ESTADO = { PENDIENTE: 0, INVESTIGAR: 1, EN_DESARROLLO: 2, PARCIAL: 3, IMPLEMENTADO: 4 };
function rango(estado) {
  return ORDEN_ESTADO[estado] ?? -1;
}

function normalizar(texto) {
  return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function tituloDe(slug) {
  return slug.split("_").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
}

export function reconocerProvincias({ scan, nodos = [], decisiones = {} }) {
  const files = scan?.code?.files || {};
  const archivos = scan?.archivosProvinciales || [];
  const tamano = new Map(archivos.map((a) => [a.path, a.size]));
  const constantes = new Map(); // nombre de constante -> { ruta, archivo donde se declara }
  for (const [f, r] of Object.entries(files)) {
    for (const [nombre, ruta] of Object.entries(r.menciones?.constantes || {})) constantes.set(nombre, { ruta, archivo: f });
  }

  // 1. Identidad: qué slugs aparecen con señales de contenido.
  const candidatos = new Map();
  const de = (s) => {
    if (!candidatos.has(s)) candidatos.set(s, { config: new Set(), meta: new Set(), rutas: new Set() });
    return candidatos.get(s);
  };
  for (const [f, r] of Object.entries(files)) {
    const p = r.menciones;
    if (!p) continue;
    for (const s of p.slugsConfig) if (SLUG_RE.test(s)) de(s).config.add(f);
    if (p.tipoJson) for (const s of p.metaSlugs) de(s).meta.add(f);
    for (const ru of p.rutas) { const s = slugDeRuta(ru); if (s) de(s).rutas.add(f); }
  }
  const aceptadas = [...candidatos].filter(([, c]) => c.config.size || c.meta.size || c.rutas.size >= 2);

  const catalogoProv = nodos.filter((n) => /^prov-/.test(n.id));
  const resultado = [];
  for (const [slug, c] of aceptadas) {
    const camel = camelDe(slug);
    const mencionan = (f) => !!files[f]?.menciones?.literales.includes(slug);
    const defineEn = (f, tipo) => !!files[f]?.menciones?.definiciones?.[tipo]?.includes(camel);
    const ev = {};
    const add = (rol, f) => { (ev[rol] ||= new Set()).add(f); };

    for (const f of c.config) add("configuracion", f);
    const declaradas = Object.values(files).flatMap((r) => r.menciones?.configRefs || [])
      .filter((x) => x.slug === slug)
      .flatMap((x) => x.constantes.map((n) => constantes.get(n)).filter(Boolean));
    const rutasDeclaradas = new Set(declaradas.map((d) => d.ruta));
    for (const d of declaradas) {
      if (!/\.(pmtiles|sha256)$/.test(d.ruta) && !d.ruta.endsWith(".json")) continue;
      add("constantes", d.archivo);
      if (d.ruta.endsWith(".json") && files[d.ruta]?.menciones?.tipoJson === "referencia") add("referencia", d.ruta);
    }
    // Constantes y declaraciones de assets: solo código Dart o pubspec (no documentos).
    for (const f of c.rutas) if (["dart", "pubspec"].includes(files[f]?.kind)) add("constantes", f);
    for (const [f, r] of Object.entries(files)) {
      const p = r.menciones;
      if (!p || r.kind === "test") continue;
      if (defineEn(f, "cobertura")) add("cobertura", f);
      if (defineEn(f, "entrega")) add("entrega", f);
      if (defineEn(f, "series")) add("series", f);
      if (p.tipoJson && p.metaSlugs.includes(slug)) {
        if (p.tipoJson === "series") add("series", f);
        if (p.tipoJson === "referencia") add("referencia", f);
        if (p.tipoJson === "metadatos") add("metadatos", f);
      }
      if (r.kind === "documento" && (p.literales.includes(slug) || p.rutas.some((ru) => slugDeRuta(ru) === slug || rutasDeclaradas.has(ru)))) add("documentacion", f);
    }
    for (const [f, r] of Object.entries(files)) {
      if (r.kind === "test" && r.menciones && mencionan(f)) add("pruebas", f);
    }
    const rutasDelSlug = new Set([...c.rutas].flatMap((f) => (files[f]?.menciones?.rutas || []).filter((ru) => slugDeRuta(ru) === slug)));
    for (const ru of rutasDeclaradas) rutasDelSlug.add(ru);
    let hashSinRevisar = false;
    for (const ru of rutasDelSlug) {
      if (ru.endsWith(".pmtiles") && tamano.has(ru)) add("cartografia", ru);
      if (ru.endsWith(".sha256") && tamano.has(ru) && files[ru]?.menciones?.sha256 === true) add("integridad", ru);
      // Declarado en el código pero excluido de Git: existe, y su contenido no se lee.
      if (ru.endsWith(".sha256") && tamano.has(ru) && !files[ru] && rutasDeclaradas.has(ru)) { add("integridad", ru); hashSinRevisar = true; }
    }

    const componentes = ROLES.map((rol) => ({ rol, encontrado: !!ev[rol], evidencia: ev[rol] ? [...ev[rol]].sort() : [] }));
    const faltantes = NUCLEO.filter((rol) => !ev[rol]);
    const faltantesOpcionales = OPCIONALES.filter((rol) => !ev[rol]);
    const nodo = catalogoProv.find((n) => normalizar(n.title) === normalizar(tituloDe(slug))) || null;
    const nombre = nodo?.title || tituloDe(slug);
    // Si la provincia está declarada en código pero su cartografía no sigue el patrón <slug>_soil_polygons,
    // no se puede asociar el PMTiles: no se sugiere estado (sería una conclusión sin evidencia).
    const ambiguo = !!ev.configuracion && !ev.constantes && !ev.cartografia;
    const estadoSugerido = ambiguo ? null : faltantes.length === 0 ? "PARCIAL" : "EN_DESARROLLO";
    const desconocido = [
      "Contenido interno del PMTiles: no se lee, así que no se confirma que la capa completa esté incluida.",
      "Coincidencia del SHA-256 con el PMTiles: no se calcula el hash del binario; solo se verifica que el .sha256 tenga formato de hash.",
      "Correspondencia polígono ↔ serie ↔ carta: no se verifica.",
      "Ejecución de pruebas: no se ejecutan desde el monitor.",
    ];
    if (hashSinRevisar) desconocido.push("El .sha256 está excluido de Git: se vio que existe, sin revisar su contenido.");
    if (!ev.documentacion) desconocido.push("Documentación provincial: ningún documento del proyecto la menciona.");
    if (ambiguo) desconocido.unshift("Cartografía: la provincia está declarada en código, pero su PMTiles no sigue el nombre <provincia>_soil_polygons.pmtiles y no se puede asociar. Revisar a mano.");
    const confianza = ambiguo ? "baja" : c.config.size || c.meta.size ? (faltantes.length ? "media" : "alta") : "baja";

    // Nodo nuevo: se propone. Nodo existente: solo se propone avanzar, nunca bajar un estado ya revisado.
    let propuesta = null;
    if (estadoSugerido === null) propuesta = null;
    else if (!nodo) propuesta = { accion: "nuevo nodo", padre: "provincias", estado: estadoSugerido };
    else if (rango(estadoSugerido) > rango(nodo.status)) propuesta = { accion: "actualizar estado", nodo: nodo.id, de: nodo.status, a: estadoSugerido };

    const id = `prov:${slug}`;
    resultado.push({
      id, slug, nombre, nodo: nodo?.id || null,
      estadoCatalogo: nodo?.status || null,
      estadoSugerido,
      confianza,
      componentes,
      faltantes,
      faltantesOpcionales,
      relaciones: {
        padre: nodo ? null : "provincias",
        mapaGis: ev.cartografia ? ["gis-pmtiles", "gis-capas"] : [],
      },
      desconocido,
      propuesta,
      decision: decisiones[id]?.estado || null,
    });
  }
  return resultado;
}
