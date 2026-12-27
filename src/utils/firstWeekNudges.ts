import { Capacitor } from "@capacitor/core";

/**
 * Avisos para que quien acaba de registrarse empiece a entrenar (sus dos primeras semanas) y para que cualquiera
 * que deje de entrenar vuelva (a los 3 y a los 7 días del último entreno, una vez por pausa). `tomorrow` usa el
 * mismo id que el aviso de «Hoy no, recuérdamelo mañana» para que nunca lleguen los dos.
 */
export const NUDGE_IDS = { tomorrow: 1101, dayThree: 1102, streak: 1103, comeback: 1104 } as const;
const ALL_IDS = Object.values(NUDGE_IDS);

const NUDGE_HOUR = 18;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Ventana de los avisos para empezar: las dos primeras semanas de la cuenta (el embudo mide si vuelve la segunda). */
const WINDOW_DAYS = 14;
const STREAK_GAP_DAYS = 3;
const COMEBACK_GAP_DAYS = 7;

export type PlannedNudge = { id: number; at: Date; body: string };
export type NudgePlan = { schedule: PlannedNudge[]; cancel: number[] };

type PlanInput = {
  now: Date;
  accountCreatedAt: Date;
  workoutDates: Date[];
  /** Primer día de la rutina actual, o null si aún no tiene rutina. */
  firstDay: { dayName: string; exerciseCount: number } | null;
  /** Día que toca ahora, para nombrarlo en los avisos de volver. */
  nextDay?: { dayName: string; exerciseCount: number } | null;
  /** Hora de los recordatorios que eligió la persona; sin ella, las 18:00. */
  time?: { hour: number; minute: number } | null;
};

type Time = { hour: number; minute: number };

/** `days` días después de `from`, a la hora indicada en la hora del teléfono. */
function daysLaterAt(from: Date, days: number, time: Time): Date {
  const at = new Date(from);
  at.setDate(at.getDate() + days);
  at.setHours(time.hour, time.minute, 0, 0);
  return at;
}

const exercises = (count: number) => `${count} ${count === 1 ? "ejercicio" : "ejercicios"}`;

const isValid = (d: Date) => Number.isFinite(d.getTime());

/** Qué avisos programar y cuáles cancelar. Pura: la usa el hook cada vez que cambian la rutina o los entrenos. */
export function planFirstWeekNudges({
  now,
  accountCreatedAt,
  workoutDates,
  firstDay,
  nextDay = null,
  time = null,
}: PlanInput): NudgePlan {
  if (!isValid(accountCreatedAt)) return { schedule: [], cancel: [] };
  const hour: Time = time ?? { hour: NUDGE_HOUR, minute: 0 };
  const daysLaterAtHour = (from: Date, days: number) => daysLaterAt(from, days, hour);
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
        body: `Tu rutina te espera: empieza hoy con ${firstDay.dayName}, son ${exercises(count)}.`,
      },
    ].filter(future);
    // El de mañana no se cancela aunque ya no toque: puede haber uno de «Hoy no» programado con ese id.
    const cancel = [NUDGE_IDS.dayThree, NUDGE_IDS.streak, NUDGE_IDS.comeback].filter(
      (id) => !schedule.some((n) => n.id === id)
    );
    return { schedule, cancel };
  }

  // Volver a entrenar: sin ventana, pero cada aviso sale una sola vez por pausa (cuentan desde el último entreno).
  const last = new Date(Math.max(...workouts.map((d) => d.getTime())));
  const schedule = [
    {
      id: NUDGE_IDS.streak,
      at: daysLaterAtHour(last, STREAK_GAP_DAYS),
      body: nextDay
        ? `Tu ${nextDay.dayName} te espera: ${exercises(nextDay.exerciseCount)}. Unos minutos hoy y sigues avanzando.`
        : `Llevas ${STREAK_GAP_DAYS} días sin entrenar. Unos minutos hoy y sigues avanzando.`,
    },
    {
      id: NUDGE_IDS.comeback,
      at: daysLaterAtHour(last, COMEBACK_GAP_DAYS),
      body: `Retomar también cuenta. Hoy basta con medio entreno${nextDay ? ` de ${nextDay.dayName}` : ""}: lo importante es volver.`,
    },
  ].filter((n) => n.at.getTime() > now.getTime());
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
