import type { IDay } from "./Day";

export interface IRoutine {
  userId: string;
  name: string;
  days: string[] | IDay[];
  createdAt: Date;
  updatedAt: Date;
}

export interface DayAdjustment {
  summary: string;
  appliedAt: string;
  expiresAt: string;
}

// Tipo plano para el frontend
export interface RoutineData {
  _id: string;
  userId: string;
  couchId?: string;
  coachMessage?: string;
  assignmentSeenAt?: string;
  /** Código del enlace público (/r/:código) si la rutina está compartida. */
  shareCode?: string;
  /** Plan de inicio para principiantes (sin IA). Se guarda con la rutina para poder subir de etapa. */
  starterPlan?: boolean;
  /** Borrador de /generate sin IA (cupo de Groq agotado): rutina base por reglas, no gastó cuota. No se guarda. */
  aiFallback?: boolean;
  /** Etapa del plan de inicio (1-3); sin valor cuenta como la 1. */
  starterStage?: number;
  name: string;
  days: {
    _id: string;
    dayName: string;
    musclesWorked: string[];
    warmupOptions: string[];
    explanation: string;
    /** Ajuste de "solo por hoy" (ver /api/days/:id/adjust); el backend lo deshace al vencer. */
    adjustment?: DayAdjustment | null;
    exercises: {
      _id: string;
      name: string;
      muscleGroup: string[];
      sets: number;
      reps: number;
      repsUnit: "count" | "seconds";
      weightUnit: "kg" | "lb";
      weight: number;
      rest: string;
      tips: string[];
      completed: boolean;
      videos: { _id: string; url: string; isCurrent: boolean }[];
      notes?: string;
      circuitId?: string;
    }[];
  }[];
  createdAt: string;
  updatedAt: string;
}
