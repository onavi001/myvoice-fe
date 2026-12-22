import type { RoutineData } from "../models/Routine";

// Rutina generada sin cuenta que espera a guardarse. En sessionStorage: sobrevive a ir al login y volver,
// pero no queda en el teléfono. No contiene datos personales (solo ejercicios).
const KEY = "mv_trial_routine";

export function savePendingTrialRoutine(routine: RoutineData): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(routine));
  } catch {
    /* sin espacio: solo se pierde si sale de la pantalla */
  }
}

export function readPendingTrialRoutine(): RoutineData | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RoutineData;
    return parsed && Array.isArray(parsed.days) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingTrialRoutine(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nada que limpiar */
  }
}
