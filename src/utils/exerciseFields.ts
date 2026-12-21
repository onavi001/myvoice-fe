/** Descanso máximo que se acepta: 30 minutos. */
const MAX_REST_SECONDS = 30 * 60;

const toSeconds = (value: number) =>
  Number.isFinite(value) && value >= 0 && value <= MAX_REST_SECONDS ? Math.round(value) : null;

/**
 * Descanso en segundos a partir de lo que escribe el usuario o guardó la IA: "90", "90 s", "90 seg",
 * "1:30", "1 min", "1,5 minutos". Devuelve null si no se entiende (por ejemplo "1-2 min").
 */
export function parseRestSeconds(rest: unknown): number | null {
  if (typeof rest === "number") return toSeconds(rest);
  if (typeof rest !== "string") return null;
  const text = rest.trim().toLowerCase().replace(",", ".");

  const clock = /^(\d+):([0-5]\d)$/.exec(text);
  if (clock) return toSeconds(Number(clock[1]) * 60 + Number(clock[2]));

  const amount = /^(\d+(?:\.\d+)?)\s*(s|seg|segs|segundos?|m|min|mins|minutos?)?$/.exec(text);
  if (!amount) return null;
  const value = Number(amount[1]);
  const unit = amount[2] ?? "s";
  return toSeconds(unit.startsWith("m") ? value * 60 : value);
}

/** Descanso para mostrar: "90 s" si se entiende; si no, el texto tal cual. */
export function formatRest(rest: unknown): string {
  const seconds = parseRestSeconds(rest);
  return seconds === null ? String(rest ?? "") : `${seconds} s`;
}

/** Texto de un campo numérico mientras se edita: muestra el 0 y deja el campo vacío al borrarlo. */
export const numberFieldValue = (value: number | string | undefined | null) => (value == null ? "" : String(value));

/** Motivo por el que el temporizador no puede arrancar, o null si puede. */
export function timerStartError(exercise: { sets: unknown; reps: unknown; rest: unknown; repsUnit?: string }) {
  const sets = Number(exercise.sets);
  if (!Number.isInteger(sets) || sets <= 0) return "Indica cuántas series haces para usar el temporizador";
  const rest = parseRestSeconds(exercise.rest);
  if (rest === null || rest <= 0) return "Indica el descanso en segundos (por ejemplo 90) para usar el temporizador";
  if (exercise.repsUnit === "seconds") {
    const seconds = Number(exercise.reps);
    if (!Number.isFinite(seconds) || seconds <= 0) return "Indica cuántos segundos dura cada serie";
  }
  return null;
}

/** Resumen de una línea de lo que toca: "4 × 8 reps · 90 s · 60 kg" (sin descanso ni peso si no hay). */
export function formatExerciseSummary(exercise: {
  sets: unknown;
  reps: unknown;
  repsUnit?: string;
  rest?: unknown;
  weight?: unknown;
  weightUnit?: string;
}): string {
  const reps = exercise.repsUnit === "seconds" ? `${exercise.reps} s` : `${exercise.reps} reps`;
  const parts = [`${exercise.sets} × ${reps}`];
  const rest = formatRest(exercise.rest);
  if (rest.trim()) parts.push(rest);
  const weight = Number(exercise.weight);
  if (Number.isFinite(weight) && weight > 0) parts.push(`${weight} ${exercise.weightUnit || "kg"}`);
  return parts.join(" · ");
}
