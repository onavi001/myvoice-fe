import type { RoutineData } from "../models/Routine";

/** «Ahora no» esconde la propuesta de graduarse durante estos entrenos. */
export const GRADUATION_SNOOZE_SESSIONS = 3;

/** Unas 4 semanas del plan (4 vueltas), con un mínimo de 12 entrenos para los planes de 1-3 días. */
export function graduationThreshold(dayCount: number): number {
  return Math.max(12, 4 * dayCount);
}

export function isReadyToGraduate(routine: RoutineData, sessionsDone: number): boolean {
  if (!routine.starterPlan || routine.days.length === 0) return false;
  return sessionsDone >= graduationThreshold(routine.days.length);
}

/**
 * Va por id de rutina, como las rachas: no son datos de la cuenta que haya que borrar al cerrar sesión.
 * Guarda "done" si ya se graduó o el número de entrenos que llevaba al decir «Ahora no».
 */
const storageKey = (routineId: string) => `mv_starter_graduation_${routineId}`;
const GRADUATED = "done";

export function isGraduationHidden(routineId: string, sessionsDone: number): boolean {
  const raw = localStorage.getItem(storageKey(routineId));
  if (raw === null) return false;
  if (raw === GRADUATED) return true;
  const snoozedAt = Number(raw);
  return Number.isFinite(snoozedAt) && sessionsDone < snoozedAt + GRADUATION_SNOOZE_SESSIONS;
}

export function snoozeGraduation(routineId: string, sessionsDone: number): void {
  localStorage.setItem(storageKey(routineId), String(sessionsDone));
}

export function markGraduated(routineId: string): void {
  localStorage.setItem(storageKey(routineId), GRADUATED);
}

/** Lo que recibe Crear con IA al elegir «Personalizar con IA» (ver useRoutineAiForm). */
export function graduationAiPrefill(sessionsDone: number) {
  return {
    level: "intermedio" as const,
    notes: `Terminé el plan de inicio de My Voice (${sessionsDone} entrenos) y quiero seguir progresando.`,
  };
}
