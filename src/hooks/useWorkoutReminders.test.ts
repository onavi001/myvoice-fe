import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = { isNative: true };
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native.isNative } }));

type Scheduled = { id: number; schedule: Record<string, unknown>; isExactNotification?: boolean };
const plugin = {
  permission: "granted" as "granted" | "denied",
  scheduled: [] as Scheduled[],
  requestPermissions: vi.fn(async () => ({ display: plugin.permission })),
  checkPermissions: vi.fn(async () => ({ display: plugin.permission })),
  cancel: vi.fn(async ({ notifications }: { notifications: { id: number }[] }) => {
    const ids = new Set(notifications.map((n) => n.id));
    plugin.scheduled = plugin.scheduled.filter((n) => !ids.has(n.id));
  }),
  schedule: vi.fn(async ({ notifications }: { notifications: Scheduled[] }) => {
    plugin.scheduled.push(...notifications);
  }),
};
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: plugin }));

const { useWorkoutReminders } = await import("./useWorkoutReminders");

beforeEach(() => {
  localStorage.clear();
  native.isNative = true;
  plugin.permission = "granted";
  plugin.scheduled = [];
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("useWorkoutReminders", () => {
  it("programa recordatorios que se repiten cada lunes, miércoles y viernes a la hora elegida", async () => {
    const { result } = renderHook(() => useWorkoutReminders());
    await act(() => result.current.updateTime(7, 30));
    await act(() => result.current.toggleEnabled(true));

    // Weekday de Capacitor: domingo = 1, lunes = 2, miércoles = 4, viernes = 6.
    expect(plugin.scheduled.map((n) => n.schedule)).toEqual([
      { on: { weekday: 2, hour: 7, minute: 30 }, allowWhileIdle: true },
      { on: { weekday: 4, hour: 7, minute: 30 }, allowWhileIdle: true },
      { on: { weekday: 6, hour: 7, minute: 30 }, allowWhileIdle: true },
    ]);
    expect(result.current.status).toBe("Recordatorios activos: Lun, Mié y Vie.");
  });

  it("programa alarmas inexactas: el plugin abriría los ajustes de Alarmas y recordatorios si pidiera exactas", async () => {
    const { result } = renderHook(() => useWorkoutReminders());
    await act(() => result.current.toggleEnabled(true));

    expect(plugin.scheduled).toHaveLength(3);
    expect(plugin.scheduled.every((n) => n.isExactNotification === false)).toBe(true);
  });

  it("si se niega el permiso, el interruptor vuelve a apagado y se recuerda apagado", async () => {
    plugin.permission = "denied";
    const { result } = renderHook(() => useWorkoutReminders());
    await act(() => result.current.toggleEnabled(true));

    expect(result.current.enabled).toBe(false);
    expect(localStorage.getItem("mv_reminders_enabled")).toBe("false");
    expect(result.current.status).toBe("Permiso de notificaciones denegado.");
    expect(plugin.scheduled).toEqual([]);
  });

  it("al abrir la app con recordatorios activos los reprograma sin volver a pedir permiso", async () => {
    localStorage.setItem("mv_reminders_enabled", "true");
    localStorage.setItem("mv_reminders_hour", "20");
    localStorage.setItem("mv_reminders_minute", "15");
    // Un recordatorio viejo de una sola vez que ya sonó.
    plugin.scheduled = [{ id: 1001, schedule: { at: new Date(2026, 0, 5, 20, 15) } }];

    renderHook(() => useWorkoutReminders());

    await waitFor(() => expect(plugin.scheduled).toHaveLength(3));
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
    expect(plugin.scheduled.every((n) => "on" in n.schedule && !("at" in n.schedule))).toBe(true);
    expect(plugin.scheduled[0].schedule).toEqual({ on: { weekday: 2, hour: 20, minute: 15 }, allowWhileIdle: true });
  });

  it("al abrir la app sin permiso no reprograma ni pide permiso", async () => {
    localStorage.setItem("mv_reminders_enabled", "true");
    plugin.permission = "denied";
    renderHook(() => useWorkoutReminders());
    await waitFor(() => expect(plugin.checkPermissions).toHaveBeenCalled());
    expect(plugin.requestPermissions).not.toHaveBeenCalled();
    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it("ignora una hora vacía o inválida (el campo de hora borrado) sin guardarla ni reprogramar", async () => {
    const { result } = renderHook(() => useWorkoutReminders());
    await act(() => result.current.toggleEnabled(true));
    plugin.schedule.mockClear();

    await act(() => result.current.updateTime(Number.NaN, Number.NaN));
    await act(() => result.current.updateTime(24, 0));

    expect(result.current.hour).toBe(18);
    expect(localStorage.getItem("mv_reminders_hour")).toBeNull();
    expect(plugin.schedule).not.toHaveBeenCalled();
  });

  it("una hora guardada inválida vuelve a la hora por defecto", () => {
    localStorage.setItem("mv_reminders_hour", "");
    localStorage.setItem("mv_reminders_minute", "75");
    native.isNative = false;
    const { result } = renderHook(() => useWorkoutReminders());
    expect(result.current.hour).toBe(18);
    expect(result.current.minute).toBe(0);
  });

  it("al abrir la app con recordatorios apagados no toca las notificaciones", async () => {
    renderHook(() => useWorkoutReminders());
    await act(async () => {});
    expect(plugin.checkPermissions).not.toHaveBeenCalled();
    expect(plugin.schedule).not.toHaveBeenCalled();
  });
});
