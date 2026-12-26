// Primer entrenamiento guiado: justo después de guardar la primera rutina se invita a empezar el Día 1.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({ value: false }));
vi.mock("@capacitor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@capacitor/core")>();
  return {
    ...actual,
    Capacitor: {
      ...actual.Capacitor,
      isNativePlatform: () => native.value,
      getPlatform: () => (native.value ? "android" : "web"),
    },
  };
});

const notifications = vi.hoisted(() => ({
  checkPermissions: vi.fn(async () => ({ display: "prompt" })),
  requestPermissions: vi.fn(async () => ({ display: "granted" })),
  schedule: vi.fn(async () => ({ notifications: [] })),
}));
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: notifications }));

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));
vi.mock("../components/ads/WebAdBanner", () => ({ default: () => null }));

const { setupStore } = await import("../store");
const { default: RoutinePage } = await import("./Routine");

const exercise = (id: string, name: string) => ({
  _id: id,
  name,
  muscleGroup: ["Pierna"],
  sets: 3,
  reps: 10,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 0,
  rest: "60",
  tips: [],
  notes: "",
  completed: false,
  videos: [],
});

const ROUTINE = {
  _id: "r1",
  userId: "u1",
  name: "Fuerza 3 días",
  days: [
    {
      _id: "d1",
      dayName: "Pierna",
      musclesWorked: ["Pierna"],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e1", "Sentadilla"), exercise("e2", "Zancadas")],
    },
    {
      _id: "d2",
      dayName: "Torso",
      musclesWorked: ["Pecho"],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e3", "Press banca")],
    },
  ],
  createdAt: "",
  updatedAt: "",
};

function renderRoutine(state: unknown) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [structuredClone(ROUTINE)] });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [] });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[{ pathname: "/routine", state }]}>
        <RoutinePage />
      </MemoryRouter>
    </Provider>
  );
}

describe("primer entrenamiento", () => {
  beforeEach(() => {
    apiClient.mockReset();
    apiClient.mockRejectedValue(new Error("sin backend"));
    notifications.requestPermissions.mockClear();
    notifications.schedule.mockClear();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    native.value = false;
  });

  it("tras guardar la primera rutina invita a empezar el Día 1", async () => {
    renderRoutine({ firstWorkout: true });
    const card = screen.getByRole("region", { name: "¡Tu rutina está lista!" });
    expect(card.textContent).toMatch(/Pierna/);
    expect(card.textContent).toMatch(/2 ejercicios/);
    await userEvent.click(screen.getByRole("button", { name: "Empezar el Día 1" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("ofrece una guía corta para el primer día, que se abre y se cierra", async () => {
    renderRoutine({ firstWorkout: true });
    const toggle = screen.getByRole("button", { name: "¿Primera vez entrenando? Lee esto (1 min)" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("list", { name: "Tu primer día" })).toBeNull();
    await userEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const guide = screen.getByRole("list", { name: "Tu primer día" });
    expect(guide.textContent).toMatch(/Calienta/);
    expect(guide.textContent).toMatch(/te sobren 2 o 3 repeticiones/);
    expect(guide.textContent).toMatch(/dolor/);
    await userEvent.click(toggle);
    expect(screen.queryByRole("list", { name: "Tu primer día" })).toBeNull();
  });

  it("sin venir de guardar la rutina no aparece", () => {
    renderRoutine(null);
    expect(screen.queryByRole("region", { name: "¡Tu rutina está lista!" })).toBeNull();
  });

  it("en la web «Hoy no» la cierra sin pedir permisos", async () => {
    renderRoutine({ firstWorkout: true });
    expect(screen.queryByRole("button", { name: /recuérdamelo/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Hoy no" }));
    expect(screen.queryByRole("region", { name: "¡Tu rutina está lista!" })).toBeNull();
    expect(notifications.requestPermissions).not.toHaveBeenCalled();
  });

  it("en la app puede pedir un recordatorio para mañana", async () => {
    native.value = true;
    renderRoutine({ firstWorkout: true });
    await userEvent.click(screen.getByRole("button", { name: "Hoy no, recuérdamelo mañana" }));
    expect(await screen.findByText(/Te avisamos mañana a las 18:00/)).toBeTruthy();
    expect(notifications.schedule).toHaveBeenCalledTimes(1);
    const [
      {
        notifications: [scheduled],
      },
    ] = notifications.schedule.mock.calls[0] as unknown as [
      { notifications: { body: string; schedule: { at: Date } }[] },
    ];
    expect(scheduled.body).toMatch(/Pierna/);
    const at = new Date(scheduled.schedule.at);
    expect(at.getHours()).toBe(18);
    expect(at.getTime()).toBeGreaterThan(Date.now());
  });

  it("en la app, al empezar el Día 1 pide permiso para avisarle si deja de entrenar", async () => {
    native.value = true;
    renderRoutine({ firstWorkout: true });
    await userEvent.click(screen.getByRole("button", { name: "Empezar el Día 1" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await waitFor(() => expect(notifications.requestPermissions).toHaveBeenCalledTimes(1));
  });
});
