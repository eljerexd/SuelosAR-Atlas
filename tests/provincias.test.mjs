// Pruebas del reconocimiento semántico de integraciones provinciales.
// Todo con datos ficticios o con las dos líneas reales de San Luis copiadas como texto.
// No lee SuelosAR ni crea archivos en el repositorio.
import { test } from "node:test";
import assert from "node:assert/strict";
import { extraerMenciones, reconocerProvincias, camelDe } from "../assets/provincias-model.mjs";
import { construirHallazgos, aplicarDecision, recalcularDecisiones } from "../assets/monitor-model.mjs";

const SHA_OK = "4402f860ce9dbed576da5c2947764d451bdf951f31d8977066b4b38f3e023c67  ejemplo_norte_soil_polygons.pmtiles\n";

// Construye un escaneo ficticio con la misma forma que devuelve scanRepository.
function escaneo(archivos, { binarios = {} } = {}) {
  const files = {};
  const archivosProvinciales = [];
  for (const [path, { texto, size }] of Object.entries(archivos)) {
    const kind = path.endsWith(".dart") ? (path.startsWith("test/") ? "test" : "dart")
      : path === "pubspec.yaml" ? "pubspec" : path.endsWith(".md") ? "documento" : "otro";
    files[path] = { kind, sig: "1:1", menciones: extraerMenciones(path, texto) };
    if (/\.(pmtiles|sha256)$/.test(path)) archivosProvinciales.push({ path, size: size ?? texto.length });
  }
  for (const [path, size] of Object.entries(binarios)) archivosProvinciales.push({ path, size });
  return { scannedAt: "2026-12-17T00:00:00Z", code: { files }, archivosProvinciales, limits: [] };
}

const CONFIG = (slug) => `final ProvinceConfig ${camelDe(slug)} = ProvinceConfig(id: '${slug}', name: 'X');`;
const COBERTURA = (slug) => `static final MapCoverage ${camelDe(slug)} = MapCoverage(config: ProvinceConfig.${camelDe(slug)});`;
const ENTREGA = (Pascal) => `class ${Pascal}PmtilesDelivery extends PmtilesDelivery {}`;
const SERIES = (Pascal) => `class ${Pascal}SeriesRepository {}`;
const ASSETS = (slug) => `static const String gis = 'assets/maps/${slug}_soil_polygons.pmtiles';\nstatic const String gisVersion = 'assets/maps/${slug}_soil_polygons.pmtiles.sha256';`;

function completa() {
  return escaneo({
    "lib/gis/ejemplo_config.dart": { texto: CONFIG("ejemplo_norte") + "\n" + COBERTURA("ejemplo_norte") + "\n" + ENTREGA("EjemploNorte") + "\n" + SERIES("EjemploNorte") + "\n" + ASSETS("ejemplo_norte") },
    "lib/constants/asset_paths.dart": { texto: ASSETS("ejemplo_norte") },
    "pubspec.yaml": { texto: "flutter:\n  assets:\n    - assets/maps/ejemplo_norte_soil_polygons.pmtiles\n    - assets/maps/ejemplo_norte_soil_polygons.pmtiles.sha256\n" },
    "assets/maps/ejemplo_norte_soil_polygons.pmtiles.sha256": { texto: SHA_OK, size: 65 },
    "test/ejemplo_norte_test.dart": { texto: "const String provincia = 'ejemplo_norte';\nvoid main() { test('carga', () {}); }" },
    "docs/EJEMPLO.md": { texto: "# Ejemplo\nLa provincia `ejemplo_norte` usa su cartografía." },
  }, { binarios: { "assets/maps/ejemplo_norte_soil_polygons.pmtiles": 9000000 } });
}

function parcial() {
  return escaneo({
    "lib/constants/asset_paths.dart": { texto: ASSETS("san_luis_ficticia") },
    "pubspec.yaml": { texto: "    - assets/maps/san_luis_ficticia_soil_polygons.pmtiles\n    - assets/maps/san_luis_ficticia_soil_polygons.pmtiles.sha256\n" },
    "assets/maps/san_luis_ficticia_soil_polygons.pmtiles.sha256": { texto: SHA_OK.replace("ejemplo_norte", "san_luis_ficticia"), size: 66 },
  }, { binarios: { "assets/maps/san_luis_ficticia_soil_polygons.pmtiles": 13000000 } });
}

test("extraerMenciones: rutas, identificadores y verificación del SHA-256 por contenido", () => {
  const m = extraerMenciones("lib/constants/asset_paths.dart", ASSETS("san_luis"));
  assert.ok(m.rutas.includes("assets/maps/san_luis_soil_polygons.pmtiles"));
  assert.ok(m.rutas.includes("assets/maps/san_luis_soil_polygons.pmtiles.sha256"));
  assert.ok(m.literales.includes("san_luis") === false, "la ruta no es un literal de provincia suelto");
  assert.equal(extraerMenciones("a.pmtiles.sha256", "4402f860ce9dbed576da5c2947764d451bdf951f31d8977066b4b38f3e023c67  x\n").sha256, true);
  assert.equal(extraerMenciones("a.pmtiles.sha256", "no es un hash\n").sha256, false);
});

