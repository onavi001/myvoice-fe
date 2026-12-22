import { Capacitor } from "@capacitor/core";

const FIRST_WORKOUT_REMINDER_ID = 1101;
export const FIRST_WORKOUT_REMINDER_HOUR = 18;

/** Mañana a las 18:00 en la hora del teléfono. */
export function tomorrowAtReminderHour(now = new Date()): Date {
  const at = new Date(now);
  at.setDate(at.getDate() + 1);
  at.setHours(FIRST_WORKOUT_REMINDER_HOUR, 0, 0, 0);
  return at;
}

/**
 * Un solo aviso para mañana: "tu Día 1 te espera". Pide permiso aquí, cuando la persona lo pidió.
 * Devuelve null si quedó programado o el motivo si no.
 */
export async function scheduleFirstWorkoutReminder(dayName: string, now = new Date()): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return "Los recordatorios solo funcionan en la app instalada.";
  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== "granted") return "Sin permiso de notificaciones no podemos avisarte.";
    await LocalNotifications.schedule({
      notifications: [
        {
          id: FIRST_WORKOUT_REMINDER_ID,
          title: "My Voice",
          body: `¿Listo para entrenar? Tu primer día (${dayName}) te espera.`,
          schedule: { at: tomorrowAtReminderHour(now), allowWhileIdle: true },
          isExactNotification: false,
        },
      ],
    });
    return null;
  } catch {
    return "No pudimos programar el recordatorio.";
  }
}
