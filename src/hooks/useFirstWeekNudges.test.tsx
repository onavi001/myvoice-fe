// Avisos de la primera semana: se programan en el teléfono según la rutina y los entrenos de la cuenta.
import { cleanup, render, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({ value: true }));
vi.mock("@capacitor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@capacitor/core")>();
  return { ...actual, Capacitor: { ...actual.Capacitor, isNativePlatform: () => native.value } };
});

const permission = vi.hoisted(() => ({ display: "granted" }));
const notifications = vi.hoisted(() => ({
  checkPermissions: vi.fn(async () => ({ display: permission.display })),
  requestPermissions: vi.fn(async () => ({ display: "granted" })),
  schedule: vi.fn(async () => ({ notifications: [] })),
  cancel: vi.fn(async () => {}),
}));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: notifications }));

vi.mock("../utils/apiClient", () => ({ apiClient: vi.fn(), setUnauthorizedHandler: () => {} }));

const { setupStore } = await import("../store");
const { useFirstWeekNudges } = await import("./useFirstWeekNudges");

function Probe() {
  useFirstWeekNudges();
  return null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const routine = {
  _id: "r1",
  userId: "u1",
  name: "Ganar músculo",
  days: [
    { _id: "d1", dayName: "Día 1", musclesWorked: [], warmupOptions: [], explanation: "", exercises: [{}, {}, {}] },
  ],
};

function setup({
  createdDaysAgo = 0,
  progress = [] as Array<{ date: string; completed?: boolean }>,
  challengeDaysAgo = null as number | null,
} = {}) {
  const store = setupStore();
  store.dispatch({
    type: "user/setUser",
    payload: {
      token: "t",
      user: {
        _id: "u1",
        username: "ana",
        email: "ana@example.com",
        role: "user",
        createdAt: new Date(Date.now() - createdDaysAgo * DAY_MS).toISOString(),
      },
    },
  });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine] });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: progress });
  if (challengeDaysAgo !== null) {
    store.dispatch({
      type: "challenge/fetch/fulfilled",
      payload: { startedAt: new Date(Date.now() - challengeDaysAgo * DAY_MS).toISOString(), days: 30, goal: 12 },
    });
  }
  render(
    <Provider store={store}>
      <Probe />
    </Provider>
  );
  return store;
}

type Scheduled = { id: number; body: string; schedule: { at: Date } };

const scheduledIds = () =>
  notifications.schedule.mock.calls.flatMap((call) =>
    (call as unknown as [{ notifications: { id: number }[] }])[0].notifications.map((n) => n.id)
  );

/** Solo los avisos de empezar y de volver (1101-1104): el semanal depende del día de la semana en que corra la prueba. */
const firstWeekIds = () => scheduledIds().filter((id) => id <= 1104);

