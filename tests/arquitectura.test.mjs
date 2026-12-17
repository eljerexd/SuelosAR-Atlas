// Pruebas del analizador general de arquitectura con repositorios ficticios.
// Ningún test lee SuelosAR: los escaneos se construyen en memoria con la misma forma que devuelve
// scanRepository (kind, imports, externals, declarations y menciones).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extraerMenciones } from "../assets/provincias-model.mjs";
import { analizarDesarrollos, agruparCambios } from "../assets/arquitectura-model.mjs";

const K = JSON.parse(readFileSync(new URL("../data/atlas_arquitectura.json", import.meta.url), "utf8"));
const NODOS = [{ id: "sync-supabase", title: "Supabase (esquema y RPC)", status: "IMPLEMENTADO", children: [] }];

// Registro de archivo con la forma de local-scan.js (solo metadatos y señales).
function reg(path, { imports = [], externals = [], declarations = [], texto = "", kind, usos } = {}) {
  const k = kind || (path.endsWith(".dart") ? (path.startsWith("test/") ? "test" : "dart")
    : path === "pubspec.yaml" ? "pubspec" : path.endsWith(".md") ? "documento" : "otro");
  return { kind: k, sig: "1:1", imports, externals, declarations, channels: [], menciones: extraerMenciones(path, texto), esMain: false, usos };
}

function escaneo(registros) {
  return { code: { files: registros }, archivosProvinciales: [] };
}

function analizar(registros, cambiados = Object.keys(registros)) {
  return analizarDesarrollos({ scan: escaneo(registros), cambiados, conocimiento: K, nodos: NODOS });
}

const BASE = {
  "lib/gis/engine/maplibre_engine.dart": reg("lib/gis/engine/maplibre_engine.dart", { externals: ["maplibre"], declarations: ["MaplibreEngine"] }),
  "lib/sync/sync_engine.dart": reg("lib/sync/sync_engine.dart", { externals: ["supabase_flutter"], declarations: ["SyncEngine"] }),
  "lib/gis/pmtiles_delivery.dart": reg("lib/gis/pmtiles_delivery.dart", { externals: ["pmtiles"], declarations: ["PmtilesDelivery"] }),
};

test("nueva herramienta GIS: tecnología nueva en la rama GIS, propuesta de nodo nuevo", () => {
  const r = { ...BASE, "lib/gis/tools/measure_tool.dart": reg("lib/gis/tools/measure_tool.dart", { externals: ["geolocator"], declarations: ["MeasureTool"] }) };
  const [d] = analizar(r, ["lib/gis/tools/measure_tool.dart"]);
  assert.equal(d.tipo, "tecnologia_nueva");
  assert.equal(d.categoria, "gis_componente");
  assert.equal(d.rama, "gis");
  assert.equal(d.propuesta.tipo, "nodo_nuevo");
  assert.deepEqual(d.paquetesNuevos, ["geolocator"]);
});

test("motor de análisis desconocido: módulo nuevo sin rama, propuesta de nueva rama con alternativas", () => {
  const r = {
    "lib/analisis/analysis_engine.dart": reg("lib/analisis/analysis_engine.dart", { externals: ["mystery_analysis"], declarations: ["AnalysisEngine", "AnalysisService"] }),
  };
  const [d] = analizar(r, ["lib/analisis/analysis_engine.dart"]);
  assert.equal(d.propuesta.tipo, "nueva_rama");
  assert.ok(d.propuesta.alternativas.length >= 1);
  assert.equal(d.tipo, "tecnologia_nueva");
});

test("ampliación de sincronización: un archivo nuevo que usa el motor existente no crea una tecnología", () => {
  const r = {
    ...BASE,
    "lib/sync/conflict_sync_engine.dart": reg("lib/sync/conflict_sync_engine.dart", { externals: ["supabase_flutter"], declarations: ["ConflictSyncEngine"] }),
  };
  const [d] = analizar(r, ["lib/sync/conflict_sync_engine.dart"]);
  assert.equal(d.tipo, "ampliacion");
  assert.equal(d.modulo, "sync-motor");
  assert.equal(d.propuesta.tipo, "ampliacion");
  assert.equal(d.propuesta.nodoExistente, "sync-supabase", "no duplica el nodo existente");
});

