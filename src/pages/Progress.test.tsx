// Página de progreso: registrar a mano, editar y borrar entradas del historial.
import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressData } from "../models/Progress";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));
vi.mock("../components/ads/WebAdBanner", () => ({ default: () => null }));

const { default: userReducer } = await import("../store/userSlice");
const { default: routineReducer } = await import("../store/routineSlice");
const { default: progressReducer } = await import("../store/progressSlice");
const { default: Progress } = await import("./Progress");

type Init = { method?: string; body?: string };

const exercise = (id: string, name: string) => ({
  _id: id,
  name,
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  rest: "60",
  tips: [],
  notes: "",
  completed: false,
  videos: [],
});

const ROUTINES = [
  {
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
        exercises: [exercise("e1", "Press banca")],
      },
      {
        _id: "d2",
        dayName: "Miércoles",
        musclesWorked: ["Pierna"],
        warmupOptions: [],
        explanation: "",
        exercises: [exercise("e2", "Sentadilla")],
      },
    ],
    createdAt: "",
    updatedAt: "",
  },
  {
    _id: "r2",
    userId: "u1",
    name: "Cardio",
    days: [
      {
        _id: "d3",
        dayName: "Martes",
        musclesWorked: [],
        warmupOptions: [],
        explanation: "",
        exercises: [exercise("e3", "Remo")],
      },
    ],
    createdAt: "",
    updatedAt: "",
  },
];

const today = new Date();
today.setHours(10, 0, 0, 0);

const entry = (id: string, over: Partial<ProgressData> = {}): ProgressData => ({
  _id: id,
  userId: "u1",
  routineId: "r1",
  routineName: "Fuerza",
  dayId: "d1",
  dayName: "Lunes",
  exerciseId: "e1",
  exerciseName: "Press banca",
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  notes: "",
  date: today.toISOString(),
  completed: true,
  ...over,
});

const fail = (message: string, status = 400) => {
  throw { message, status };
};

