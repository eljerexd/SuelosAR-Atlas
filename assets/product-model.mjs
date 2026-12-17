// Modelo de datos de los paneles de producto de Atlas: indicadores, centro de problemas,
// funcionalidades pendientes, verificaciones manuales e historial. Sin DOM: puede probarse en Node.
// Todo lo que se muestra se calcula desde el catálogo y desde los archivos de datos; no hay cifras escritas a mano.

export const PLATFORM_FILTERS = [
  { key: "todas", label: "Todas" },
  { key: "android", label: "Android" },
  { key: "windows", label: "Windows" },
  { key: "shared", label: "Compartido" },
  { key: "navegador", label: "Navegador" },
];

export function walkNodes(root, out = [], parentPath = []) {
  out.push({ node: root, path: parentPath });
  for (const child of root.children || []) walkNodes(child, out, [...parentPath, root.title]);
  return out;
}

export function isFunctionality(node) {
  return !(node.children && node.children.length) && (node.kind || "funcionalidad") === "funcionalidad";
}

export function functionalities(catalog) {
  return walkNodes(catalog.root)
    .filter(({ node }) => isFunctionality(node))
    .map(({ node, path }) => ({ ...node, path }));
}

function countBy(items, getKey) {
  return items.reduce((acc, item) => {
    const k = getKey(item) ?? "sin_dato";
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
}

// Funcionalidades marcadas «funcional» sin fuente explícita (misma regla que el validador del catálogo).
export function catalogWarnings(catalog) {
  return functionalities(catalog)
    .filter((n) => n.validation === "funcional" && !n.validationEvidence?.userConfirmation?.confirmed && !n.validationEvidence?.localQa)
    .map((n) => ({ id: n.id, title: n.title, path: n.path }));
}

// Funcionalidades sin implementación completa: no implementadas y parciales, con lo que falta.
export function pendingFunctionalities(catalog) {
  return functionalities(catalog)
    .filter((n) => n.implementation !== "completa")
    .map((n) => ({
      id: n.id,
      title: n.title,
      implementation: n.implementation,
      validation: n.validation,
      path: n.path,
      missing: n.implementationNote || (n.pending || [])[0] || "Sin nota de lo que falta.",
    }))
    .sort((a, b) => (a.implementation === b.implementation ? a.title.localeCompare(b.title, "es") : a.implementation === "no_implementado" ? -1 : 1));
}

export function manualCounts(manual) {
  const tasks = manual?.tasks || [];
  return {
    total: tasks.length,
    pendiente: tasks.filter((t) => t.status === "pendiente").length,
    aprobada: tasks.filter((t) => t.status === "aprobada").length,
    fallida: tasks.filter((t) => t.status === "fallida").length,
    no_realizada: tasks.filter((t) => t.status === "no_realizada").length,
  };
}

// Centro de problemas: problemas curados + calculados (advertencias del catálogo y funcionalidades no implementadas).
export function problemCenter({ catalog, manual, problems }) {
  const nodeTitle = new Map(walkNodes(catalog.root).map(({ node }) => [node.id, node.title]));
  const curated = (problems?.problems || []).map((p) => ({
    id: p.id,
    title: p.title,
    severity: p.severity,
    state: p.state,
    nodeId: p.nodeId,
    nodeTitle: p.nodeId ? nodeTitle.get(p.nodeId) || p.nodeId : "Herramienta de Atlas",
    platform: p.platform,
    evidence: p.evidence || [],
    nextStep: p.nextStep,
    manualTaskIds: p.manualTaskIds || [],
    origin: "curado",
  }));
  const computed = catalogWarnings(catalog).map((w) => ({
    id: `W-${w.id}`,
    title: `«${w.title}»: validación «funcional» sin fuente registrada`,
    severity: "baja",
    state: "abierto",
    nodeId: w.id,
    nodeTitle: w.title,
    platform: "shared",
    evidence: ["Validador del catálogo (advertencia)."],
    nextStep: "Registrar la fuente de la validación en validationEvidence o bajar el valor a «automatizadas».",
    manualTaskIds: [],
    origin: "calculado",
  }));
  const severityOrder = { alta: 0, media: 1, baja: 2 };
  const items = [...curated, ...computed].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || a.id.localeCompare(b.id));
  return { items, counts: countBy(items, (i) => i.severity), states: countBy(items, (i) => i.state) };
}

export function filterByPlatform(items, platform) {
  if (!platform || platform === "todas") return items;
  return items.filter((i) => i.platform === platform);
}

export function filterManual(tasks, { platform = "todas", status = "todas" } = {}) {
  return (tasks || []).filter(
    (t) => (platform === "todas" || t.platform === platform) && (status === "todas" || t.status === status)
  );
}

// Historial ordenado por fecha, de la más reciente a la más antigua. Las entradas sin fecha van al final.
export function historyEntries(history) {
  return [...(history?.entries || [])].sort((a, b) => {
    if (a.date && b.date) return a.date < b.date ? 1 : a.date > b.date ? -1 : a.id.localeCompare(b.id);
    if (a.date) return -1;
    if (b.date) return 1;
    return a.id.localeCompare(b.id);
  });
}

// Indicadores del panel. Cada cifra sale de los datos; las etiquetas vienen del catálogo.
export function dashboard({ catalog, manual, problems, history, repo }) {
  const funcs = functionalities(catalog);
  const center = problemCenter({ catalog, manual, problems });
  const mc = manualCounts(manual);
  return {
    functionalities: funcs.length,
    nodes: walkNodes(catalog.root).length,
    implementation: countBy(funcs, (n) => n.implementation),
    validation: countBy(funcs, (n) => n.validation),
    scope: countBy(funcs, (n) => n.platforms?.scope),
    manual: mc,
    manualByPlatform: countBy((manual?.tasks || []).filter((t) => t.status === "pendiente"), (t) => t.platform),
    problems: { total: center.items.length, bySeverity: center.counts, byState: center.states },
    catalogWarnings: catalogWarnings(catalog).length,
    repoGeneratedAt: repo?.generatedAt || null,
    lastVerification: history?.lastAtlasVerification || null,
  };
}
