import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import { RoutineDayCompleteContext } from "../contexts/RoutineDayCompleteContext";

type Init = { method?: string; body?: string };
const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: routineReducer } = await import("../store/routineSlice");
const { default: userReducer } = await import("../store/userSlice");
const { default: progressReducer } = await import("../store/progressSlice");
const { default: useExerciseActions } = await import("./useExerciseActions");
const { canUseFeature, getUsageCount, markFeatureExhausted } = await import("../utils/freemium");

const exercise = (id: string, overrides: Partial<RoutineData["days"][number]["exercises"][number]> = {}) => ({
  _id: id,
  name: `Ejercicio ${id}`,
  muscleGroup: ["pecho"],
  sets: 4,
  reps: 8,
  repsUnit: "count" as const,
  weightUnit: "kg" as const,
  weight: 60,
  rest: "90",
  tips: [],
  notes: "",
  completed: false,
  videos: [],
  ...overrides,
});

const baseRoutine = (): RoutineData => ({
  _id: "r1",
  userId: "u1",
  name: "Fuerza",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: ["pecho"],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e1", { completed: true }), exercise("e2")],
    },
  ],
  createdAt: "",
  updatedAt: "",
});

let location = "";
function LocationProbe() {
  location = useLocation().pathname;
  return null;
}

function setup(routine: RoutineData = baseRoutine(), token: string | null = "t") {
  const store = configureStore({
    reducer: { routine: routineReducer, user: userReducer, progress: progressReducer },
  });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine] });
  store.dispatch({ type: "routine/selectRoutine/fulfilled", payload: "r1" });
  const notifyDayComplete = vi.fn();
  const notifyPersonalRecord = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <RoutineDayCompleteContext.Provider value={{ notifyDayComplete, notifyPersonalRecord }}>
        <MemoryRouter initialEntries={["/routine"]}>
          <Routes>
            <Route path="*" element={<LocationProbe />} />
          </Routes>
          {children}
        </MemoryRouter>
      </RoutineDayCompleteContext.Provider>
    </Provider>
  );
  const hook = renderHook(() => useExerciseActions(), { wrapper });
  return { store, notifyDayComplete, notifyPersonalRecord, ...hook };
}

const calls = (url: string, method = "GET") =>
  apiClient.mock.calls.filter(([u, init]) => u === url && ((init as Init | undefined)?.method ?? "GET") === method);
const bodyOf = (url: string, method: string, index = 0) => JSON.parse(calls(url, method)[index][1].body);

/** Responde como el backend: devuelve el ejercicio actualizado o la entrada creada. */
function defaultResponder(url: string, init?: Init) {
  const body = init?.body ? JSON.parse(init.body) : {};
  if (url.startsWith("/api/exercises/") && init?.method === "PUT") return { _id: url.split("/").pop(), ...body };
  if (url === "/api/progress") return { _id: "p-new", ...body };
  return {};
}