function renderProgress(progress: ProgressData[]) {
  const store = configureStore({ reducer: { user: userReducer, routine: routineReducer, progress: progressReducer } });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: ROUTINES });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: progress });
  render(
    <Provider store={store}>
      <MemoryRouter>
        <Progress />
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const calls = (method: string) =>
  apiClient.mock.calls
    .filter(([, init]) => ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([url, init]) => ({ url, body: JSON.parse((init as Init).body ?? "null") as Record<string, unknown> | null }));

function deferred() {
  let resolve: (v?: unknown) => void = () => {};
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

/** Abre el día de hoy en el historial y la tarjeta del ejercicio. */
async function openEntry(name: string) {
  const days = screen.getAllByRole("button", { name: /Hoy.*registros?/ });
  const day = days[days.length - 1];
  if (day.getAttribute("aria-expanded") !== "true") await userEvent.click(day);
  await userEvent.click(screen.getByRole("button", { name: new RegExp(name), expanded: false }));
}

describe("página de progreso", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("resume la semana de todas las rutinas, aunque se filtre por una", () => {
    renderProgress([
      entry("p1"),
      entry("p2", { routineId: "r2", routineName: "Cardio", dayId: "d3", exerciseId: "e3", exerciseName: "Remo" }),
    ]);
    const week = screen.getByRole("region", { name: "Tu semana" });
    expect(week.textContent).toContain("1día entrenado");
    expect(week.textContent).toContain("2ejercicios hechos");
  });

  it("registra a mano un ejercicio con su rutina, día e id, como lo exige el servidor", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/progress" && init?.method === "POST") {
        return { _id: "new", userId: "u1", ...JSON.parse(init.body!) };
      }
      throw new Error(`inesperado: ${init?.method} ${url}`);
    });
    renderProgress([entry("p1")]);
    await userEvent.click(screen.getByRole("button", { name: "Agregar progreso" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ejercicio" }), "Sentadilla");
    const sets = screen.getByRole("spinbutton", { name: "Series" });
    await userEvent.clear(sets);
    await userEvent.type(sets, "3");
    const reps = screen.getByRole("spinbutton", { name: "Reps" });
    await userEvent.clear(reps);
    await userEvent.type(reps, "10");
    const weight = screen.getByRole("spinbutton", { name: "Peso" });
    await userEvent.clear(weight);
    await userEvent.type(weight, "80");
    await userEvent.click(screen.getByRole("button", { name: "Guardar progreso" }));

    expect(await screen.findByText("Progreso agregado correctamente")).toBeTruthy();
    const [post] = calls("POST");
    expect(post.body).toMatchObject({
      routineId: "r1",
      routineName: "Fuerza",
      dayId: "d2",
      dayName: "Miércoles",
      exerciseId: "e2",
      exerciseName: "Sentadilla",
      sets: 3,
      reps: 10,
      weight: 80,
      completed: true,
    });
  });

  it("prefiere la rutina elegida si el ejercicio está en varias", async () => {
    const both = structuredClone(ROUTINES);
    both[1].days[0].exercises.push(exercise("e9", "Sentadilla"));
    localStorage.setItem("mv_progress_selected_routine", "r2");
    apiClient.mockImplementation(async (_url: string, init?: Init) => ({ _id: "new", ...JSON.parse(init!.body!) }));
    const store = configureStore({
      reducer: { user: userReducer, routine: routineReducer, progress: progressReducer },
    });
    store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
    store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: both });
    store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [] });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <Progress />
        </MemoryRouter>
      </Provider>
    );
    await userEvent.click(screen.getByRole("button", { name: "Agregar progreso" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Ejercicio" }), "Sentadilla");
    await userEvent.click(screen.getByRole("button", { name: "Guardar progreso" }));
    expect(await screen.findByText("Progreso agregado correctamente")).toBeTruthy();
    expect(calls("POST")[0].body).toMatchObject({ routineId: "r2", dayId: "d3", exerciseId: "e9" });
  });

  it("no envía un ejercicio vacío y mantiene el formulario abierto", async () => {
    renderProgress([]);
    await userEvent.click(screen.getByRole("button", { name: "Agregar progreso" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar progreso" }));
    expect(screen.getByText("El nombre es obligatorio")).toBeTruthy();
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("editar mantiene el historial abierto mientras guarda y muestra el valor nuevo", async () => {
    const pending = deferred();
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      await pending.promise;
      return { ...entry("p1"), ...JSON.parse(init!.body!), _id: url.split("/").pop() };
    });
    renderProgress([entry("p1"), entry("p2", { exerciseName: "Sentadilla", exerciseId: "e2", dayId: "d2" })]);
    await openEntry("Press banca");
    const weight = screen.getByRole("spinbutton", { name: "Peso" });
    await userEvent.clear(weight);
    await userEvent.type(weight, "62.5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios de Press banca" }));

    // La página no se cambia por el cargador: el día y la tarjeta siguen abiertos.
    expect(screen.getByRole("heading", { name: "Progreso" })).toBeTruthy();
    await act(async () => pending.resolve());
    expect(await screen.findByText("Progreso actualizado correctamente")).toBeTruthy();
    expect(Number((screen.getByRole("spinbutton", { name: "Peso" }) as HTMLInputElement).value)).toBe(62.5);
    expect(screen.getByRole("button", { name: /Sentadilla/ })).toBeTruthy();
    expect(calls("PUT")).toEqual([{ url: "/api/progress/p1", body: expect.objectContaining({ weight: 62.5 }) }]);
  });

  it("no guarda series negativas o con decimales", async () => {
    renderProgress([entry("p1")]);
    await openEntry("Press banca");
    const sets = screen.getByRole("spinbutton", { name: "Series" });
    await userEvent.clear(sets);
    await userEvent.type(sets, "2.5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios de Press banca" }));
    expect(await screen.findByText("Las series deben ser un número entero")).toBeTruthy();
    fireEvent.change(sets, { target: { value: "-1" } });
    await userEvent.click(screen.getByRole("button", { name: "Guardar cambios de Press banca" }));
    expect(await screen.findByText("Series no pueden ser negativas")).toBeTruthy();
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("borrar pide confirmación y solo borra si se acepta", async () => {
    apiClient.mockImplementation(async () => ({}));
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderProgress([entry("p1"), entry("p2", { exerciseName: "Sentadilla", exerciseId: "e2", dayId: "d2" })]);
    await openEntry("Press banca");
    const remove = screen.getByRole("button", { name: "Eliminar registro de Press banca" });
    await userEvent.click(remove);
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("Press banca"));
    expect(apiClient).not.toHaveBeenCalled();

    await userEvent.click(remove);
    expect(await screen.findByText("Progreso eliminado correctamente")).toBeTruthy();
    expect(calls("DELETE").map((c) => c.url)).toEqual(["/api/progress/p1"]);
    expect(screen.queryByRole("button", { name: /Press banca/, expanded: false })).toBeNull();
    // El día sigue abierto con el registro que queda.
    expect(screen.getByRole("button", { name: /Sentadilla/ })).toBeTruthy();
  });

  it("si no pudo cargar el progreso lo dice en vez de mostrarlo vacío, y permite reintentar", async () => {
    const reload = deferred();
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/progress" && (init?.method ?? "GET") === "GET") {
        await reload.promise;
        return [entry("p1")];
      }
      throw new Error(`inesperado: ${url}`);
    });
    const store = configureStore({
      reducer: { user: userReducer, routine: routineReducer, progress: progressReducer },
    });
    store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
    store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: ROUTINES });
    store.dispatch({
      type: "progress/fetchProgress/rejected",
      payload: { message: "Error del servidor", status: 500 },
    });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <Progress />
        </MemoryRouter>
      </Provider>
    );

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudo cargar tu progreso");
    expect(screen.getByRole("alert").textContent).toContain("Error del servidor");
    expect(screen.queryByText("Aún no tienes progreso registrado.")).toBeNull();
    expect(screen.queryByText("No hay registros con este filtro.")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(screen.getByRole("button", { name: "Reintentando…" })).toHaveProperty("disabled", true);
    expect(screen.queryByText("No hay registros con este filtro.")).toBeNull();

    await act(async () => reload.resolve());
    expect((await screen.findAllByRole("button", { name: /Hoy.*registros?/ })).length).toBeGreaterThan(0);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("un cambio que falla después de cargar no oculta el historial", async () => {
    apiClient.mockImplementation(async () => fail("Datos de progreso inválidos"));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderProgress([entry("p1")]);
    await openEntry("Press banca");
    await userEvent.click(screen.getByRole("button", { name: "Eliminar registro de Press banca" }));
    await screen.findByText("Error al eliminar el progreso");
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  });

  it("si el servidor rechaza un cambio lo avisa", async () => {
    apiClient.mockImplementation(async () => fail("Datos de progreso inválidos"));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderProgress([entry("p1")]);
    await openEntry("Press banca");
    await userEvent.click(screen.getByRole("button", { name: "Eliminar registro de Press banca" }));
    expect(await screen.findByText("Error al eliminar el progreso")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Eliminar registro de Press banca" })).toBeTruthy();
  });
});
