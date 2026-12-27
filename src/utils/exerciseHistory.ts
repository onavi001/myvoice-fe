import type { IExercise } from "../models/Exercise";
import type { ProgressData } from "../models/Progress";
import { normalizeExerciseName } from "./exerciseSuggestions";
import { localDateKey } from "./planStreak";
import { weightInKg } from "./weightUnits";

/**
 * Progresión y récords a partir del historial de progreso. Los ejercicios se reconocen por el nombre (sin tildes
 * ni mayúsculas), no por el id: así el historial sigue al cambiar de rutina y no se mezcla cuando se reemplaza un
 * ejercicio, que conserva su id.
 */

/** Al llegar a estas reps se sube el peso y se vuelve a bajar de reps (doble progresión). */
const TOP_REPS = 12;
/** Con peso corporal, a partir de aquí se suma una serie en vez de reps. */
const BODYWEIGHT_TOP_REPS = 15;
/** En ejercicios por tiempo, a partir de aquí se suma una serie en vez de segundos. */
const TOP_SECONDS = 60;
const MAX_SETS = 5;
/** Sesiones iguales seguidas que cuentan como estancamiento. */
const STALL_SESSIONS = 3;
/** Días sin hacer el ejercicio a partir de los cuales se propone repetir la última sesión. */
const RESUME_AFTER_DAYS = 21;

export type ExerciseSession = {
  dateKey: string;
  date: Date;
  sets: number;
  reps: number;
  repsUnit: "count" | "seconds";
  weight: number;
  weightUnit: "kg" | "lb";
};

export type ProgressionTarget = { sets: number; reps: number; weight: number };

export type ProgressionSuggestion = {
  kind: "first" | "reps" | "weight" | "sets" | "time" | "stall" | "resume" | "variant";
  /** Una línea para la tarjeta cerrada. */
  summary: string;
  /** Qué se hizo la última vez. */
  last?: string;
  /** Por qué se propone esta meta. */
  reason: string;
  /** Meta que se puede aplicar al ejercicio; falta cuando la sugerencia no es un cambio de números. */
  target?: ProgressionTarget;
};

type ExerciseLike = Pick<Partial<IExercise>, "name" | "sets" | "reps" | "repsUnit" | "weight" | "weightUnit"> & {
  completed?: boolean;
};

const DAY_MS = 86_400_000;

const isSeconds = (unit: string | undefined) => unit === "seconds";

/** Orden de "mejor" serie: más peso, luego más reps, luego más series. */
function compareSessions(a: ExerciseSession, b: ExerciseSession): number {
  return weightInKg(a.weight, a.weightUnit) - weightInKg(b.weight, b.weightUnit) || a.reps - b.reps || a.sets - b.sets;
}

function toSession(entry: ProgressData): ExerciseSession {
  const date = new Date(entry.date);
  return {
    dateKey: localDateKey(date),
    date,
    sets: Number(entry.sets) || 0,
    reps: Number(entry.reps) || 0,
    repsUnit: isSeconds(entry.repsUnit) ? "seconds" : "count",
    weight: Number(entry.weight) || 0,
    weightUnit: entry.weightUnit === "lb" ? "lb" : "kg",
  };
}

/** Sesiones del ejercicio, la más reciente primero; de cada día queda la mejor entrada. */
export function exerciseSessions(progress: ProgressData[], exerciseName: string): ExerciseSession[] {
  const key = normalizeExerciseName(exerciseName);
  if (!key) return [];
  const byDay = new Map<string, ExerciseSession>();
  for (const entry of progress) {
    if (!entry.completed || normalizeExerciseName(entry.exerciseName ?? "") !== key) continue;
    const session = toSession(entry);
    if (Number.isNaN(session.date.getTime())) continue;
    const prev = byDay.get(session.dateKey);
    if (!prev || compareSessions(session, prev) > 0) byDay.set(session.dateKey, session);
  }
  return [...byDay.values()].sort((a, b) => b.date.getTime() - a.date.getTime());
}

export function formatWeight(weight: number, unit: string | undefined): string {
  const rounded = Math.round(weight * 100) / 100;
  return `${String(rounded).replace(".", ",")} ${unit === "lb" ? "lb" : "kg"}`;
}

function formatPrescription(sets: number, reps: number, repsUnit: string | undefined, weight: number, unit: string) {
  if (isSeconds(repsUnit)) return `${sets}×${reps} s`;
  return weight > 0 ? `${sets}×${reps} · ${formatWeight(weight, unit)}` : `${sets}×${reps}`;
}

function daysBetween(from: Date, to: Date): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const b = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((b - a) / DAY_MS);
}

function relativeDay(days: number): string {
  if (days <= 0) return "hoy";
  if (days === 1) return "ayer";
  if (days < 14) return `hace ${days} días`;
  return `hace ${Math.floor(days / 7)} semanas`;
}

