import { apiClient } from "../utils/apiClient";

export type SharedExercise = {
  name: string;
  muscleGroup: string[];
  sets: number;
  reps: number;
  repsUnit: "count" | "seconds";
  rest: string;
  tips: string[];
  circuitId?: string;
};

/** Lo que ve quien abre el enlace: solo el plan, sin pesos, notas ni dueño. */
export type SharedRoutineData = {
  name: string;
  days: {
    dayName: string;
    musclesWorked: string[];
    warmupOptions: string[];
    explanation: string;
    exercises: SharedExercise[];
  }[];
};

export async function createRoutineShareLink(routineId: string): Promise<{ shareCode: string }> {
  return apiClient<{ shareCode: string }>(`/api/routines/${routineId}/share`, { method: "POST" });
}

/** Deja de compartir: el enlace anterior deja de funcionar. */
export async function removeRoutineShareLink(routineId: string): Promise<void> {
  await apiClient<{ shared: false }>(`/api/routines/${routineId}/share`, { method: "DELETE" });
}

export async function fetchSharedRoutine(code: string): Promise<SharedRoutineData> {
  return apiClient<SharedRoutineData>(`/api/shared-routines/${encodeURIComponent(code)}`);
}
