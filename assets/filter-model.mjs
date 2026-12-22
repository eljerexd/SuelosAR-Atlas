// Criterios de los indicadores de estado del mapa (filtro). Sin DOM: también corre en Node.
// Un filtro es null (sin filtro), { type: "status", key } (estado de implementación/estado del catálogo)
// o { type: "validation" } (validación pendiente, dimensión independiente de la implementación).

export const VALIDATED_LEVELS = ["funcional", "produccion"];

// Solo las funcionalidades cuentan en los indicadores. Herramientas y estructura no se filtran.
export function isFunctionality(node) {
  return (node?.kind || "funcionalidad") === "funcionalidad";
}

// Validación pendiente: algo construido (completo o parcial) sin validación funcional ni de producción.
// Lo no implementado queda fuera: todavía no hay nada que probar.
export function isValidationPending(node) {
  if (node?.implementation === "no_implementado") return false;
  return !VALIDATED_LEVELS.includes(node?.validation || "sin_dato");
}

// `leaf` e `inView` vienen de la vista del mapa (hoja y perteneciente a la vista de plataforma actual).
export function matchesFilter(node, filter, { leaf = true, inView = true } = {}) {
  if (!filter || !node || !leaf || !inView || !isFunctionality(node)) return false;
  if (filter.type === "status") return node.status === filter.key;
  if (filter.type === "validation") return isValidationPending(node);
  return false;
}
