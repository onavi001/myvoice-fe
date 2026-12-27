import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";

const REMINDER_ENABLED_KEY = "mv_reminders_enabled";
const REMINDER_HOUR_KEY = "mv_reminders_hour";
const REMINDER_MINUTE_KEY = "mv_reminders_minute";
const REMINDER_IDS = [1001, 1002, 1003] as const;

// `weekday` sigue a Capacitor: domingo = 1, lunes = 2... sábado = 7.
const WEEKDAY_NOTIFICATIONS: { id: number; weekday: number; title: string }[] = [
  { id: 1001, weekday: 2, title: "Lunes — toca entrenar" },
  { id: 1002, weekday: 4, title: "Miércoles — toca entrenar" },
  { id: 1003, weekday: 6, title: "Viernes — toca entrenar" },
];

function readBool(key: string, fallback: boolean) {
  const v = localStorage.getItem(key);
  if (v === null) return fallback;
  return v === "true";
}

function readInt(key: string, fallback: number, max: number) {
  const raw = localStorage.getItem(key);
  const value = raw === null || raw.trim() === "" ? NaN : Number(raw);
  return Number.isInteger(value) && value >= 0 && value <= max ? value : fallback;
}

/** Hora de los recordatorios si la persona los activó; si no, null. Otros avisos la usan para no sonar a otra hora. */
export function chosenReminderTime(): { hour: number; minute: number } | null {
  if (!readBool(REMINDER_ENABLED_KEY, false)) return null;
  return { hour: readInt(REMINDER_HOUR_KEY, 18, 23), minute: readInt(REMINDER_MINUTE_KEY, 0, 59) };
}

const cancelReminders = async () => {
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  await LocalNotifications.cancel({ notifications: REMINDER_IDS.map((id) => ({ id })) });
};

/**
 * Programa los avisos con `on` (lunes, miércoles y viernes a la hora elegida) para que se repitan cada semana;
 * con `at` sonaban una sola vez. Devuelve null si quedaron programados o el motivo si no.
 */
async function scheduleWeekly(hour: number, minute: number, askPermission: boolean): Promise<string | null> {
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const perm = askPermission
    ? await LocalNotifications.requestPermissions()
    : await LocalNotifications.checkPermissions();
  if (perm.display !== "granted") return "Permiso de notificaciones denegado.";

  await cancelReminders();
  await LocalNotifications.schedule({
    notifications: WEEKDAY_NOTIFICATIONS.map((w) => ({
      id: w.id,
      title: "My Voice",
      body: w.title,
      schedule: { on: { weekday: w.weekday, hour, minute }, allowWhileIdle: true },
      // Exacta (el valor por defecto desde el plugin 8.3) abriría los ajustes de "Alarmas y recordatorios" de
      // Android al activar los recordatorios. Unos minutos de margen no importan para un recordatorio.
      isExactNotification: false,
    })),
  });
  return null;
}

export function useWorkoutReminders() {
  const [enabled, setEnabled] = useState(() => readBool(REMINDER_ENABLED_KEY, false));
  const [hour, setHour] = useState(() => readInt(REMINDER_HOUR_KEY, 18, 23));
  const [minute, setMinute] = useState(() => readInt(REMINDER_MINUTE_KEY, 0, 59));
  const [native, setNative] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const initial = useRef({ enabled, hour, minute });

  useEffect(() => {
    setNative(Capacitor.isNativePlatform());
  }, []);

  // Al abrir la app se reprograman los avisos activos: así se reemplazan los de una sola vez que guardaban
  // versiones anteriores. Sin permiso no se pregunta aquí; el usuario lo hace desde el interruptor.
  useEffect(() => {
    const { enabled: wasEnabled, hour: h, minute: m } = initial.current;
    if (!wasEnabled || !Capacitor.isNativePlatform()) return;
    scheduleWeekly(h, m, false).catch(() => {
      /* Se reintenta la próxima vez que se abra la app o cambie la hora. */
    });
  }, []);

  const saveEnabled = (next: boolean) => {
    setEnabled(next);
    localStorage.setItem(REMINDER_ENABLED_KEY, String(next));
  };

  const scheduleReminders = useCallback(async (h: number, m: number) => {
    if (!Capacitor.isNativePlatform()) {
      setStatus("Recordatorios solo en la app instalada (Android/iOS).");
      return true;
    }
    try {
      const problem = await scheduleWeekly(h, m, true);
      setStatus(problem ?? "Recordatorios activos: Lun, Mié y Vie.");
      return problem === null;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Error al programar recordatorios");
      return false;
    }
  }, []);

  const toggleEnabled = useCallback(
    async (next: boolean) => {
      saveEnabled(next);
      if (next) {
        // Si no se pudieron programar, el interruptor no debe quedar encendido sin avisos.
        if (!(await scheduleReminders(hour, minute))) saveEnabled(false);
        return;
      }
      if (Capacitor.isNativePlatform()) {
        try {
          await cancelReminders();
        } catch {
          /* ignore */
        }
      }
      setStatus(null);
    },
    [hour, minute, scheduleReminders]
  );

  const updateTime = useCallback(
    async (h: number, m: number) => {
      // Al borrar el campo de hora llega NaN: se ignora hasta que haya una hora válida.
      if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return;
      setHour(h);
      setMinute(m);
      localStorage.setItem(REMINDER_HOUR_KEY, String(h));
      localStorage.setItem(REMINDER_MINUTE_KEY, String(m));
      if (enabled) await scheduleReminders(h, m);
    },
    [enabled, scheduleReminders]
  );

  return { enabled, hour, minute, native, status, toggleEnabled, updateTime };
}
