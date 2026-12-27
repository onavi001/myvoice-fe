import type { ProgressData } from "../models/Progress";
import { localDateKey } from "./planStreak";

/** «Ahora no» en la invitación al reto. Es de la cuenta: se borra al cerrar sesión (utils/accountStorage). */
export const CHALLENGE_INVITE_HIDDEN_KEY = "mv_challenge_invite_hidden_at";

/** Reto de 30 días: entrenar `goal` días distintos en `days` días desde que te apuntas (lo dice el servidor). */
export type Challenge = { startedAt: string; days: number; goal: number };

export type ChallengeDay = {
  key: string;
  dayNumber: number;
  trained: boolean;
  today: boolean;
  future: boolean;
};

export type ChallengeStatus = {
  /** 1 el día en que te apuntaste; pasa de `days` cuando el reto ya terminó. */
  dayNumber: number;
  days: number;
  goal: number;
  trainedCount: number;
  trainedToday: boolean;
  completed: boolean;
  ended: boolean;
  /** Si todavía se puede llegar a la meta entrenando cada día que queda. */
  reachable: boolean;
  calendar: ChallengeDay[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Días de calendario entre dos fechas locales (sin líos con el cambio de horario). */
function calendarDaysBetween(from: Date, to: Date): number {
  const a = startOfLocalDay(from);
  const b = startOfLocalDay(to);
  return Math.round(
    (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
      DAY_MS
  );
}

/**
 * Un día entrenado es una fecha local con algún ejercicio hecho, de cualquier rutina: cambiar de rutina a mitad
 * del reto no hace perder lo entrenado. Cuenta el día entero en que te apuntas.
 */
export function challengeStatus(challenge: Challenge, progress: ProgressData[], now = new Date()): ChallengeStatus {
  const start = startOfLocalDay(new Date(challenge.startedAt));
  const { days, goal } = challenge;
  const dayNumber = calendarDaysBetween(start, now) + 1;
  const todayKey = localDateKey(now);

  const trainedKeys = new Set<string>();
  for (const entry of progress) {
    if (entry.completed) trainedKeys.add(localDateKey(new Date(entry.date)));
  }

  const calendar: ChallengeDay[] = Array.from({ length: days }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const key = localDateKey(date);
    return { key, dayNumber: i + 1, trained: trainedKeys.has(key), today: key === todayKey, future: i + 1 > dayNumber };
  });

  const trainedCount = calendar.filter((day) => day.trained).length;
  const ended = dayNumber > days;
  const trainedToday = !ended && trainedKeys.has(todayKey);
  const daysAhead = ended ? 0 : days - dayNumber + (trainedToday ? 0 : 1);

  return {
    dayNumber,
    days,
    goal,
    trainedCount,
    trainedToday,
    completed: trainedCount >= goal,
    ended,
    reachable: trainedCount >= goal || goal - trainedCount <= daysAhead,
    calendar,
  };
}

export function challengeMessage(status: ChallengeStatus): string {
  const { trainedCount: count, goal, days } = status;
  if (status.completed) return `¡Reto completado! Entrenaste ${count} días en ${days}: eso ya es un hábito.`;
  if (status.ended) return `Tu reto terminó con ${count} de ${goal} días. Cada uno contó: ¿vamos por otro?`;
  if (!status.reachable) {
    return `Esta vez no llegas a ${goal}, pero cada entreno suma. Sigue o empieza de nuevo cuando quieras.`;
  }
  if (count === 0) return "Tu primer entreno del reto puede ser hoy.";
  const missing = goal - count;
  if (missing <= 3) return `¡Solo te ${missing === 1 ? "falta 1" : `faltan ${missing}`}!`;
  if (count >= Math.ceil(goal / 2)) return `¡Ya pasaste la mitad! Vas ${count} de ${goal}.`;
  return `Vas ${count} de ${goal}. Unas 3 veces por semana y llegas.`;
}