test("nueva funcionalidad (pantalla): propuesta de nodo nuevo en la aplicación", () => {
  const r = { "lib/screens/calc_screen.dart": reg("lib/screens/calc_screen.dart", { declarations: ["CalcScreen"] }) };
  const [d] = analizar(r, ["lib/screens/calc_screen.dart"]);
  assert.equal(d.tipo, "funcionalidad");
  assert.equal(d.rama, "app");
  assert.equal(d.propuesta.tipo, "nodo_nuevo");
});

test("integración externa (cliente HTTP): módulo conocido sin rama en el catálogo, propone nueva rama", () => {
  const r = { "lib/services/weather_client.dart": reg("lib/services/weather_client.dart", { externals: ["http"], declarations: ["WeatherClient"] }) };
  const [d] = analizar(r, ["lib/services/weather_client.dart"]);
  assert.equal(d.modulo, "red-http");
  assert.equal(d.categoria, "integracion_externa");
  assert.equal(d.propuesta.tipo, "nueva_rama");
});

test("ampliación de un módulo existente: usa su paquete y declara su clase, no es tecnología nueva", () => {
  const r = {
    ...BASE,
    "lib/gis/pmtiles_extra_delivery.dart": reg("lib/gis/pmtiles_extra_delivery.dart", { externals: ["pmtiles"], declarations: ["PmtilesExtraDelivery"] }),
  };
  const [d] = analizar(r, ["lib/gis/pmtiles_extra_delivery.dart"]);
  assert.equal(d.tipo, "ampliacion");
  assert.equal(d.modulo, "gis-pmtiles");
  assert.equal(d.propuesta.nodoExistente, "gis-pmtiles");
});

test("tecnología desconocida que no encaja en ninguna rama: aparece como módulo sin categoría", () => {
  const r = { "lib/otros/cosa.dart": reg("lib/otros/cosa.dart", { externals: ["unknown_thing"], declarations: ["Cosa"] }) };
  const [d] = analizar(r, ["lib/otros/cosa.dart"]);
  assert.equal(d.categoria, "modulo_nuevo");
  assert.equal(d.propuesta.tipo, "nueva_rama");
});

test("coincidencia falsa por nombre: un archivo llamado «sync» o una mención en un documento no crea desarrollo", () => {
  const r = {
    "lib/sync/sync_notes.dart": reg("lib/sync/sync_notes.dart", { texto: "// supabase, sync, pmtiles" }),
    "docs/SUPABASE.md": reg("docs/SUPABASE.md", { texto: "Notas sobre `SyncEngine` y `PmtilesDelivery`." }),
  };
  const salida = analizar(r);
  assert.ok(salida.every((d) => d.tipo === "en_analisis" && d.propuesta === null), "sin firma: solo en análisis, sin propuesta ni tecnología");
  assert.ok(!salida.some((d) => d.tipo === "tecnologia_nueva" || d.modulo), "el nombre «sync» no le asigna un módulo");
});

test("arquitectura con dependencias cruzadas: relaciona el desarrollo con los módulos que usa", () => {
  const r = {
    ...BASE,
    "lib/gis/nuevo_mapa.dart": reg("lib/gis/nuevo_mapa.dart", { externals: ["maplibre"], imports: ["lib/sync/sync_engine.dart", "lib/gis/pmtiles_delivery.dart"], declarations: ["NuevoMapaScreen"] }),
  };
  const [d] = analizar(r, ["lib/gis/nuevo_mapa.dart"]);
  const con = d.relaciones.map((x) => x.con);
  assert.ok(con.includes("sync-motor"), "relaciona con sincronización");
  assert.ok(con.includes("gis-pmtiles"), "relaciona con PMTiles");
  assert.ok(d.relaciones.every((x) => x.evidencia), "cada relación tiene evidencia de importación");
});

