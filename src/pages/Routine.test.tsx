// Página de rutina: marcar ejercicios y qué pasa cuando una acción falla.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));
vi.mock("../components/ads/WebAdBanner", () => ({ default: () => null }));

const { setupStore } = await import("../store");
const { default: RoutinePage } = await import("./Routine");

type Init = { method?: string; body?: string };

const exercise = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  _id: id,
  name,
  muscleGroup: ["Pecho"],
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  rest: "90",
  tips: [],
  notes: "",
  completed: false,
  videos: [{ _id: "v1", url: "https://www.youtube.com/embed/abcdefghijk", isCurrent: true }],
  ...over,
});

const ROUTINE = {
  _id: "r1",
  userId: "u1",
  name: "Fuerza",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: ["Pecho"],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e1", "Press banca"), exercise("e2", "Fondos", { videos: [] })],
    },
  ],
  createdAt: "",
  updatedAt: "",
};

const fail = (message: string, status = 500) => {
  throw { message, status };
};

function renderRoutine(routines: unknown[] = [ROUTINE]) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  if (routines.length) store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: routines });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [] });
  render(
    <Provider store={store}>
      <MemoryRouter>
        <RoutinePage />
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const calls = (method: string) =>
  apiClient.mock.calls
    .filter(([, init]) => ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([url, init]) => ({ url, body: JSON.parse((init as Init).body ?? "null") as Record<string, unknown> | null }));

describe("página de rutina", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    // Estas pruebas usan la vista completa (videos, series, descanso, regenerar).
    localStorage.setItem("routineViewMode", "full");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("un plan de inicio con entrenos suficientes ofrece subir de nivel, también en la vista simple", async () => {
    localStorage.setItem("routineViewMode", "simple");
    const log = [1, 2, 3].map((n) => ({ dayId: "d1", dayIndex: 0, at: `2026-12-0${n}T10:00:00.000Z` }));
    localStorage.setItem(
      "mv_plan_streak_r1",
      JSON.stringify({ streak: 3, nextDayIndex: 0, graceWeekKey: null, completionLog: log })
    );
    renderRoutine([{ ...ROUTINE, starterPlan: true, starterStage: 1 }]);
    const card = await screen.findByRole("region", { name: "¡Subes de nivel!" });
    expect(card.textContent).toContain("Llevas 3 entrenos");
  });

  it("una rutina normal no ofrece subir de nivel", async () => {
    const log = [1, 2, 3].map((n) => ({ dayId: "d1", dayIndex: 0, at: `2026-12-0${n}T10:00:00.000Z` }));
    localStorage.setItem(
      "mv_plan_streak_r1",
      JSON.stringify({ streak: 3, nextDayIndex: 0, graceWeekKey: null, completionLog: log })
    );
    renderRoutine();
    await screen.findByText("Press banca");
    expect(screen.queryByRole("region", { name: "¡Subes de nivel!" })).toBeNull();
  });

  it("marcar un ejercicio lo guarda y registra el progreso con su rutina y día", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (init?.method === "PUT" && url === "/api/exercises/e1") return { completed: true };
      if (init?.method === "POST" && url === "/api/progress") return { _id: "p1", ...JSON.parse(init.body!) };
      throw new Error(`inesperado: ${init?.method} ${url}`);
    });
    renderRoutine();
    const box = await screen.findByRole("checkbox", { name: "Marcar Press banca como hecho" });
    await userEvent.click(box);
    expect(
      ((await screen.findByRole("checkbox", { name: "Marcar Press banca como hecho" })) as HTMLInputElement).checked
    ).toBe(true);
    expect(calls("PUT")).toEqual([{ url: "/api/exercises/e1", body: { completed: true } }]);
    expect(calls("POST")[0].body).toMatchObject({
      routineId: "r1",
      dayId: "d1",
      exerciseId: "e1",
      exerciseName: "Press banca",
      completed: true,
    });
  });

  it("la casilla de hecho no está dentro del botón que abre el ejercicio", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (init?.method === "PUT") return { completed: true };
      if (init?.method === "POST") return { _id: "p1", ...JSON.parse(init.body!) };
      throw new Error(`inesperado: ${init?.method} ${url}`);
    });
    renderRoutine();
    const box = await screen.findByRole("checkbox", { name: "Marcar Press banca como hecho" });
    const open = screen.getByRole("button", { name: /^Press banca/ });
    expect(open.contains(box)).toBe(false);
    expect(open.getAttribute("aria-expanded")).toBe("false");

    // Marcar no abre el ejercicio; el botón sí.
    await userEvent.click(box);
    expect(await screen.findByRole("checkbox", { name: "Marcar Press banca como hecho", checked: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Press banca/ }).getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(screen.getByRole("button", { name: /^Press banca/ }));
    expect(screen.getByRole("button", { name: /^Press banca/ }).getAttribute("aria-expanded")).toBe("true");
  });

  it("si marcar falla, avisa sin tapar la rutina y el aviso se puede cerrar", async () => {
    apiClient.mockImplementation(async () => fail("Error al actualizar ejercicio"));
    renderRoutine();
    await userEvent.click(await screen.findByRole("checkbox", { name: "Marcar Press banca como hecho" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Error al actualizar ejercicio");
    // La rutina sigue a la vista y el ejercicio sin marcar.
    const box = screen.getByRole("checkbox", { name: "Marcar Press banca como hecho" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(screen.getByText("Fondos")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar aviso" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si no se pueden guardar los videos al abrir un ejercicio, la rutina sigue a la vista", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url.startsWith("/api/videos?"))
        return [{ url: "https://www.youtube.com/embed/zyxwvutsrqp", isCurrent: true }];
      if (init?.method === "POST" && url === "/api/videos") return fail("No autorizado", 403);
      throw new Error(`inesperado: ${init?.method} ${url}`);
    });
    renderRoutine();
    await userEvent.click(await screen.findByText("Fondos"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText("Press banca")).toBeTruthy();
    expect(screen.getByText("Fondos")).toBeTruthy();
  });

  it("si no se pudieron cargar las rutinas, lo dice y permite reintentar", async () => {
    let attempts = 0;
    apiClient.mockImplementation(async (url: string) => {
      if (url !== "/api/routines") throw new Error(`inesperado: ${url}`);
      attempts += 1;
      if (attempts === 1) fail("Failed to fetch");
      return [ROUTINE];
    });
    renderRoutine([]);
    expect((await screen.findByRole("alert")).textContent).toContain("No se pudieron cargar tus rutinas");
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Press banca")).toBeTruthy();
    expect(attempts).toBe(2);
  });
});
