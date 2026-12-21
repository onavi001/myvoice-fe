// Página de rutina: elegir rutina y día, y sustituir un ejercicio por una alternativa de la IA.
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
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

const exercise = (id: string, name: string) => ({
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
  videos: [{ _id: `v-${id}`, url: "https://www.youtube.com/embed/abcdefghijk", isCurrent: true }],
});

const day = (id: string, dayName: string, exercises: ReturnType<typeof exercise>[]) => ({
  _id: id,
  dayName,
  musclesWorked: [],
  warmupOptions: [],
  explanation: "",
  exercises,
});

const ROUTINES = [
  {
    _id: "r1",
    userId: "u1",
    name: "Fuerza",
    days: [day("d1", "Lunes", [exercise("e1", "Press banca")]), day("d2", "Miércoles", [exercise("e2", "Sentadilla")])],
    createdAt: "",
    updatedAt: "",
  },
  { _id: "r2", userId: "u1", name: "Borrador", days: [], createdAt: "", updatedAt: "" },
  {
    _id: "r3",
    userId: "u1",
    couchId: "c1",
    name: "Plan del coach",
    days: [day("d3", "Martes", [exercise("e3", "Remo")])],
    createdAt: "",
    updatedAt: "",
  },
];

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

function renderRoutine() {
  const store = setupStore();
  store.dispatch({
    type: "user/setUser",
    payload: { user: { _id: "u1", role: "user", coachId: "c1" }, token: "t" },
  });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: structuredClone(ROUTINES) });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [] });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/routine"]}>
        <Routes>
          <Route path="/routine" element={<RoutinePage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const calls = (method: string, prefix: string) =>
  apiClient.mock.calls
    .filter(([url, init]) => String(url).startsWith(prefix) && ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([url, init]) => ({ url, body: JSON.parse((init as Init).body ?? "null") as Record<string, unknown> }));

describe("elegir rutina y día", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    // Estas pruebas usan la vista completa (videos, series, descanso, regenerar).
    localStorage.setItem("routineViewMode", "full");
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("marca la rutina y el día elegidos, muestra sus ejercicios y los recuerda", async () => {
    renderRoutine();
    const routines = within(await screen.findByRole("group", { name: "Rutinas" }));
    const days = within(screen.getByRole("group", { name: "Días" }));
    expect(routines.getByRole("button", { name: "Fuerza" }).getAttribute("aria-pressed")).toBe("true");
    expect(days.getByRole("button", { name: "Lunes" }).getAttribute("aria-pressed")).toBe("true");

    await userEvent.click(days.getByRole("button", { name: "Miércoles" }));
    expect(days.getByRole("button", { name: "Miércoles" }).getAttribute("aria-pressed")).toBe("true");
    expect(days.getByRole("button", { name: "Lunes" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: /^Sentadilla/ })).toBeTruthy();
    expect(localStorage.getItem("dayId")).toBe("d2");

    await userEvent.click(routines.getByRole("button", { name: /Plan del coach/ }));
    expect(await screen.findByRole("button", { name: /^Remo/ })).toBeTruthy();
    expect(localStorage.getItem("routineId")).toBe("r3");
  });

  it("indica qué rutina es del coach", async () => {
    renderRoutine();
    const routines = within(await screen.findByRole("group", { name: "Rutinas" }));
    expect(routines.getByRole("button", { name: "Plan del coach (de tu coach)" })).toBeTruthy();
  });

  it("una rutina sin días no deja al usuario atrapado: lo dice y permite editarla o volver a otra", async () => {
    renderRoutine();
    const routines = within(await screen.findByRole("group", { name: "Rutinas" }));
    await userEvent.click(routines.getByRole("button", { name: "Borrador" }));
    expect(await screen.findByText("Esta rutina aún no tiene días.")).toBeTruthy();

    // El selector sigue disponible para volver a otra rutina.
    await userEvent.click(screen.getByRole("button", { name: "Fuerza" }));
    expect(await screen.findByRole("button", { name: /^Press banca/ })).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Borrador" }));
    await userEvent.click(await screen.findByRole("button", { name: "Añadir días" }));
    expect(screen.getByText("Página /routine-edit/r2")).toBeTruthy();
  });
});

describe("sustituir un ejercicio con IA", () => {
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

  const alternatives = [
    {
      name: "Press inclinado",
      sets: 4,
      reps: 10,
      muscleGroup: ["Pecho"],
      videoUrl: "https://www.youtube.com/watch?v=abcdefghijk",
    },
    { name: "Aperturas", sets: 3, reps: 12, muscleGroup: ["Pecho"], videoUrl: "javascript:alert(1)" },
  ];

  it("si aplicar la alternativa falla, la ventana sigue abierta para reintentar sin volver a generar", async () => {
    let puts = 0;
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/exercises/generate") return alternatives;
      if (init?.method === "PUT" && url === "/api/exercises/e1") {
        puts += 1;
        if (puts === 1) throw { message: "Error al actualizar ejercicio", status: 500 };
        return { ...exercise("e1", "Press inclinado"), ...JSON.parse(init.body!), videos: [] };
      }
      if (url.startsWith("/api/videos")) return [];
      throw new Error(`inesperado: ${init?.method} ${url}`);
    });
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await userEvent.click(screen.getByRole("button", { name: "Regenerar ejercicio con IA" }));

    const dialog = within(await screen.findByRole("dialog", { name: "Alternativas para reemplazar" }));
    await userEvent.click(dialog.getByRole("button", { name: "Usar Press inclinado" }));
    expect((await dialog.findByRole("alert")).textContent).toContain("Error al actualizar ejercicio");

    await userEvent.click(dialog.getByRole("button", { name: "Usar Press inclinado" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByRole("button", { name: /^Press inclinado/ })).toBeTruthy();
    expect(calls("POST", "/api/exercises/generate")).toHaveLength(1);
    const renames = calls("PUT", "/api/exercises/e1").filter((c) => "name" in c.body);
    expect(renames).toHaveLength(2);
    expect(renames[1].body).toMatchObject({ name: "Press inclinado", sets: 4, reps: 10 });
  });

  it("los detalles se abren con un botón y solo se incrustan videos de YouTube", async () => {
    apiClient.mockImplementation(async (url: string) => {
      if (url === "/api/exercises/generate") return alternatives;
      throw new Error(`inesperado: ${url}`);
    });
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await userEvent.click(screen.getByRole("button", { name: "Regenerar ejercicio con IA" }));
    const dialog = within(await screen.findByRole("dialog", { name: "Alternativas para reemplazar" }));

    const first = dialog.getByRole("button", { name: /Press inclinado - 4x10/ });
    expect(first.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(first);
    expect(first.getAttribute("aria-expanded")).toBe("true");
    expect(dialog.getByTitle("Press inclinado").getAttribute("src")).toBe("https://www.youtube.com/embed/abcdefghijk");

    await userEvent.click(dialog.getByRole("button", { name: /Aperturas - 3x12/ }));
    expect(dialog.queryByTitle("Aperturas")).toBeNull();
    expect(dialog.getByText("Músculos: Pecho", { selector: "li:nth-child(2) *" })).toBeTruthy();
  });
});