test("archivos relacionados forman un solo desarrollo y los tests se adjuntan por imports", () => {
  const r = {
    "lib/nueva/a.dart": reg("lib/nueva/a.dart", { externals: ["geolocator"], imports: ["lib/nueva/b.dart"], declarations: ["AService"] }),
    "lib/nueva/b.dart": reg("lib/nueva/b.dart", { declarations: ["BService"] }),
    "test/nueva/a_test.dart": reg("test/nueva/a_test.dart", { imports: ["lib/nueva/a.dart"] }),
  };
  const grupos = agruparCambios(r, ["lib/nueva/a.dart", "lib/nueva/b.dart", "test/nueva/a_test.dart"]);
  assert.equal(grupos.length, 1);
  const [d] = analizar(r, ["lib/nueva/a.dart", "lib/nueva/b.dart", "test/nueva/a_test.dart"]);
  assert.equal(d.pruebas.length, 1);
  assert.equal(d.estado.validacion, "automatizada", "tests existen: automatizada, nunca funcional");
});

test("test sin import directo: se asocia al grupo que declara el identificador que usa, sin duplicarlo", () => {
  const r = {
    "lib/series/series_repo.dart": reg("lib/series/series_repo.dart", { externals: ["pdfrx"], declarations: ["SeriesRepositoryNuevo"] }),
    "lib/screens/visor.dart": reg("lib/screens/visor.dart", { declarations: ["VisorScreenNuevo"], imports: ["lib/series/series_repo.dart"] }),
    "test/series_nuevo_test.dart": reg("test/series_nuevo_test.dart", { usos: ["SeriesRepositoryNuevo", "Otra"] }),
  };
  const cambiados = Object.keys(r);
  const salida = analizar(r, cambiados);
  const d = salida.find((x) => x.archivos.includes("lib/series/series_repo.dart"));
  assert.ok(d, "hay un desarrollo");
  assert.ok(d.pruebas.includes("test/series_nuevo_test.dart"), "el test se asocia por identificador");
  assert.deepEqual(d.pruebasPorIdentificador, ["test/series_nuevo_test.dart"]);
  assert.equal(salida.filter((x) => x.pruebas.includes("test/series_nuevo_test.dart")).length, 1, "no se duplica en otro desarrollo");
});

test("test que usa un repositorio sin imports del grupo se asocia por el módulo del identificador", () => {
  const r = {
    "lib/repositories/serie_repository.dart": reg("lib/repositories/serie_repository.dart", { declarations: ["PdfSeriesRepository"] }),
    "lib/screens/visor_nuevo.dart": reg("lib/screens/visor_nuevo.dart", { externals: ["pdfrx"], declarations: ["VisorNuevoScreen"] }),
    "test/serie_nueva_test.dart": reg("test/serie_nueva_test.dart", { usos: ["PdfSeriesRepository"] }),
  };
  const salida = analizar(r, ["lib/screens/visor_nuevo.dart", "test/serie_nueva_test.dart"]);
  const d = salida.find((x) => x.archivos.includes("lib/screens/visor_nuevo.dart"));
  assert.ok(d.pruebas.includes("test/serie_nueva_test.dart"), "el test se asocia por el módulo del identificador");
});

test("test con identificador ambiguo (dos grupos lo declaran) no se asocia", () => {
  const r = {
    "lib/a/uno.dart": reg("lib/a/uno.dart", { declarations: ["Compartido"], externals: ["pdfrx"] }),
    "lib/b/dos.dart": reg("lib/b/dos.dart", { declarations: ["Compartido"], externals: ["geolocator"] }),
    "test/amb_test.dart": reg("test/amb_test.dart", { usos: ["Compartido"] }),
  };
  const salida = analizar(r, Object.keys(r));
  assert.ok(salida.filter((d) => d.tipo !== "en_analisis").every((d) => !d.pruebas.includes("test/amb_test.dart")), "ningún desarrollo lo toma");
  assert.ok(salida.find((d) => d.tipo === "en_analisis")?.pruebas.includes("test/amb_test.dart"), "queda visible en En análisis");
});

