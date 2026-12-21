import { EXERCISE_CATALOG, type CatalogExercise } from "../data/exerciseCatalog";
import type { ExerciseFormData } from "./routineFormData";
import { createEmptyExercise } from "./routineFormData";
import { formatListField } from "./listFieldInput";

export type ExerciseSuggestion = CatalogExercise & {
  /** "history": el usuario ya lo tiene en alguna rutina (con sus valores). */
  source: "history" | "catalog";
};

/** Minúsculas, sin tildes y con espacios simples, para comparar lo que se escribe con los nombres. */
export function normalizeExerciseName(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** "sentadillas" también encuentra "sentadilla". */
const queryTokens = (query: string) =>
  normalizeExerciseName(query)
    .split(" ")
    .filter(Boolean)
    .map((token) => (token.length > 3 && token.endsWith("s") ? token.slice(0, -1) : token));

const MIN_QUERY_LENGTH = 2;
const DEFAULT_LIMIT = 6;

/**
 * Sugerencias para lo que se lleva escrito: primero los ejercicios que el usuario ya usa,
 * luego el catálogo; dentro de cada grupo, los que empiezan por lo escrito.
 */
export function searchExercises(
  query: string,
  history: ExerciseSuggestion[],
  limit = DEFAULT_LIMIT
): ExerciseSuggestion[] {
  const tokens = queryTokens(query);
  if (normalizeExerciseName(query).length < MIN_QUERY_LENGTH || tokens.length === 0) return [];

  const seen = new Set<string>();
  const candidates: ExerciseSuggestion[] = [];
  for (const item of [...history, ...EXERCISE_CATALOG.map((e) => ({ ...e, source: "catalog" as const }))]) {
    const key = normalizeExerciseName(item.name);
    if (seen.has(key)) continue;
    seen.add(key);
    // Cada palabra escrita debe ser el comienzo de una palabra del nombre ("press ban" → "Press de banca").
    const words = key.split(" ");
    if (tokens.every((token) => words.some((word) => word.startsWith(token)))) candidates.push(item);
  }

  const first = tokens[0];
  const rank = (item: ExerciseSuggestion) =>
    (item.source === "history" ? 0 : 2) + (normalizeExerciseName(item.name).startsWith(first) ? 0 : 1);
  return candidates
    .map((item, order) => ({ item, order }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.order - b.order)
    .slice(0, limit)
    .map(({ item }) => item);
}

/** La sugerencia cuyo nombre es exactamente lo escrito (sin tener en cuenta tildes ni mayúsculas). */
export function findExactExercise(name: string, history: ExerciseSuggestion[]): ExerciseSuggestion | null {
  const key = normalizeExerciseName(name);
  if (!key) return null;
  return (
    history.find((item) => normalizeExerciseName(item.name) === key) ??
    EXERCISE_CATALOG.map((e) => ({ ...e, source: "catalog" as const })).find(
      (item) => normalizeExerciseName(item.name) === key
    ) ??
    null
  );
}

export const AUTOFILL_FIELDS = ["sets", "reps", "repsUnit", "rest", "muscleGroup", "tips"] as const;
export type AutofillField = (typeof AUTOFILL_FIELDS)[number];
/** Valor de cada campo tal como se manda a `onChange` (las listas, separadas por comas). */
export type AutofillValues = Partial<Record<AutofillField, string | number>>;

const formValue = (exercise: Pick<ExerciseFormData, AutofillField>, field: AutofillField): string | number => {
  const value = exercise[field];
  return Array.isArray(value) ? formatListField(value) : value;
};

/**
 * Qué campos rellenar con la sugerencia: solo los que siguen con el valor de un ejercicio nuevo
 * o con lo que puso una sugerencia anterior. Lo que el usuario cambió a mano no se toca.
 */
export function autofillChanges(
  current: Pick<ExerciseFormData, AutofillField>,
  suggestion: CatalogExercise,
  previouslyFilled: AutofillValues = {}
): AutofillValues {
  const empty = createEmptyExercise();
  const changes: AutofillValues = {};
  for (const field of AUTOFILL_FIELDS) {
    const now = formValue(current, field);
    const untouched = now === formValue(empty, field) || (field in previouslyFilled && now === previouslyFilled[field]);
    const next = formValue(suggestion, field);
    if (untouched && now !== next) changes[field] = next;
  }
  return changes;
}
