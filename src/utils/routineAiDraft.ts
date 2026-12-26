import type { RoutineAIFormData } from "../components/routine/RoutineAIFormFields";
import { IDay } from "../models/Day";
import { IExercise } from "../models/Exercise";
import { RoutineData } from "../models/Routine";
import { mergeTrainingProfile, TrainingProfile } from "../models/TrainingProfile";

export type TrainingProfileFields = Pick<
  RoutineAIFormData,
  "biologicalSex" | "heightCm" | "weightKg" | "sessionDurationMin"
>;

/**
 * Campos del formulario que no vienen del perfil de entrenamiento. El nombre vacío significa
 * "automático" (ver `routineNameFor`).
 */
const DEFAULT_ROUTINE_SETTINGS: Omit<RoutineAIFormData, keyof TrainingProfileFields> = {
  level: "principiante",
  goal: "hipertrofia",
  days: 3,
  equipment: "gym",
  focus: "equilibrado",
  name: "",
  notes: "",
};

export const INITIAL_ROUTINE_AI_FORM: RoutineAIFormData = {
  biologicalSex: "masculino",
  heightCm: 170,
  weightKg: 70,
  sessionDurationMin: 60,
  ...DEFAULT_ROUTINE_SETTINGS,
};

export function profileFieldsFrom(saved: TrainingProfile | null | undefined): TrainingProfileFields {
  const merged = mergeTrainingProfile(saved);
  return {
    biologicalSex: merged.biologicalSex,
    heightCm: merged.heightCm,
    weightKg: merged.weightKg,
    sessionDurationMin: merged.sessionDurationMin,
  };
}

/** Formulario limpio conservando el perfil guardado. */
export function resetRoutineAiForm(saved: TrainingProfile | null | undefined): RoutineAIFormData {
  return { ...profileFieldsFrom(saved), ...DEFAULT_ROUTINE_SETTINGS };
}

export function sameProfileFields(a: TrainingProfileFields, b: TrainingProfileFields): boolean {
  return (
    a.biologicalSex === b.biologicalSex &&
    a.heightCm === b.heightCm &&
    a.weightKg === b.weightKg &&
    a.sessionDurationMin === b.sessionDurationMin
  );
}

/** Descanso por defecto, el mismo que usa el backend. */
const DEFAULT_REST_SECONDS = "60";

/** El descanso se guarda en segundos ("90"); el temporizador no arranca con texto como "1-2 min". */
const normalizeRest = (rest: unknown) => {
  const value = typeof rest === "string" || typeof rest === "number" ? String(rest).trim() : "";
  return /^\d+$/.test(value) ? String(Number(value)) : DEFAULT_REST_SECONDS;
};

const getDefaultExercise = (): Partial<IExercise> => ({
  name: "Ejercicio sin nombre",
  sets: 1,
  reps: 1,
  weight: 0,
  weightUnit: "kg",
  repsUnit: "count",
  rest: DEFAULT_REST_SECONDS,
  tips: [],
  muscleGroup: [],
  completed: false,
  videos: [],
});

/** Normaliza un día del borrador de IA antes de guardarlo (nombres vacíos, números inválidos, listas). */
export const validateAndAdjustDay = (day: RoutineData["days"][number]): Partial<IDay> => {
  return {
    dayName: day.dayName?.trim() || "Día sin nombre",
    explanation: day.explanation?.trim() || "",
    warmupOptions: Array.isArray(day.warmupOptions) ? day.warmupOptions : [],
    musclesWorked: Array.isArray(day.musclesWorked) ? day.musclesWorked : [],
    exercises:
      Array.isArray(day.exercises) && day.exercises.length > 0
        ? ((day.exercises as Partial<IExercise>[]).map((ex) => ({
            name: ex.name?.trim() || "Ejercicio sin nombre",
            sets: typeof ex.sets === "number" && ex.sets > 0 ? ex.sets : 1,
            reps: typeof ex.reps === "number" && ex.reps > 0 ? ex.reps : 1,
            weight: typeof ex.weight === "number" && ex.weight > 0 ? ex.weight : 0,
            weightUnit: ex.weightUnit === "kg" || ex.weightUnit === "lb" ? ex.weightUnit : "kg",
            repsUnit: ex.repsUnit === "count" || ex.repsUnit === "seconds" ? ex.repsUnit : "count",
            rest: normalizeRest(ex.rest),
            tips: Array.isArray(ex.tips) ? ex.tips.filter((tip) => typeof tip === "string" && tip.trim()) : [],
            muscleGroup: Array.isArray(ex.muscleGroup)
              ? ex.muscleGroup.filter((mg) => typeof mg === "string" && mg.trim())
              : [],
            completed: ex.completed ?? false,
            videos: Array.isArray(ex.videos) ? ex.videos : [],
            // Los ejercicios del mismo circuito comparten circuitId: sin él se guardaban como sueltos.
            ...(typeof ex.circuitId === "string" && ex.circuitId.trim() ? { circuitId: ex.circuitId.trim() } : {}),
          })) as IExercise[])
        : [getDefaultExercise() as IExercise],
  };
};
