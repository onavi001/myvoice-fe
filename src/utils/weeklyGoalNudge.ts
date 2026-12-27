import { Capacitor } from "@capacitor/core";
import type { NudgePlan, PlannedNudge } from "./firstWeekNudges";
import { localDateKey } from "./planStreak";

/** Aviso de la meta semanal. Ids aparte de firstWeekNudges (1101-1104) y del reto (1105-1106). */
export const WEEKLY_GOAL_NUDGE_ID = 1107;

const DEFAULT_TIME = { hour: 18, minute: 0 };

type Time = { hour: number; minute: number };

type PlanInput = {
  now: Date;
  /** Días del plan hechos esta semana (los mismos que la tarjeta de la meta semanal). */
  done: number;
  /** Entrenos por semana del plan. */
  goal: number;
  /** Hora de los recordatorios que eligió la persona; sin ella, las 18:00. */
  time?: Time | null;
  /** Fechas de otros avisos ya programados: esos días no sale este (como mucho uno al día). */
  busyDays?: Date[];
};

function bodyFor(missing: number): string {
  if (missing === 1) return "Te falta 1 entreno para cumplir tu meta de la semana. ¡Hoy es el día!";
  if (missing === 2) return "Te faltan 2 entrenos para tu meta de la semana: hoy y mañana y la cumples.";
  return `Te faltan ${missing} entrenos para tu meta de la semana y quedan ${missing} días: ¡todavía llegas!`;
}

/**
 * Un aviso el último día en que todavía se puede cumplir la meta de la semana (lunes a domingo): el domingo si falta
 * uno, el sábado si faltan dos… No sale si ya se cumplió o ya no se llega: insistir entonces solo desanima.
 */
export function planWeeklyGoalNudge({ now, done, goal, time = null, busyDays = [] }: PlanInput): NudgePlan {
  const none: NudgePlan = { schedule: [], cancel: [WEEKLY_GOAL_NUDGE_ID] };
  const missing = goal - done;
  if (goal <= 0 || missing <= 0) return none;

  const hour = time ?? DEFAULT_TIME;
  // getDay: domingo = 0. Días hasta el domingo de esta semana.
  const toSunday = (7 - now.getDay()) % 7;
  const offset = toSunday - (missing - 1);
  if (offset < 0) return none;
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour.hour, hour.minute, 0, 0);
  if (at.getTime() <= now.getTime()) return none;
  if (busyDays.some((d) => localDateKey(d) === localDateKey(at))) return none;

  const nudge: PlannedNudge = { id: WEEKLY_GOAL_NUDGE_ID, at, body: bodyFor(missing) };
  return { schedule: [nudge], cancel: [] };
}

/** Al cerrar sesión: el aviso es de la cuenta. */
export async function cancelWeeklyGoalNudge(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.cancel({ notifications: [{ id: WEEKLY_GOAL_NUDGE_ID }] });
}