test("extraerMenciones: definiciones reales de cobertura, entrega y series", () => {
  const m = extraerMenciones("lib/gis/map_coverage.dart", "static final MapCoverage santaFe = MapCoverage(x);\nclass SantaFePmtilesDelivery {}\nclass SantaFeSeriesRepository {}");
  assert.deepEqual(m.definiciones.cobertura, ["santaFe"]);
  assert.deepEqual(m.definiciones.entrega, ["santaFe"]);
  assert.deepEqual(m.definiciones.series, ["santaFe"]);
});

test("provincia completa (ficticia): núcleo y opcionales presentes, estado sugerido PARCIAL, nodo nuevo", () => {
  const [p] = reconocerProvincias({ scan: completa(), nodos: [] });
  assert.equal(p.slug, "ejemplo_norte");
  assert.equal(p.confianza, "alta");
  assert.deepEqual(p.faltantes, []);
  assert.equal(p.estadoSugerido, "PARCIAL");
  assert.equal(p.propuesta.accion, "nuevo nodo");
  assert.equal(p.componentes.find((c) => c.rol === "integridad").encontrado, true);
  assert.equal(p.componentes.find((c) => c.rol === "documentacion").encontrado, true);
  assert.ok(p.desconocido.some((t) => /pruebas/i.test(t)), "aclara que las pruebas no se ejecutan");
});

test("provincia parcial (ficticia, como San Luis): faltan configuración, cobertura y pruebas; EN_DESARROLLO", () => {
  const [p] = reconocerProvincias({ scan: parcial(), nodos: [] });
  assert.equal(p.estadoSugerido, "EN_DESARROLLO");
  assert.deepEqual(p.faltantes.sort(), ["configuracion", "cobertura", "pruebas"].sort());
  assert.equal(p.componentes.find((c) => c.rol === "cartografia").encontrado, true);
  assert.equal(p.componentes.find((c) => c.rol === "integridad").encontrado, true);
  assert.equal(p.confianza, "baja", "sin configuración de provincia la identidad es débil");
});

test("coincidencia de nombre (serie «San Luis Beltrán») no crea una provincia", () => {
  const s = escaneo({
    "assets/data/soil_maps.json": { texto: JSON.stringify({ name: "San Luis Beltrán", province: "" }) },
    "docs/SERIES.md": { texto: "# Series\nLa serie San Luis Beltrán aparece en la carta." },
    "assets/maps/otros.geojson": { texto: "{\"SERIE3\":\"San Luis Beltran\"}" },
  });
  assert.deepEqual(reconocerProvincias({ scan: s, nodos: [] }), []);
});

test("checksum que no es un SHA-256 no cuenta como integridad", () => {
  const s = parcial();
  s.code.files["assets/maps/san_luis_ficticia_soil_polygons.pmtiles.sha256"].menciones.sha256 = false;
  const [p] = reconocerProvincias({ scan: s, nodos: [] });
  assert.equal(p.componentes.find((c) => c.rol === "integridad").encontrado, false);
});

test("PMTiles referenciado pero ausente no cuenta como cartografía", () => {
  const s = parcial();
  s.archivosProvinciales = s.archivosProvinciales.filter((a) => !a.path.endsWith(".pmtiles"));
  const [p] = reconocerProvincias({ scan: s, nodos: [] });
  assert.equal(p.componentes.find((c) => c.rol === "cartografia").encontrado, false);
});

test("provincia declarada con cartografía de otro nombre: sin estado sugerido ni propuesta", () => {
  const s = escaneo({
    "lib/gis/province_config.dart": { texto: CONFIG("ejemplo_norte") },
  }, {});
  const [p] = reconocerProvincias({ scan: s, nodos: [] });
  assert.equal(p.estadoSugerido, null);
  assert.equal(p.propuesta, null);
  assert.ok(p.desconocido[0].includes("no se puede asociar"));
});

test("propuestas sobre nodos existentes solo avanzan; nunca bajan un estado revisado", () => {
  const nodo = (status) => ({ id: "prov-x", title: "San Luis Ficticia", status, children: [] });
  const cat = (status) => ({ root: { id: "root", children: [{ id: "provincias", title: "03", children: [nodo(status)] }] } });
  const [pParcial] = reconocerProvincias({ scan: parcial(), nodos: [nodo("PARCIAL")] });
  assert.equal(pParcial.propuesta, null, "EN_DESARROLLO no baja un PARCIAL");
  const [pPend] = reconocerProvincias({ scan: parcial(), nodos: [nodo("PENDIENTE")] });
  assert.equal(pPend.propuesta.accion, "actualizar estado");
  assert.equal(pPend.propuesta.a, "EN_DESARROLLO");
  assert.ok(cat("PARCIAL"));
});