/** Siguiente peso: saltos pequeños con pesos ligeros (mancuernas) y en libras saltos de placa. */
function nextWeight(weight: number, unit: "kg" | "lb"): number {
  const step = unit === "lb" ? (weight < 40 ? 2.5 : 5) : weight < 20 ? 1 : 2.5;
  return Math.round((weight + step) * 2) / 2;
}

function sameSession(a: ExerciseSession, b: ExerciseSession): boolean {
  return (
    a.sets === b.sets &&
    a.reps === b.reps &&
    Math.abs(weightInKg(a.weight, a.weightUnit) - weightInKg(b.weight, b.weightUnit)) < 0.01
  );
}

/** Siguiente paso a partir de una sesión, sin tener en cuenta estancamientos ni pausas. */
function nextStep(last: ExerciseSession): Pick<ProgressionSuggestion, "kind" | "reason" | "target"> {
  const { sets, reps, weight } = last;
  if (last.repsUnit === "seconds") {
    if (reps >= TOP_SECONDS && sets < MAX_SETS) {
      return {
        kind: "sets",
        reason: "Ya aguantas 1 minuto: suma una serie.",
        target: { sets: sets + 1, reps, weight },
      };
    }
    return { kind: "time", reason: "Suma 5 segundos por serie.", target: { sets, reps: reps + 5, weight } };
  }
  if (weight > 0) {
    if (reps >= TOP_REPS) {
      return {
        kind: "weight",
        reason: `Llegaste a ${reps} reps: toca subir peso y volver a menos reps.`,
        target: { sets, reps: Math.max(6, reps - 4), weight: nextWeight(weight, last.weightUnit) },
      };
    }
    return {
      kind: "reps",
      reason: `Suma 1 rep por serie; al llegar a ${TOP_REPS}, sube el peso.`,
      target: { sets, reps: reps + 1, weight },
    };
  }
  if (reps >= BODYWEIGHT_TOP_REPS) {
    if (sets < MAX_SETS) {
      return {
        kind: "sets",
        reason: `Ya haces ${reps} reps: suma una serie.`,
        target: { sets: sets + 1, reps, weight },
      };
    }
    return { kind: "variant", reason: "Prueba una variante más difícil o añade peso." };
  }
  return { kind: "reps", reason: "Suma 1 rep por serie.", target: { sets, reps: reps + 1, weight } };
}

function firstTimeReason(exercise: ExerciseLike): string {
  if (isSeconds(exercise.repsUnit)) return "Primera vez: mantén buena técnica todo el tiempo.";
  if ((Number(exercise.weight) || 0) > 0) return "Primera vez: elige un peso que te deje 1–2 reps de margen.";
  return "Primera vez: haz las reps con buena técnica.";
}

/**
 * Sugerencia de la próxima sesión según el historial. Mientras el ejercicio no está hecho se ignoran las entradas
 * de hoy (guardar cambios también crea una entrada, y la meta no debe subir solo por editar); cuando está hecho,
 * la sugerencia es para la próxima vez.
 */
export function suggestProgression(
  exercise: ExerciseLike,
  progress: ProgressData[],
  now: Date = new Date()
): ProgressionSuggestion | null {
  const sets = Number(exercise.sets) || 0;
  const reps = Number(exercise.reps) || 0;
  if (sets <= 0 || reps <= 0) return null;

  const todayKey = localDateKey(now);
  const done = Boolean(exercise.completed);
  const sessions = exerciseSessions(progress, exercise.name ?? "").filter((s) => done || s.dateKey !== todayKey);
  const last = sessions[0];
  if (!last || last.reps <= 0 || last.sets <= 0) {
    const reason = firstTimeReason(exercise);
    return { kind: "first", summary: reason, reason };
  }

  const days = daysBetween(last.date, now);
  const lastLabel = formatPrescription(last.sets, last.reps, last.repsUnit, last.weight, last.weightUnit);
  const lastText = days <= 0 ? `Hoy: ${lastLabel}` : `La última vez (${relativeDay(days)}): ${lastLabel}`;
  const prefix = done ? "Próxima vez" : "Meta de hoy";

  let step: Pick<ProgressionSuggestion, "kind" | "reason" | "target">;
  if (!done && days > RESUME_AFTER_DAYS) {
    step = {
      kind: "resume",
      reason: `Hace ${relativeDay(days).replace("hace ", "")} que no lo haces: repite lo último para retomar.`,
      target: { sets: last.sets, reps: last.reps, weight: last.weight },
    };
  } else {
    step = nextStep(last);
    const recent = sessions.slice(0, STALL_SESSIONS);
    if (step.target && recent.length === STALL_SESSIONS && recent.every((s) => sameSession(s, last))) {
      step = {
        ...step,
        kind: "stall",
        reason: `Llevas ${STALL_SESSIONS} sesiones con ${lastLabel}. Si ya te sale fácil, es momento de subir.`,
      };
    }
  }

  const summary = step.target
    ? `${prefix}: ${formatPrescription(step.target.sets, step.target.reps, last.repsUnit, step.target.weight, last.weightUnit)}`
    : `${prefix}: ${step.reason}`;
  return { ...step, summary, last: lastText };
}