test("documento nuevo sin clasificar aparece en En análisis, no se pierde", () => {
  const r = {
    "docs/INVENTARIO.md": reg("docs/INVENTARIO.md", { texto: "# Inventario\nTexto libre sin identificadores." }),
  };
  const salida = analizar(r, ["docs/INVENTARIO.md"]);
  const item = salida.find((d) => d.tipo === "en_analisis");
  assert.ok(item, "hay un elemento En análisis");
  assert.deepEqual(item.documentacion, ["docs/INVENTARIO.md"]);
  assert.equal(item.propuesta, null);
});

test("ningún estado se marca como completo ni validado por encontrar archivos", () => {
  const r = { "lib/gis/tools/measure_tool.dart": reg("lib/gis/tools/measure_tool.dart", { externals: ["geolocator"], declarations: ["MeasureTool"] }) };
  const [d] = analizar(r, ["lib/gis/tools/measure_tool.dart"]);
  assert.notEqual(d.estado.implementacion, "completa");
  assert.notEqual(d.estado.validacion, "funcional");
  assert.notEqual(d.estado.validacion, "produccion");
  assert.equal(d.estado.analisis, d.faltantes.length ? "EN_ANALISIS" : "PROPUESTA");
});

test("herramienta (punto de entrada main fuera de la app) se reconoce como herramienta", () => {
  const rec = reg("tool/generar.dart", { externals: [], declarations: [] });
  rec.esMain = true;
  rec.menciones.esMain = true;
  const [d] = analizar({ "tool/generar.dart": rec }, ["tool/generar.dart"]);
  assert.equal(d.tipo, "herramienta");
  assert.equal(d.rama, "dev");
});

// --- Correcciones de la revisión de propuestas (archivo de evidencia, empates, dependencias, relaciones) ---

test("archivo de evidencia del módulo gana a un paquete genérico: entrega PMTiles, no ajustes", () => {
  const r = {
    ...BASE,
    "lib/gis/buenos_aires_pmtiles_delivery.dart": reg("lib/gis/buenos_aires_pmtiles_delivery.dart", {
      externals: ["shared_preferences"], imports: ["lib/gis/pmtiles_delivery.dart"], declarations: ["BuenosAiresPmtilesDelivery"],
    }),
  };
  const [d] = analizar(r, ["lib/gis/buenos_aires_pmtiles_delivery.dart"]);
  assert.equal(d.modulo, "gis-pmtiles");
  assert.equal(d.propuesta.nodoExistente, "gis-pmtiles");
});

test("empate entre dos módulos: el archivo no se asigna a ninguno y queda en análisis con los dos candidatos", () => {
  const r = { "lib/gis/mezcla_mapa.dart": reg("lib/gis/mezcla_mapa.dart", { externals: ["maplibre", "pmtiles"] }) };
  const salida = analizar(r, ["lib/gis/mezcla_mapa.dart"]);
  assert.ok(!salida.some((d) => d.modulo), "ningún módulo se asigna por empate");
  const enAnalisis = salida.find((d) => d.tipo === "en_analisis");
  assert.ok(enAnalisis.archivos.includes("lib/gis/mezcla_mapa.dart"));
  assert.deepEqual(enAnalisis.empates[0].modulos.sort(), ["gis-motor", "gis-pmtiles"]);
  assert.ok(!salida.some((d) => d.tipo === "tecnologia_nueva"), "paquetes conocidos no son tecnología nueva");
});

test("paquete nuevo dentro de un módulo conocido es dependencia nueva: ampliación, no tecnología", () => {
  const r = {
    "lib/screens/settings_screen.dart": reg("lib/screens/settings_screen.dart", { externals: ["url_launcher"], declarations: ["SettingsScreen"] }),
  };
  const [d] = analizar(r, ["lib/screens/settings_screen.dart"]);
  assert.equal(d.tipo, "ampliacion");
  assert.equal(d.modulo, "configuracion-app");
  assert.deepEqual(d.dependenciasNuevas, ["url_launcher"]);
  assert.ok(d.propuesta.motivo.includes("url_launcher"), "la propuesta menciona la dependencia nueva");
  assert.ok(d.evidencia.some((e) => e.includes("es archivo de evidencia del módulo")), "la evidencia explica la firma, no un paquete ajeno");
});

