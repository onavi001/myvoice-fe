import type { IDay } from "../models/Day";
import type { IExercise } from "../models/Exercise";
import { normalizeDayListFields } from "./listFieldInput";

/** Ejercicio en el formulario de rutina (crear/editar): agrega el estado de acordeón. */
export interface ExerciseFormData extends IExercise {
  isOpen: boolean;
}

/** Día en el formulario de rutina (crear/editar). */
export interface DayFormData extends IDay {
  isOpen: boolean;
  exercises: ExerciseFormData[];
}

export type RoutineFormErrors = { routineName?: string; days?: string[] };

/** Prefijo de los IDs locales que todavía no existen en el backend. */
const TEMP_ID_PREFIX = "temp";

export function createTempId(): string {
  return `${TEMP_ID_PREFIX}-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function createEmptyDay(dayNumber: number): DayFormData {
  return {
    _id: createTempId(),
    dayName: `Día ${dayNumber}`,
    musclesWorked: [],
    warmupOptions: [],
    explanation: "",
    exercises: [],
    isOpen: true,
  };
}

export function createEmptyExercise(): ExerciseFormData {
  return {
    _id: createTempId(),
    isOpen: true,
    name: "",
    sets: 3,
    reps: 10,
    muscleGroup: [],
    repsUnit: "count",
    weightUnit: "kg",
    weight: 0,
    tips: [],
    videos: [],
    completed: false,
    rest: "60",
    circuitId: "",
  };
}

/** Valida nombre de rutina, nombres de días y de ejercicios. Devuelve null si todo está bien. */
export function validateRoutineForm(routineName: string, days: DayFormData[]): RoutineFormErrors | null {
  const errors: RoutineFormErrors = {};
  if (!routineName) errors.routineName = "El nombre de la rutina es obligatorio";

  const dayErrors = days
    .map((day, i) => {
      if (!day.dayName) return `El nombre del Día ${i + 1} es obligatorio`;
      if (day.exercises.some((ex) => !ex.name)) return `Todos los ejercicios del Día ${i + 1} deben tener un nombre`;
      return "";
    })
    .filter(Boolean);
  if (dayErrors.length) errors.days = dayErrors;

  return Object.keys(errors).length ? errors : null;
}

/** Prepara los días para la API: quita IDs temporales y el estado de UI, y normaliza listas. */
export function toRoutineApiDays(days: DayFormData[]) {
  return days.map((day) => {
    const apiDay: Partial<DayFormData> = { ...day };
    delete apiDay.isOpen;
    if (apiDay._id?.startsWith(TEMP_ID_PREFIX)) delete apiDay._id;
    return normalizeDayListFields({
      ...apiDay,
      exercises: day.exercises.map((exercise) => {
        const apiExercise: Partial<ExerciseFormData> = { ...exercise };
        delete apiExercise.isOpen;
        if (apiExercise._id?.startsWith(TEMP_ID_PREFIX)) delete apiExercise._id;
        return apiExercise;
      }),
    });
  });
}

export function groupExercisesByCircuit(exercises: ExerciseFormData[]) {
  const circuits: Record<string, ExerciseFormData[]> = {};
  const standalone: ExerciseFormData[] = [];
  for (const ex of exercises) {
    if (ex.circuitId) {
      (circuits[ex.circuitId] ??= []).push(ex);
    } else {
      standalone.push(ex);
    }
  }
  return { circuits, standalone };
}

export function circuitIdsOf(day: DayFormData | undefined): string[] {
  return Array.from(new Set((day?.exercises ?? []).map((ex) => ex.circuitId).filter((id): id is string => !!id)));
}
