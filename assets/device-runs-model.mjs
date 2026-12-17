// Modelo puro de las pruebas en dispositivo físico (Android, versión estable).
// Sin DOM ni dependencias: lo usan el generador de docs y las pruebas de Node.
// Regla central: una prueba solo cuenta para la versión estable. Cualquier resultado
// de la beta, de un emulador o de un paquete distinto se rechaza y no se mezcla.

export const STABLE_PACKAGE = "ar.com.suelosar";
export const RESULTS = ["PASS", "FAIL"];
// Quién observó el resultado: el usuario en su celular (valor por defecto) o el asistente por adb.
// Un resultado del asistente nunca se presenta como confirmación del usuario.
export const EXECUTORS = ["usuario", "asistente (adb)"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const RUN_ID_RE = /^PR-\d{3}$/;
const CHECK_ID_RE = /^PF-\d{3}$/;

export function validateDeviceRuns(data, manual) {
  const errors = [];
  const mvById = new Map((manual?.tasks || []).map((t) => [t.id, t]));

  if (data?.target?.channel !== "estable") errors.push('target.channel debe ser "estable".');
  if (data?.target?.platform !== "android-fisico") errors.push('target.platform debe ser "android-fisico".');
  if (data?.target?.packageId !== STABLE_PACKAGE) errors.push(`target.packageId debe ser "${STABLE_PACKAGE}".`);

  const checkIds = new Set();
  for (const c of data?.checks || []) {
    const where = c.id || "(sin id)";
    if (!CHECK_ID_RE.test(c.id || "")) errors.push(`${where}: el id debe tener la forma PF-001.`);
    if (checkIds.has(c.id)) errors.push(`${where}: id duplicado.`);
    checkIds.add(c.id);
    const mv = mvById.get(c.mvRef);
    if (!mv) errors.push(`${where}: mvRef "${c.mvRef}" no existe en las validaciones manuales.`);
    else if (mv.platform !== "android") errors.push(`${where}: mvRef ${c.mvRef} no es de Android.`);
    for (const key of ["title", "passCriteria", "failCriteria", "evidenceRequested"]) {
      if (!c[key] || !String(c[key]).trim()) errors.push(`${where}: falta el campo "${key}".`);
    }
    if (!Array.isArray(c.phoneSteps) || !c.phoneSteps.length) errors.push(`${where}: faltan los pasos para el celular.`);
  }

  const runIds = new Set();
  for (const r of data?.runs || []) {
    const where = r.id || "(sin id)";
    if (!RUN_ID_RE.test(r.id || "")) errors.push(`${where}: el id debe tener la forma PR-001.`);
    if (runIds.has(r.id)) errors.push(`${where}: id duplicado.`);
    runIds.add(r.id);
    if (!checkIds.has(r.checkId)) errors.push(`${where}: checkId "${r.checkId}" no existe.`);
    if (r.packageId !== STABLE_PACKAGE) {
      errors.push(`${where}: packageId "${r.packageId}" no es la versión estable (se espera "${STABLE_PACKAGE}"). Las pruebas de beta o de otro paquete no se registran aquí.`);
    }
    if (!r.versionName || !String(r.versionName).trim()) errors.push(`${where}: falta la versión exacta de la app (versionName).`);
    else if (/beta|hosted|qa/i.test(r.versionName)) errors.push(`${where}: la versión "${r.versionName}" parece beta o de QA; no es estable.`);
    if (r.versionCode === null || r.versionCode === undefined || r.versionCode === "") {
      if (!r.versionCodeNote || !String(r.versionCodeNote).trim()) {
        errors.push(`${where}: sin código de versión, hay que explicar por qué en versionCodeNote.`);
      }
    }
    if (r.deviceType !== "Android físico") errors.push(`${where}: deviceType debe ser "Android físico".`);
    if (!r.deviceModel || !String(r.deviceModel).trim()) errors.push(`${where}: falta el modelo del celular.`);
    if (!DATE_RE.test(r.executedAt || "")) errors.push(`${where}: executedAt debe tener la forma AAAA-MM-DD.`);
    if (!RESULTS.includes(r.result)) errors.push(`${where}: result debe ser PASS o FAIL.`);
    if (!Array.isArray(r.evidence) || !r.evidence.length) errors.push(`${where}: falta la evidencia (al menos una descripción o ruta).`);
    if (r.executedBy !== undefined && !EXECUTORS.includes(r.executedBy)) {
      errors.push(`${where}: executedBy debe ser "usuario" o "asistente (adb)".`);
    }
    if (r.executedBy === "asistente (adb)" && !(Array.isArray(r.evidence) && r.evidence.some((e) => /captura|\.png|pantalla|uiautomator|adb/i.test(e)))) {
      errors.push(`${where}: una prueba ejecutada por el asistente requiere evidencia con capturas o salida de adb.`);
    }
    if (r.result === "FAIL" && !(typeof r.observations === "string" && r.observations.trim())) {
      errors.push(`${where}: un FAIL requiere observaciones que describan el fallo.`);
    }
  }
  return errors;
}

// Último resultado registrado por verificación (por fecha y luego por id). Sin registros: null.
export function latestResults(data) {
  const out = new Map();
  for (const c of data?.checks || []) out.set(c.id, null);
  const sorted = [...(data?.runs || [])].sort((a, b) =>
    a.executedAt === b.executedAt ? String(a.id).localeCompare(String(b.id)) : String(a.executedAt).localeCompare(String(b.executedAt))
  );
  for (const r of sorted) if (out.has(r.checkId)) out.set(r.checkId, r);
  return out;
}

export function runCounts(data) {
  const counts = { total: 0, PASS: 0, FAIL: 0 };
  for (const r of data?.runs || []) {
    counts.total += 1;
    if (r.result === "PASS") counts.PASS += 1;
    if (r.result === "FAIL") counts.FAIL += 1;
  }
  return counts;
}
