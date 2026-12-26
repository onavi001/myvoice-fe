import type { RoutineData } from "../models/Routine";

/** Etapas a las que se puede subir: la 1 es el plan tal como se generó. */
export type StarterNextStage = 2 | 3;

export const STARTER_MAX_STAGE = 3;

export const STARTER_STAGE_COPY: Record<StarterNextStage, { title: string; changes: string[] }> = {
  2: {
    title: "Etapa 2: una serie más",
    changes: [
      "Una serie más en los ejercicios de fuerza (hasta 4).",
      "10 segundos más en los ejercicios por tiempo, como la plancha.",
    ],
  },
  3: {
    title: "Etapa 3: más repeticiones",
    changes: ["2 repeticiones más en los ejercicios de fuerza (hasta 20).", "5 minutos más de cardio."],
  },
};

/**
 * Entrenos completados que pide cada etapa: una vuelta al plan para la 2 y dos para la 3, con un mínimo de 3 y 6
 * para que un plan de 1-2 días no suba en la primera semana.
 */
export function sessionsNeededFor(stage: StarterNextStage, dayCount: number): number {
  return stage === 2 ? Math.max(3, dayCount) : Math.max(6, 2 * dayCount);
}

/** Etapa que se puede proponer ahora, o null si no es un plan de inicio, ya está al máximo o faltan entrenos. */
export function nextStarterStage(routine: RoutineData, sessionsDone: number): StarterNextStage | null {
  if (!routine.starterPlan || routine.days.length === 0) return null;
  const current = routine.starterStage ?? 1;
  if (current >= STARTER_MAX_STAGE) return null;
  const next = (current + 1) as StarterNextStage;
  return sessionsDone >= sessionsNeededFor(next, routine.days.length) ? next : null;
}

type Exercise = RoutineData["days"][number]["exercises"][number];

const STRENGTH_SETS_MAX = 4;
const STRENGTH_REPS_MAX = 20;
const TIMED_SECONDS_MAX = 60;
const CARDIO_SECONDS_MAX = 1800;

/**
 * Series y repeticiones de un ejercicio en la etapa nueva. Fuerza: repeticiones con 2 o más series. Por tiempo con
 * varias series (plancha, saltos): segundos por serie. Cardio: un solo bloque largo por tiempo.
 */
function progressExercise(exercise: Exercise, stage: StarterNextStage): { sets: number; reps: number } {
  const { sets, reps } = exercise;
  const timed = exercise.repsUnit === "seconds";
  if (sets >= 2 && !timed) {
    return stage === 2
      ? { sets: Math.max(sets, Math.min(STRENGTH_SETS_MAX, sets + 1)), reps }
      : { sets, reps: Math.max(reps, Math.min(STRENGTH_REPS_MAX, reps + 2)) };
  }
  if (sets >= 2 && timed && stage === 2) {
    return { sets, reps: Math.max(reps, Math.min(TIMED_SECONDS_MAX, reps + 10)) };
  }
  if (sets === 1 && timed && stage === 3) {
    return { sets, reps: Math.max(reps, Math.min(CARDIO_SECONDS_MAX, reps + 300)) };
  }
  return { sets, reps };
}

/**
 * Días para `PUT /api/routines/:id` al subir de etapa. Los ejercicios van solo con _id, series y repeticiones:
 * el servidor conserva lo demás (nombre, peso, marcas de hechos). Los datos del día van completos porque el
 * validador pone listas vacías a los que faltan.
 */
export function starterLevelUpDays(routine: RoutineData, stage: StarterNextStage) {
  return routine.days.map((day) => ({
    _id: day._id.toString(),
    dayName: day.dayName,
    musclesWorked: day.musclesWorked,
    warmupOptions: day.warmupOptions,
    explanation: day.explanation,
    exercises: day.exercises.map((exercise) => ({
      _id: exercise._id.toString(),
      ...progressExercise(exercise, stage),
    })),
  }));
}