describe("useFirstWeekNudges", () => {
  beforeEach(() => {
    native.value = true;
    permission.display = "granted";
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("recién registrado y sin entrenar: programa los avisos de empezar sin pedir permiso", async () => {
    setup();
    await waitFor(() => expect(firstWeekIds()).toEqual([1101, 1102]));
    expect(notifications.requestPermissions).not.toHaveBeenCalled();
  });

  it("al registrar el primer entreno cambia a los avisos de volver", async () => {
    const store = setup();
    await waitFor(() => expect(firstWeekIds()).toEqual([1101, 1102]));
    notifications.schedule.mockClear();

    store.dispatch({
      type: "progress/addProgress/fulfilled",
      payload: { _id: "p1", date: new Date().toISOString() },
    });
    await waitFor(() => expect(firstWeekIds()).toEqual([1103, 1104]));
    const cancelled = notifications.cancel.mock.calls.flatMap((call) =>
      (call as unknown as [{ notifications: { id: number }[] }])[0].notifications.map((n) => n.id)
    );
    expect(cancelled).toEqual(expect.arrayContaining([1101, 1102]));
  });

  it("una cuenta de hace un mes que entrenó ayer recibe los avisos de volver, con el día que toca y su hora", async () => {
    localStorage.setItem("mv_reminders_enabled", "true");
    localStorage.setItem("mv_reminders_hour", "7");
    localStorage.setItem("mv_reminders_minute", "15");
    try {
      setup({ createdDaysAgo: 30, progress: [{ date: new Date(Date.now() - DAY_MS).toISOString() }] });
      await waitFor(() => expect(firstWeekIds()).toEqual([1103, 1104]));
      const [first] = (notifications.schedule.mock.calls[0] as unknown as [{ notifications: Scheduled[] }])[0]
        .notifications;
      expect(first.body).toContain("Día 1");
      expect(first.body).toContain("3 ejercicios");
      expect([first.schedule.at.getHours(), first.schedule.at.getMinutes()]).toEqual([7, 15]);
    } finally {
      localStorage.clear();
    }
  });

  it("sin permiso de notificaciones no programa nada", async () => {
    permission.display = "denied";
    setup();
    await waitFor(() => expect(notifications.checkPermissions).toHaveBeenCalled());
    expect(notifications.schedule).not.toHaveBeenCalled();
  });

  it("en la web no hace nada", async () => {
    native.value = false;
    setup();
    await new Promise((r) => setTimeout(r, 20));
    expect(notifications.checkPermissions).not.toHaveBeenCalled();
  });

  it("con el reto en marcha añade el aviso del reto, en un día sin otros avisos", async () => {
    setup({
      createdDaysAgo: 30,
      challengeDaysAgo: 1,
      progress: [{ date: new Date(Date.now() - DAY_MS).toISOString(), completed: true }],
    });
    await waitFor(() => expect(scheduledIds()).toEqual(expect.arrayContaining([1103, 1104, 1105])));
    const all = notifications.schedule.mock.calls.flatMap(
      (call) => (call as unknown as [{ notifications: Scheduled[] }])[0].notifications
    );
    const pace = all.find((n) => n.id === 1105);
    expect(pace?.body).toBe("Llevas 1 de 12 en tu reto y quedan 28 días: hoy toca entrenar.");
    const days = all.map((n) => n.schedule.at.toDateString());
    expect(new Set(days).size).toBe(days.length);
  });

  it("el aviso del reto no sale el mismo día que otro aviso de la app", async () => {
    // Cuenta de ayer: «empieza hoy» cae dentro de 2 días, el mismo día que el del reto (apuntado hoy).
    setup({ createdDaysAgo: 1, challengeDaysAgo: 0 });
    await waitFor(() => expect(scheduledIds()).toEqual(expect.arrayContaining([1102])));
    await new Promise((r) => setTimeout(r, 20));
    expect(scheduledIds()).not.toContain(1105);
  });

  it("una cuenta de hace un mes no recibe avisos de primera semana", async () => {
    setup({ createdDaysAgo: 30 });
    await waitFor(() => expect(notifications.checkPermissions).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(scheduledIds()).not.toContain(1101);
    expect(scheduledIds()).not.toContain(1102);
  });

  describe("meta semanal", () => {
    // Lunes 28 de diciembre de 2026 a las 10:00; el último entreno fue el domingo.
    const MONDAY = new Date(2026, 11, 28, 10, 0);
    const threeDays = {
      ...routine,
      days: ["d1", "d2", "d3"].map((id, i) => ({ ...routine.days[0], _id: id, dayName: `Día ${i + 1}` })),
    };
    const sundayWorkout = [{ date: new Date(2026, 11, 27, 9, 0).toISOString(), completed: true }];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(MONDAY);
      localStorage.clear();
    });
    afterEach(() => vi.useRealTimers());

    function setupWeek(doneDayIds: string[]) {
      localStorage.setItem(
        "mv_plan_streak_r1",
        JSON.stringify({
          streak: doneDayIds.length,
          nextDayIndex: 0,
          graceWeekKey: null,
          completionLog: doneDayIds.map((dayId, i) => ({ dayId, dayIndex: i, at: MONDAY.toISOString() })),
        })
      );
      const store = setupStore();
      store.dispatch({
        type: "user/setUser",
        payload: {
          token: "t",
          user: { _id: "u1", username: "ana", email: "a@b.c", role: "user", createdAt: "2026-11-01T00:00:00.000Z" },
        },
      });
      store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [threeDays] });
      store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: sundayWorkout });
      store.dispatch({ type: "challenge/fetch/fulfilled", payload: null });
      render(
        <Provider store={store}>
          <Probe />
        </Provider>
      );
    }

    const scheduled = () =>
      notifications.schedule.mock.calls.flatMap(
        (call) => (call as unknown as [{ notifications: Scheduled[] }])[0].notifications
      );

    it("avisa el último día en que todavía se llega a la meta", async () => {
      setupWeek([]);
      await waitFor(() => expect(scheduledIds()).toContain(1107));
      const weekly = scheduled().find((n) => n.id === 1107);
      // Faltan 3: viernes, sábado y domingo.
      expect(weekly?.schedule.at).toEqual(new Date(2027, 0, 1, 18, 0));
      expect(weekly?.body).toContain("Te faltan 3 entrenos");
    });

    it("no sale el mismo día que otro aviso de la app", async () => {
      // Falta 1 (domingo), pero el domingo ya está el aviso de volver a entrenar (7 días después del último).
      setupWeek(["d1", "d2"]);
      await waitFor(() => expect(scheduledIds()).toContain(1104));
      await new Promise((r) => setTimeout(r, 20));
      expect(scheduledIds()).not.toContain(1107);
    });

    it("con la meta cumplida no avisa", async () => {
      setupWeek(["d1", "d2", "d3"]);
      await waitFor(() => expect(scheduledIds()).toContain(1103));
      await new Promise((r) => setTimeout(r, 20));
      expect(scheduledIds()).not.toContain(1107);
    });
  });
});
