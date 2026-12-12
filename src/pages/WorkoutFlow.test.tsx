// Entrenar: editar un ejercicio desde su tarjeta y el modo entrenamiento guiado.
import { cleanup, render, screen, within } from "@testing-library/react";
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
      exercises: [exercise("e1", "Press banca"), exercise("e2", "Fondos")],
    },
  ],
  createdAt: "",
  updatedAt: "",
};

/** Backend falso: guarda lo que llega como lo haría el servidor real, que rechaza tipos incorrectos. */
function fakeBackend(overrides: Record<string, (body: Record<string, unknown>) => unknown> = {}) {
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    const body = init?.body ? JSON.parse(init.body) : {};
    if (overrides[key]) return overrides[key](body);
    if (init?.method === "PUT" && url.startsWith("/api/exercises/")) {
      const bad =
        ("weight" in body && typeof body.weight !== "number") ||
        ("rest" in body && typeof body.rest !== "string") ||
        ("sets" in body && !Number.isInteger(body.sets)) ||
        ("reps" in body && !Number.isInteger(body.reps));
      if (bad) throw { message: "Datos de ejercicio inválidos", status: 400 };
      const id = url.split("/").pop()!;
      const base = ROUTINE.days[0].exercises.find((e) => e._id === id)!;
      return { ...base, ...body };
    }
    if (key === "POST /api/progress") {
      if (typeof body.weight !== "number" || !Number.isInteger(body.sets)) {
        throw { message: "Datos de progreso inválidos", status: 400 };
      }
      return { _id: "p1", ...body };
    }
    throw new Error(`inesperado: ${key}`);
  });
}

function renderRoutine() {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [structuredClone(ROUTINE)] });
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

const calls = (method: string, prefix: string) =>
  apiClient.mock.calls
    .filter(([url, init]) => String(url).startsWith(prefix) && ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([url, init]) => ({ url, body: JSON.parse((init as Init).body ?? "null") as Record<string, unknown> }));

async function setField(label: RegExp, value: string, scope: Pick<typeof screen, "getByLabelText"> = screen) {
  const input = scope.getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe("editar un ejercicio desde su tarjeta", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("guarda peso y descanso con los tipos que exige el servidor y registra el progreso", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await setField(/^Peso/, "62.5");
    await setField(/^Descanso/, "120");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await vi.waitFor(() => expect(calls("POST", "/api/progress")).toHaveLength(1));
    const [put] = calls("PUT", "/api/exercises/");
    expect(put.url).toBe("/api/exercises/e1");
    expect(put.body).toMatchObject({ weight: 62.5, rest: "120", sets: 4, reps: 8 });
    expect(calls("POST", "/api/progress")[0].body).toMatchObject({ weight: 62.5, exerciseId: "e1" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("no envía series con decimales y explica por qué", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await setField(/^Series/, "2.5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Las series deben ser un número entero");
    expect(calls("PUT", "/api/exercises/")).toHaveLength(0);
  });
});

describe("modo entrenamiento", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("es un diálogo que recorre los ejercicios y marca el actual como hecho", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    expect(dialog.getByText(/Ejercicio 1\/2 · 0 hechos/)).toBeTruthy();
    expect(dialog.getByRole("heading", { name: "Press banca" })).toBeTruthy();

    await userEvent.click(dialog.getByRole("button", { name: "Marcar como hecho" }));
    expect(await dialog.findByText(/Ejercicio 1\/2 · 1 hechos · 50%/)).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Marcar como hecho" })).toBeNull();
    expect(calls("PUT", "/api/exercises/")[0]).toEqual({ url: "/api/exercises/e1", body: { completed: true } });

    await userEvent.click(dialog.getByRole("button", { name: /Siguiente/ }));
    expect(dialog.getByRole("heading", { name: "Fondos" })).toBeTruthy();
    await userEvent.click(dialog.getByRole("button", { name: "Salir" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("si marcar falla, lo avisa dentro del modo entrenamiento", async () => {
    fakeBackend({
      "PUT /api/exercises/e1": () => {
        throw { message: "Failed to fetch" };
      },
    });
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    await userEvent.click(dialog.getByRole("button", { name: "Marcar como hecho" }));
    expect((await dialog.findByRole("alert")).textContent).toContain("No hay conexión con el servidor");
    expect(dialog.getByRole("button", { name: "Marcar como hecho" })).toHaveProperty("disabled", false);
  });

  it("los campos de edición se nombran con su etiqueta", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    for (const label of ["Series", "Reps", "Unidad reps", "Descanso", "Peso", "Unidad peso", "Notas"]) {
      expect(dialog.getByLabelText(label)).toBeTruthy();
    }
    await setField(/^Peso$/, "70", dialog);
    await userEvent.click(dialog.getByRole("button", { name: "Guardar cambios" }));
    await vi.waitFor(() => expect(calls("PUT", "/api/exercises/")).toHaveLength(1));
    expect(calls("PUT", "/api/exercises/")[0].body).toMatchObject({ weight: 70, rest: "90" });
  });
});
