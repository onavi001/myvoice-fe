import type { ProgressData } from "../models/Progress";
import { personalRecordsSince, type PersonalRecordHit } from "./exerciseHistory";
import { localDateKey } from "./planStreak";

export type WeekStats = { trainedDays: number; exercisesDone: number };

export type WeeklySummary = {
  thisWeek: WeekStats;
  lastWeek: WeekStats;
  /** Récords de esta semana, uno por ejercicio. */
  records: PersonalRecordHit[];
  /** Días que quedan de esta semana, contando hoy (el domingo, 1). */
  daysLeft: number;
  /** Si nunca entrenó no hay nada que resumir. */
  hasHistory: boolean;
};

/** Lunes de la semana de `date`, a medianoche (hora del teléfono). */
function mondayOf(date: Date): Date {
  const daysSinceMonday = (date.getDay() + 6) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday);
}

function statsBetween(entries: ProgressData[], start: Date, end: Date): WeekStats {
  const inWeek = entries.filter((e) => {
    const t = new Date(e.date).getTime();
    return t >= start.getTime() && t < end.getTime();
  });
  return {
    trainedDays: new Set(inWeek.map((e) => localDateKey(new Date(e.date)))).size,
    exercisesDone: inWeek.length,
  };
}

/** Resumen de la semana (lunes a domingo) de todas las rutinas, comparado con la anterior. */
export function buildWeeklySummary(progress: ProgressData[], now = new Date()): WeeklySummary {
  const done = progress.filter((e) => e.completed && !Number.isNaN(new Date(e.date).getTime()));
  const thisMonday = mondayOf(now);
  const nextMonday = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() + 7);
  const lastMonday = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 7);
  return {
    thisWeek: statsBetween(done, thisMonday, nextMonday),
    lastWeek: statsBetween(done, lastMonday, thisMonday),
    records: personalRecordsSince(done, localDateKey(thisMonday)),
    daysLeft: 7 - ((now.getDay() + 6) % 7),
    hasHistory: done.length > 0,
  };
}

const dias = (n: number) => (n === 1 ? "día" : "días");

/** Frase que acompaña al resumen: compara con la semana pasada sin regañar. */
export function weeklySummaryMessage({ thisWeek, lastWeek, daysLeft }: WeeklySummary): string {
  const now = thisWeek.trainedDays;
  const before = lastWeek.trainedDays;
  if (now === 0) return "Aún no has entrenado esta semana. Cualquier día cuenta.";
  if (before === 0) return "¡Volviste a entrenar esta semana! Sigue así.";
  if (now > before) return `¡${now - before} ${dias(now - before)} más que la semana pasada! Vas mejorando.`;
  if (now === before) return "Igual que la semana pasada: mantienes el ritmo.";
  const left = daysLeft === 1 ? "Hoy todavía puedes sumar uno." : `Te quedan ${daysLeft} días para llegar.`;
  return `La semana pasada fueron ${before} ${dias(before)}. ${left}`;
}