test("archivos del mismo módulo sin import entre ellos forman un solo desarrollo", () => {
  const r = {
    "lib/gis/gis_uno.dart": reg("lib/gis/gis_uno.dart", { externals: ["maplibre"], declarations: ["UnoEngine"] }),
    "lib/gis/gis_dos.dart": reg("lib/gis/gis_dos.dart", { externals: ["flutter_map"], declarations: ["DosEngine"] }),
  };
  const salida = analizar(r, Object.keys(r));
  const motores = salida.filter((d) => d.modulo === "gis-motor");
  assert.equal(motores.length, 1);
  assert.deepEqual(motores[0].archivos, ["lib/gis/gis_dos.dart", "lib/gis/gis_uno.dart"]);
});

test("relaciones: una por módulo, sin el propio módulo y con evidencia de import", () => {
  const r = {
    ...BASE,
    "lib/gis/engine/otro_lector.dart": reg("lib/gis/engine/otro_lector.dart", { declarations: ["OtroLector"] }),
    "lib/gis/nuevo_mapa.dart": reg("lib/gis/nuevo_mapa.dart", {
      externals: ["maplibre"],
      imports: ["lib/gis/pmtiles_delivery.dart", "lib/gis/engine/otro_lector.dart", "lib/gis/engine/maplibre_engine.dart"],
      declarations: ["NuevoMapaScreen"],
    }),
  };
  const [d] = analizar(r, ["lib/gis/nuevo_mapa.dart"]);
  const con = d.relaciones.map((x) => x.con);
  assert.equal(new Set(con).size, con.length, "sin repetir módulos");
  assert.ok(!con.includes("gis-motor"), "no se relaciona consigo mismo");
});

test("test que importa dos módulos distintos es transversal y no cuenta como prueba de uno solo", () => {
  const r = {
    ...BASE,
    "lib/gis/nuevo_mapa.dart": reg("lib/gis/nuevo_mapa.dart", { externals: ["maplibre"], imports: ["lib/gis/pmtiles_delivery.dart"], declarations: ["NuevoMapaScreen"] }),
    "test/integracion_mapa_test.dart": reg("test/integracion_mapa_test.dart", { imports: ["lib/gis/nuevo_mapa.dart", "lib/sync/sync_engine.dart"] }),
  };
  const salida = analizar(r, ["lib/gis/nuevo_mapa.dart"]);
  const d = salida.find((x) => x.archivos.includes("lib/gis/nuevo_mapa.dart"));
  assert.ok(!d.pruebas.includes("test/integracion_mapa_test.dart"));
  assert.ok(d.pruebasTransversales.includes("test/integracion_mapa_test.dart"));
});

test("archivo de código modificado sin firma no desaparece: aparece en En análisis", () => {
  const r = { "lib/util/formato.dart": reg("lib/util/formato.dart", { declarations: ["Formato"] }) };
  const salida = analizarDesarrollos({ scan: escaneo(r), cambiados: ["lib/util/formato.dart"], nuevos: new Set(), conocimiento: K, nodos: NODOS });
  const enAnalisis = salida.find((d) => d.tipo === "en_analisis");
  assert.ok(enAnalisis.archivos.includes("lib/util/formato.dart"));
});

test("repositorio compartido que menciona una ruta de asset provincial no se oculta como provincial", () => {
  const r = {
    "lib/gis/gis_repo.dart": reg("lib/gis/gis_repo.dart", { externals: ["pmtiles"], declarations: ["GisRepo"], texto: "assets/maps/santa_fe_soil_polygons.pmtiles" }),
  };
  const [d] = analizar(r, ["lib/gis/gis_repo.dart"]);
  assert.equal(d.modulo, "gis-pmtiles");
});