describe("useExerciseActions", () => {
  beforeEach(() => {
    apiClient.mockReset();
    apiClient.mockImplementation(async (url: string, init?: Init) => defaultResponder(url, init));
    localStorage.clear();
    location = "";
  });
  afterEach(cleanup);

  describe("handleSave", () => {
    it("rechaza series o repeticiones inválidas sin llamar al API", async () => {
      const { result } = setup();
      const save = (data: Record<string, unknown>) => result.current.handleSave("r1", "d1", "e2", data);
      await expect(save({ sets: -1 })).rejects.toThrow("Las series no pueden ser negativas");
      await expect(save({ sets: Number("x") })).rejects.toThrow("Las series no pueden ser negativas");
      await expect(save({ sets: 2.5 })).rejects.toThrow("Las series deben ser un número entero");
      await expect(save({ reps: -2 })).rejects.toThrow("Las repeticiones no pueden ser negativas");
      await expect(save({ reps: 7.5 })).rejects.toThrow("Las repeticiones deben ser un número entero");
      await expect(save({ weight: -1 })).rejects.toThrow("El peso no puede ser negativo");
      expect(apiClient).not.toHaveBeenCalled();
    });

    it("manda peso numérico y descanso en texto aunque el formulario los dé con otro tipo", async () => {
      const { result } = setup();
      await act(() =>
        result.current.handleSave("r1", "d1", "e2", { weight: "62.5", rest: 120 } as unknown as Record<string, never>)
      );
      expect(bodyOf("/api/exercises/e2", "PUT")).toMatchObject({ weight: 62.5, rest: "120" });
      expect(bodyOf("/api/progress", "POST")).toMatchObject({ weight: 62.5 });
    });

    it("guarda el ejercicio combinando los cambios y registra el progreso", async () => {
      const { result, store } = setup();
      await act(() => result.current.handleSave("r1", "d1", "e2", { sets: 5, weight: 70 }));

      expect(bodyOf("/api/exercises/e2", "PUT")).toEqual({
        sets: 5,
        reps: 8,
        repsUnit: "count",
        rest: "90",
        weightUnit: "kg",
        weight: 70,
        notes: "",
      });
      expect(bodyOf("/api/progress", "POST")).toMatchObject({
        sets: 5,
        reps: 8,
        weight: 70,
        completed: true,
        routineId: "r1",
        routineName: "Fuerza",
        dayId: "d1",
        dayName: "Lunes",
        exerciseId: "e2",
        exerciseName: "Ejercicio e2",
      });
      expect(store.getState().progress.progress).toHaveLength(1);
    });

    it("si se guardan los cambios pero no el progreso, avisa para volver a guardar", async () => {
      apiClient.mockImplementation(async (url: string, init?: Init) => {
        if (url === "/api/progress") throw Object.assign(new Error("Network"), { status: 0 });
        return defaultResponder(url, init);
      });
      const { result, store } = setup();
      await act(async () => {
        await expect(result.current.handleSave("r1", "d1", "e2", { sets: 5 })).rejects.toMatchObject({
          message: expect.stringMatching(/progreso/i),
        });
      });
      expect(store.getState().routine.routines[0].days[0].exercises[1].sets).toBe(5);
      expect(store.getState().routine.error).toMatch(/no se pudo registrar el progreso/i);
    });

    it("cambiar solo el descanso no registra progreso", async () => {
      const { result } = setup();
      await act(() => result.current.handleSave("r1", "d1", "e2", { rest: "60" }));
      expect(bodyOf("/api/exercises/e2", "PUT").rest).toBe("60");
      expect(calls("/api/progress", "POST")).toHaveLength(0);
    });

    it("con 401 lleva a login y propaga el error", async () => {
      apiClient.mockRejectedValueOnce({ message: "Unauthorized", status: 401 });
      const { result } = setup();
      await act(async () => {
        await expect(result.current.handleSave("r1", "d1", "e2", { sets: 5 })).rejects.toMatchObject({ status: 401 });
      });
      expect(location).toBe("/login");
    });
  });

  describe("handleToggleCompleted", () => {
    const pastEntry = (weight: number, daysAgo: number) => ({
      _id: `p${daysAgo}`,
      userId: "u1",
      routineId: "r1",
      routineName: "Fuerza",
      dayId: "d1",
      dayName: "Lunes",
      exerciseId: "e2",
      exerciseName: "Ejercicio e2",
      sets: 4,
      reps: 8,
      repsUnit: "count",
      weightUnit: "kg",
      weight,
      notes: "",
      date: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
      completed: true,
    });

    it("avisa de un récord personal cuando supera la mejor marca anterior", async () => {
      const { result, store, notifyPersonalRecord } = setup();
      store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [pastEntry(55, 7), pastEntry(57.5, 3)] });
      await act(() => result.current.handleToggleCompleted("r1", "d1", "e2"));
      expect(notifyPersonalRecord).toHaveBeenCalledWith({
        kind: "weight",
        exerciseName: "Ejercicio e2",
        value: "60 kg × 8",
        previous: "57,5 kg",
      });
    });

    it("no avisa de récord la primera vez ni si iguala la marca", async () => {
      const first = setup();
      await act(() => first.result.current.handleToggleCompleted("r1", "d1", "e2"));
      expect(first.notifyPersonalRecord).not.toHaveBeenCalled();
      cleanup();

      const same = setup();
      same.store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [pastEntry(60, 3)] });
      await act(() => same.result.current.handleToggleCompleted("r1", "d1", "e2"));
      expect(same.notifyPersonalRecord).not.toHaveBeenCalled();
    });

    it("no avisa de récord si no se pudo guardar el progreso", async () => {
      apiClient.mockImplementation(async (url: string, init?: Init) => {
        if (url === "/api/progress") throw Object.assign(new Error("Network"), { status: 0 });
        return defaultResponder(url, init);
      });
      const { result, store, notifyPersonalRecord } = setup();
      store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [pastEntry(50, 3)] });
      await act(async () => {
        await result.current.handleToggleCompleted("r1", "d1", "e2").catch(() => undefined);
      });
      expect(notifyPersonalRecord).not.toHaveBeenCalled();
    });

    it("al completar el último ejercicio registra progreso, avisa del día completo y suma a la racha", async () => {
      const { result, store, notifyDayComplete } = setup();
      await act(() => result.current.handleToggleCompleted("r1", "d1", "e2"));

      expect(bodyOf("/api/exercises/e2", "PUT")).toEqual({ completed: true });
      expect(bodyOf("/api/progress", "POST")).toMatchObject({ exerciseId: "e2", completed: true, sets: 4, reps: 8 });
      expect(store.getState().routine.routines[0].days[0].exercises[1].completed).toBe(true);
      expect(notifyDayComplete).toHaveBeenCalledWith({ dayName: "Lunes", exerciseCount: 2 });
      expect(localStorage.getItem("mv_plan_streak_r1")).not.toBeNull();
    });

    it("si aún faltan ejercicios no avisa del día completo", async () => {
      const routine = baseRoutine();
      routine.days[0].exercises = [exercise("e1"), exercise("e2"), exercise("e3")];
      const { result, notifyDayComplete } = setup(routine);
      await act(() => result.current.handleToggleCompleted("r1", "d1", "e1"));
      expect(calls("/api/progress", "POST")).toHaveLength(1);
      expect(notifyDayComplete).not.toHaveBeenCalled();
      expect(localStorage.getItem("mv_plan_streak_r1")).toBeNull();
    });

    it("si no se puede registrar el progreso, desmarca el ejercicio y avisa para reintentar", async () => {
      apiClient.mockImplementation(async (url: string, init?: Init) => {
        if (url === "/api/progress") throw Object.assign(new Error("Network"), { status: 0 });
        return defaultResponder(url, init);
      });
      const { result, store, notifyDayComplete } = setup();
      let thrown: unknown;
      await act(async () => {
        try {
          await result.current.handleToggleCompleted("r1", "d1", "e2");
        } catch (err) {
          thrown = err;
        }
      });

      expect(thrown).toMatchObject({ message: expect.stringMatching(/progreso/i) });
      expect(calls("/api/exercises/e2", "PUT").map(([, init]) => JSON.parse(init.body))).toEqual([
        { completed: true },
        { completed: false },
      ]);
      expect(store.getState().routine.routines[0].days[0].exercises[1].completed).toBe(false);
      expect(store.getState().routine.error).toMatch(/progreso/i);
      expect(notifyDayComplete).not.toHaveBeenCalled();
      expect(localStorage.getItem("mv_plan_streak_r1")).toBeNull();
    });

    it("desmarcar no registra progreso ni avisa", async () => {
      const { result, store, notifyDayComplete } = setup();
      await act(() => result.current.handleToggleCompleted("r1", "d1", "e1"));
      expect(bodyOf("/api/exercises/e1", "PUT")).toEqual({ completed: false });
      expect(calls("/api/progress", "POST")).toHaveLength(0);
      expect(notifyDayComplete).not.toHaveBeenCalled();
      expect(store.getState().routine.routines[0].days[0].exercises[0].completed).toBe(false);
    });
  });

  describe("handleNewExercise", () => {
    it("pide alternativas a la IA con los ejercicios del día y cuenta el uso", async () => {
      apiClient.mockResolvedValueOnce([{ name: "Fondos" }]);
      const { result } = setup();
      let alternatives: unknown;
      await act(async () => {
        alternatives = await result.current.handleNewExercise("r1", "d1", "e2");
      });
      expect(alternatives).toEqual([{ name: "Fondos" }]);
      expect(bodyOf("/api/exercises/generate", "POST")).toEqual({
        exerciseToChangeId: "e2",
        dayExercises: [
          { _id: "e1", name: "Ejercicio e1", muscleGroup: ["pecho"], sets: 4, reps: 8 },
          { _id: "e2", name: "Ejercicio e2", muscleGroup: ["pecho"], sets: 4, reps: 8 },
        ],
      });
      expect(getUsageCount("aiRegenerateExercise")).toBe(1);
    });

    it("sin cuota local no llama al API", async () => {
      markFeatureExhausted("aiRegenerateExercise");
      const { result } = setup();
      await expect(result.current.handleNewExercise("r1", "d1", "e2")).rejects.toMatchObject({ status: 402 });
      expect(apiClient).not.toHaveBeenCalled();
    });

    it("si el servidor responde sin cuota, marca la función como agotada", async () => {
      apiClient.mockRejectedValueOnce({ message: "Límite", status: 429, code: "AI_QUOTA_EXCEEDED" });
      const { result } = setup();
      await act(async () => {
        await expect(result.current.handleNewExercise("r1", "d1", "e2")).rejects.toMatchObject({ status: 429 });
      });
      expect(canUseFeature("aiRegenerateExercise")).toBe(false);
    });
  });

  it("handleSelectExercise reemplaza el ejercicio y empieza sin videos, sin notas y sin marcar", async () => {
    const routine = baseRoutine();
    routine.days[0].exercises[1] = exercise("e2", { completed: true, notes: "Codo molesto en press" });
    const { result, store } = setup(routine);
    await act(() =>
      result.current.handleSelectExercise("r1", "d1", "e2", { name: "Fondos", muscleGroup: ["tríceps"], reps: 12 })
    );
    expect(bodyOf("/api/exercises/e2", "PUT")).toEqual({
      name: "Fondos",
      sets: 4,
      reps: 12,
      repsUnit: "count",
      weightUnit: "kg",
      weight: 60,
      rest: "90",
      tips: [],
      muscleGroup: ["tríceps"],
      notes: "",
      completed: false,
      videos: [],
    });
    expect(store.getState().routine.routines[0].days[0].exercises[1]).toMatchObject({
      name: "Fondos",
      notes: "",
      completed: false,
    });
  });

  describe("handleFetchVideos", () => {
    it("busca videos, los guarda y los asocia al ejercicio", async () => {
      apiClient.mockImplementation(async (url: string, init?: Init) => {
        if (url.startsWith("/api/videos?")) return [{ url: "https://y/1", isCurrent: true }];
        if (url === "/api/videos" && init?.method === "POST") return { _id: "v1" };
        if (url === "/api/exercises/e2") return { videos: [{ _id: "v1", url: "https://y/1", isCurrent: true }] };
        return {};
      });
      const { result, store } = setup();
      await act(() => result.current.handleFetchVideos("Press banca", "r1", "d1", "e2"));
      expect(calls("/api/videos?exerciseName=Press%20banca")).toHaveLength(1);
      expect(bodyOf("/api/exercises/e2", "PUT")).toEqual({ videos: ["v1"] });
      expect(store.getState().routine.routines[0].days[0].exercises[1].videos).toHaveLength(1);
      expect(result.current.loadingVideos).toBe(false);
    });

    it("no busca si el ejercicio ya tiene videos", async () => {
      const routine = baseRoutine();
      routine.days[0].exercises[1].videos = [{ _id: "v0", url: "https://y/0", isCurrent: true }];
      const { result } = setup(routine);
      await act(() => result.current.handleFetchVideos("Press banca", "r1", "d1", "e2"));
      expect(apiClient).not.toHaveBeenCalled();
    });

    it("si la búsqueda falla, avisa del error y no guarda una lista vacía", async () => {
      apiClient.mockImplementation(async (url: string) => {
        if (url.startsWith("/api/videos?")) throw { message: "Error al consultar YouTube", status: 502 };
        return {};
      });
      const { result } = setup();
      await expect(result.current.handleFetchVideos("Press banca", "r1", "d1", "e2")).rejects.toMatchObject({
        message: "Error al consultar YouTube",
        status: 502,
      });
      expect(calls("/api/exercises/e2", "PUT")).toHaveLength(0);
    });

    it("sin resultados no guarda una lista vacía", async () => {
      apiClient.mockImplementation(async (url: string) => (url.startsWith("/api/videos?") ? [] : {}));
      const { result } = setup();
      await act(() => result.current.handleFetchVideos("Press banca", "r1", "d1", "e2"));
      expect(calls("/api/exercises/e2", "PUT")).toHaveLength(0);
    });

    it("sin sesión lleva a login", async () => {
      const { result } = setup(baseRoutine(), null);
      await act(() => result.current.handleFetchVideos("Press banca", "r1", "d1", "e2"));
      expect(location).toBe("/login");
      expect(apiClient).not.toHaveBeenCalled();
    });
  });

  describe("handleRegenerateVideos", () => {
    it("pide un término de búsqueda", async () => {
      const { result } = setup();
      await expect(result.current.handleRegenerateVideos("   ", "r1", "d1", "e2")).rejects.toMatchObject({
        message: "Escribe un término de búsqueda.",
      });
    });

    it("avisa si no hay resultados", async () => {
      apiClient.mockResolvedValueOnce([]);
      const { result } = setup();
      await expect(result.current.handleRegenerateVideos(" remo ", "r1", "d1", "e2")).rejects.toMatchObject({
        message: 'No se encontraron videos para "remo". Prueba otro nombre o más específico.',
      });
    });

    it("si la búsqueda falla no dice que no hay videos, sino por qué falló", async () => {
      apiClient.mockRejectedValueOnce({
        message: "No hay conexión con el servidor. Comprueba tu internet.",
        code: "NETWORK_ERROR",
      });
      const { result } = setup();
      await expect(result.current.handleRegenerateVideos("remo", "r1", "d1", "e2")).rejects.toMatchObject({
        message: "No hay conexión con el servidor. Comprueba tu internet.",
      });
    });
  });

  describe("handleApplyProgression", () => {
    it("actualiza series, reps y peso sin registrar progreso", async () => {
      const { result, store } = setup();
      await act(() => result.current.handleApplyProgression("r1", "d1", "e2", { sets: 4, reps: 9, weight: 60 }));
      expect(bodyOf("/api/exercises/e2", "PUT")).toEqual({ sets: 4, reps: 9, weight: 60 });
      expect(calls("/api/progress", "POST")).toHaveLength(0);
      expect(store.getState().routine.routines[0].days[0].exercises[1].reps).toBe(9);
    });

    it("propaga el error del servidor", async () => {
      apiClient.mockImplementation(async () => {
        throw Object.assign(new Error("Peso inválido"), { status: 400 });
      });
      const { result } = setup();
      await expect(
        result.current.handleApplyProgression("r1", "d1", "e2", { sets: 4, reps: 9, weight: 60 })
      ).rejects.toMatchObject({ status: 400 });
    });
  });
});