export type PersonalRecordHit = {
  kind: "weight" | "reps" | "time";
  exerciseName: string;
  /** Nueva marca, lista para mostrar. */
  value: string;
  /** Marca anterior. */
  previous: string;
};

type RecordCandidate = Pick<
  ProgressData,
  "exerciseName" | "sets" | "reps" | "repsUnit" | "weight" | "weightUnit" | "date" | "completed"
>;

/** Compara una sesión con las anteriores del mismo ejercicio; null si no supera la mejor marca. */
function recordAgainst(
  session: ExerciseSession,
  earlier: ExerciseSession[],
  exerciseName: string
): PersonalRecordHit | null {
  if (session.reps <= 0) return null;
  if (session.repsUnit === "seconds") {
    const timed = earlier.filter((s) => s.repsUnit === "seconds");
    if (timed.length === 0) return null;
    const best = Math.max(...timed.map((s) => s.reps));
    return session.reps > best
      ? { kind: "time", exerciseName, value: `${session.reps} s`, previous: `${best} s` }
      : null;
  }

  const counted = earlier.filter((s) => s.repsUnit === "count");
  if (session.weight > 0) {
    const weighted = counted.filter((s) => s.weight > 0);
    if (weighted.length === 0) return null;
    const best = weighted.reduce((a, b) => (compareSessions(b, a) > 0 ? b : a));
    const kg = weightInKg(session.weight, session.weightUnit);
    const bestKg = weightInKg(best.weight, best.weightUnit);
    const value = `${formatWeight(session.weight, session.weightUnit)} × ${session.reps}`;
    if (kg > bestKg + 0.01) {
      return { kind: "weight", exerciseName, value, previous: formatWeight(best.weight, best.weightUnit) };
    }
    if (Math.abs(kg - bestKg) <= 0.01 && session.reps > best.reps) {
      return {
        kind: "reps",
        exerciseName,
        value,
        previous: `${formatWeight(best.weight, best.weightUnit)} × ${best.reps}`,
      };
    }
    return null;
  }

  const bodyweight = counted.filter((s) => s.weight <= 0);
  if (bodyweight.length === 0) return null;
  const best = Math.max(...bodyweight.map((s) => s.reps));
  return session.reps > best
    ? { kind: "reps", exerciseName, value: `${session.reps} reps`, previous: `${best} reps` }
    : null;
}

/**
 * ¿La entrada que se va a guardar es un récord? Solo cuenta lo de días anteriores: la primera vez no es récord y
 * otra entrada del mismo día (por ejemplo, al editar el peso) no debe quitarle el récord a la sesión.
 */
export function detectPersonalRecord(previous: ProgressData[], candidate: RecordCandidate): PersonalRecordHit | null {
  const session = toSession({ ...candidate, _id: "", userId: "" } as ProgressData);
  const earlier = exerciseSessions(previous, candidate.exerciseName).filter((s) => s.dateKey < session.dateKey);
  return recordAgainst(session, earlier, candidate.exerciseName);
}

/** Días en los que algún ejercicio superó su mejor marca anterior. */
export function countPersonalRecords(progress: ProgressData[]): number {
  const names = new Map<string, string>();
  for (const entry of progress) {
    const key = normalizeExerciseName(entry.exerciseName ?? "");
    if (key && !names.has(key)) names.set(key, entry.exerciseName);
  }
  let count = 0;
  for (const name of names.values()) {
    const sessions = exerciseSessions(progress, name).reverse();
    for (let i = 1; i < sessions.length; i++) {
      if (recordAgainst(sessions[i], sessions.slice(0, i), name)) count += 1;
    }
  }
  return count;
}

/**
 * Récords conseguidos desde `sinceKey` (fecha local AAAA-MM-DD), uno por ejercicio: el último de ese periodo. Cada
 * sesión se compara solo con las de días anteriores, como al marcar un ejercicio.
 */
export function personalRecordsSince(progress: ProgressData[], sinceKey: string): PersonalRecordHit[] {
  const names = new Map<string, string>();
  for (const entry of progress) {
    const key = normalizeExerciseName(entry.exerciseName ?? "");
    if (key && !names.has(key)) names.set(key, entry.exerciseName);
  }
  const hits: PersonalRecordHit[] = [];
  for (const name of names.values()) {
    const sessions = exerciseSessions(progress, name).reverse();
    let latest: PersonalRecordHit | null = null;
    for (let i = 1; i < sessions.length; i++) {
      if (sessions[i].dateKey < sinceKey) continue;
      latest = recordAgainst(sessions[i], sessions.slice(0, i), name) ?? latest;
    }
    if (latest) hits.push(latest);
  }
  return hits;
}