test("tecnología sin identificadores de provincia no se confunde con una provincia", () => {
  const s = escaneo({
    "lib/sync/motor_fake_sync_engine.dart": { texto: "class FakeSyncEngine { void run() {} }" },
  });
  assert.deepEqual(reconocerProvincias({ scan: s, nodos: [] }), []);
});

test("San Luis real: las dos líneas de asset_paths.dart y pubspec.yaml bastan como identidad", () => {
  const s = escaneo({
    "lib/constants/asset_paths.dart": { texto: "  static const String sanLuisGisPmTiles =\n      'assets/maps/san_luis_soil_polygons.pmtiles';\n  static const String sanLuisGisPmTilesVersion =\n      'assets/maps/san_luis_soil_polygons.pmtiles.sha256';" },
    "pubspec.yaml": { texto: "    - assets/maps/san_luis_soil_polygons.pmtiles\n    - assets/maps/san_luis_soil_polygons.pmtiles.sha256\n" },
    "assets/maps/san_luis_soil_polygons.pmtiles.sha256": { texto: "4402f860ce9dbed576da5c2947764d451bdf951f31d8977066b4b38f3e023c67\n", size: 65 },
  }, { binarios: { "assets/maps/san_luis_soil_polygons.pmtiles": 13189246 } });
  const [p] = reconocerProvincias({ scan: s, nodos: [] });
  assert.equal(p.slug, "san_luis");
  assert.equal(p.estadoSugerido, "EN_DESARROLLO");
  assert.deepEqual(p.faltantes.sort(), ["configuracion", "cobertura", "pruebas"].sort());
});

test("construirHallazgos agrega las provincias y las decisiones las conservan", () => {
  const scan = parcial();
  scan.repo = { branch: "beta", headSha: "abcdef1234" };
  scan.code.summary = {};
  const catalogo = { root: { id: "root", children: [] } };
  const h = construirHallazgos({ scan, prev: null, catalogo, decisiones: {} });
  assert.equal(h.integracionesProvinciales.length, 1);
  assert.equal(h.propuestas.some((p) => p.id === "prov:san_luis_ficticia"), true);
  const dec = aplicarDecision({}, "prov:san_luis_ficticia", "aceptar");
  const r = recalcularDecisiones(h, dec);
  const propuesta = r.propuestas.find((p) => p.id === "prov:san_luis_ficticia");
  assert.equal(propuesta.estado, "PROPUESTA");
  const descartada = recalcularDecisiones(h, aplicarDecision({}, "prov:san_luis_ficticia", "descartar"));
  assert.equal(descartada.propuestas.some((p) => p.id === "prov:san_luis_ficticia"), false);
});

test("la configuración que usa constantes asocia mapas cuyo nombre no lleva la provincia", () => {
  const dart = (texto, rel) => ({ kind: "dart", menciones: extraerMenciones(rel, texto) });
  const files = {
    "lib/constants/asset_paths.dart": dart("static const String gisPmTiles = 'assets/maps/soil_polygons.pmtiles';\n  static const String gisPmTilesVersion =\n      'assets/maps/soil_polygons.pmtiles.sha256';", "lib/constants/asset_paths.dart"),
    "lib/gis/province_config.dart": dart("static final a = ProvinceConfig(\n id: 'buenos_aires',\n pmtilesAsset: AssetPaths.gisPmTiles,\n pmtilesVersionAsset: AssetPaths.gisPmTilesVersion,\n);", "lib/gis/province_config.dart"),
    "lib/gis/otra_config.dart": dart("class OtraProvince {\n static const String id = 'san_luis';\n static final config = ProvinceConfig(\n id: id,\n);\n}", "lib/gis/otra_config.dart"),
  };
  const archivosProvinciales = [{ path: "assets/maps/soil_polygons.pmtiles", size: 9 }, { path: "assets/maps/soil_polygons.pmtiles.sha256", size: 9 }];
  const r = reconocerProvincias({ scan: { code: { files }, archivosProvinciales } });
  const ba = r.find((p) => p.slug === "buenos_aires");
  for (const rol of ["configuracion", "constantes", "cartografia", "integridad"]) assert.ok(ba.componentes.find((c) => c.rol === rol).encontrado, rol);
  assert.ok(ba.desconocido.some((t) => t.includes("excluido de Git")), "avisa que el hash no se revisó");
  assert.ok(r.find((p) => p.slug === "san_luis").componentes.find((c) => c.rol === "configuracion").encontrado);
});
