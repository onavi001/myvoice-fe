import { Capacitor } from "@capacitor/core";

/**
 * Avisos para que quien acaba de registrarse empiece a entrenar y vuelva. `tomorrow` usa el mismo id que el aviso
 * de «Hoy no, recuérdamelo mañana» para que nunca lleguen los dos.
 */
export const NUDGE_IDS = { tomorrow: 1101, dayThree: 1102, streak: 1103 } as const;
const ALL_IDS = Object.values(NUDGE_IDS);

const NUDGE_HOUR = 18;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Ventana en la que se avisa: las dos primeras semanas de la cuenta (el embudo mide si vuelve la segunda). */
const WINDOW_DAYS = 14;
const STREAK_GAP_DAYS = 3;

export type PlannedNudge = { id: number; at: Date; body: string };
export type NudgePlan = { schedule: PlannedNudge[]; cancel: number[] };

type PlanInput = {
  now: Date;
  accountCreatedAt: Date;
  workoutDates: Date[];
  /** Primer día de la rutina actual, o null si aún no tiene rutina. */
  firstDay: { dayName: string; exerciseCount: number } | null;
};

/** `days` días después de `from`, a las 18:00 en la hora del teléfono. */
function daysLaterAtHour(from: Date, days: number): Date {
  const at = new Date(from);
  at.setDate(at.getDate() + days);
  at.setHours(NUDGE_HOUR, 0, 0, 0);
  return at;
}

const isValid = (d: Date) => Number.isFinite(d.getTime());

/** Qué avisos programar y cuáles cancelar. Pura: la usa el hook cada vez que cambian la rutina o los entrenos. */
export function planFirstWeekNudges({ now, accountCreatedAt, workoutDates, firstDay }: PlanInput): NudgePlan {
  if (!isValid(accountCreatedAt)) return { schedule: [], cancel: [] };
  const windowEnd = accountCreatedAt.getTime() + WINDOW_DAYS * DAY_MS;
  const future = (n: PlannedNudge) => n.at.getTime() > now.getTime() && n.at.getTime() <= windowEnd;
  const workouts = workoutDates.filter(isValid);

  if (workouts.length === 0) {
    if (!firstDay) return { schedule: [], cancel: [NUDGE_IDS.dayThree, NUDGE_IDS.streak] };
    const count = firstDay.exerciseCount;
    const schedule = [
      {
        id: NUDGE_IDS.tomorrow,
        at: daysLaterAtHour(accountCreatedAt, 1),
        body: `¿Listo para entrenar? Tu primer día (${firstDay.dayName}) te espera.`,
      },
      {
        id: NUDGE_IDS.dayThree,
        at: daysLaterAtHour(accountCreatedAt, 3),
        body: `Tu rutina te espera: empieza hoy con ${firstDay.dayName}, son ${count} ${count === 1 ? "ejercicio" : "ejercicios"}.`,
      },
    ].filter(future);
    // El de mañana no se cancela aunque ya no toque: puede haber uno de «Hoy no» programado con ese id.
    const cancel = [NUDGE_IDS.dayThree, NUDGE_IDS.streak].filter((id) => !schedule.some((n) => n.id === id));
    return { schedule, cancel };
  }

  const last = new Date(Math.max(...workouts.map((d) => d.getTime())));
  const streak = {
    id: NUDGE_IDS.streak,
    at: daysLaterAtHour(last, STREAK_GAP_DAYS),
    body: `Llevas ${STREAK_GAP_DAYS} días sin entrenar. Unos minutos hoy y sigues avanzando.`,
  };
  const schedule = future(streak) ? [streak] : [];
  return { schedule, cancel: ALL_IDS.filter((id) => !schedule.some((n) => n.id === id)) };
}

/** Aplica el plan en el teléfono. No pide permiso: si no lo hay, no hace nada. */
export async function applyFirstWeekNudges(plan: NudgePlan): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display !== "granted") return;
  if (plan.cancel.length > 0) {
    await LocalNotifications.cancel({ notifications: plan.cancel.map((id) => ({ id })) });
  }
  if (plan.schedule.length > 0) {
    await LocalNotifications.schedule({
      notifications: plan.schedule.map((n) => ({
        id: n.id,
        title: "My Voice",
        body: n.body,
        schedule: { at: n.at, allowWhileIdle: true },
        // Inexacta: una exacta abriría los ajustes de "Alarmas y recordatorios" de Android.
        isExactNotification: false,
      })),
    });
  }
}

/** Al cerrar sesión: los avisos son de la cuenta y no deben llegarle a quien entre después. */
export async function cancelFirstWeekNudges(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.cancel({ notifications: ALL_IDS.map((id) => ({ id })) });
}

/** Pide permiso de notificaciones (Android 13+ lo exige) cuando la persona empieza a entrenar. */
export async function requestNudgePermission(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const perm = await LocalNotifications.checkPermissions();
  if (perm.display === "prompt" || perm.display === "prompt-with-rationale") {
    await LocalNotifications.requestPermissions();
  }
}
