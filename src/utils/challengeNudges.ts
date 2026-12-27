import { Capacitor } from "@capacitor/core";
import type { ProgressData } from "../models/Progress";
import { challengeStatus, type Challenge } from "./challenge";
import type { NudgePlan, PlannedNudge } from "./firstWeekNudges";
import { localDateKey } from "./planStreak";

/**
 * Avisos del reto de 30 días: uno a los 2 días sin entrenar («llevas N de 12, hoy toca») y uno 3 días antes del
 * final si todavía se puede llegar. Ids aparte de los de firstWeekNudges (1101-1104).
 */
export const CHALLENGE_NUDGE_IDS = { pace: 1105, lastDays: 1106 } as const;
const ALL_IDS = Object.values(CHALLENGE_NUDGE_IDS);

const DEFAULT_TIME = { hour: 18, minute: 0 };
const PACE_GAP_DAYS = 2;
/** El aviso de los últimos días sale cuando quedan 4 (con ese): días 27 a 30. */
const LAST_DAYS_LEFT = 4;

type Time = { hour: number; minute: number };

type PlanInput = {
  now: Date;
  challenge: Challenge | null;
  progress: ProgressData[];
  /** Hora de los recordatorios que eligió la persona; sin ella, las 18:00. */
  time?: Time | null;
  /** Fechas de otros avisos de la app ya programados: esos días no sale el del reto (como mucho uno al día). */
  busyDays?: Date[];
};

function dayAt(base: Date, offsetDays: number, time: Time): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetDays, time.hour, time.minute, 0, 0);
}

/** Qué avisos del reto programar y cuáles cancelar. Pura: la usa el hook de avisos cada vez que cambian los datos. */
export function planChallengeNudges({ now, challenge, progress, time = null, busyDays = [] }: PlanInput): NudgePlan {
  const none = { schedule: [], cancel: [...ALL_IDS] };
  if (!challenge) return none;
  const status = challengeStatus(challenge, progress, now);
  // Terminado, completado o ya imposible: no se insiste.
  if (status.completed || status.ended || !status.reachable) return none;

  const hour = time ?? DEFAULT_TIME;
  const start = new Date(challenge.startedAt);
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const { goal, days, trainedCount: count } = status;
  const needed = goal - count;
  /** Días que quedan, contando el de esa fecha (sin entrenar todavía). */
  const daysLeftOn = (date: Date) => days - status.calendar.findIndex((d) => d.key === localDateKey(date));
  const busy = new Set(busyDays.map(localDateKey));
  const usable = (n: PlannedNudge) => {
    const left = daysLeftOn(n.at);
    return n.at.getTime() > now.getTime() && left <= days && left >= needed && !busy.has(localDateKey(n.at));
  };

  const lastTrained = [...status.calendar].reverse().find((d) => d.trained);
  const base = lastTrained ? new Date(`${lastTrained.key}T12:00:00`) : startDay;
  const paceAt = dayAt(base, PACE_GAP_DAYS, hour);
  const paceLeft = daysLeftOn(paceAt);
  const pace: PlannedNudge = {
    id: CHALLENGE_NUDGE_IDS.pace,
    at: paceAt,
    body:
      count === 0
        ? "Tu reto de 30 días te espera: el primer entreno es el que más cuenta. ¿Hoy?"
        : needed <= 3
          ? `¡Te faltan ${needed} para completar tu reto de 30 días! Quedan ${paceLeft} días.`
          : `Llevas ${count} de ${goal} en tu reto y quedan ${paceLeft} días: hoy toca entrenar.`,
  };

  const lastDaysAt = dayAt(startDay, days - LAST_DAYS_LEFT, hour);
  const lastDays: PlannedNudge = {
    id: CHALLENGE_NUDGE_IDS.lastDays,
    at: lastDaysAt,
    body: `Quedan ${LAST_DAYS_LEFT} días de tu reto y te faltan ${needed}: ¡todavía llegas!`,
  };

  const schedule: PlannedNudge[] = [];
  if (pace.at.getTime() > startDay.getTime() && usable(pace)) schedule.push(pace);
  if (usable(lastDays) && !schedule.some((n) => localDateKey(n.at) === localDateKey(lastDays.at))) {
    schedule.push(lastDays);
  }
  return { schedule, cancel: ALL_IDS.filter((id) => !schedule.some((n) => n.id === id)) };
}

/** Al cerrar sesión: los avisos son de la cuenta. */
export async function cancelChallengeNudges(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.cancel({ notifications: ALL_IDS.map((id) => ({ id })) });
}
