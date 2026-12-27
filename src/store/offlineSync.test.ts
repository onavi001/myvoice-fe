import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import { NETWORK_ERROR_CODE, NETWORK_ERROR_MESSAGE } from "../utils/networkError";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("./index");
const { updateExerciseCompleted, updateExercise, fetchRoutines } = await import("./routineSlice");
const { addProgress, fetchProgress, deleteProgress, editProgress } = await import("./progressSlice");
const { syncOfflineQueue } = await import("./offlineSlice");
const { readQueue } = await import("../utils/offlineQueue");

const offline = { message: NETWORK_ERROR_MESSAGE, status: undefined, code: NETWORK_ERROR_CODE };

const routine = (): RoutineData =>
  ({
    _id: "r1",
    userId: "u1",
    name: "Rutina",
    days: [
      {
        _id: "d1",
        dayName: "Día 1",
        musclesWorked: [],
        warmupOptions: [],
        explanation: "",
        exercises: [
          { _id: "e1", name: "Sentadilla", completed: false },
          { _id: "e2", name: "Plancha", completed: false },
        ],
      },
    ],
    createdAt: "",
    updatedAt: "",
  }) as unknown as RoutineData;

const entry = {
  routineId: "r1",
  routineName: "Rutina",
  dayId: "d1",
  dayName: "Día 1",
  exerciseId: "e1",
  exerciseName: "Sentadilla",
  sets: 3,
  reps: 10,
  repsUnit: "count" as const,
  weightUnit: "kg" as const,
  weight: 20,
  notes: "",
  date: new Date("2026-12-27T10:00:00.000Z"),
  completed: true,
};

function setup() {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine()] });
  return store;
}

const exercises = (store: ReturnType<typeof setup>) =>
  store.getState().routine.routines[0].days[0].exercises.map((e) => e.completed);

/** Como el backend: el PUT devuelve el ejercicio y el POST crea la entrada con su _id (y rechaza un _id ajeno). */
function onlineBackend() {
  let n = 0;
  apiClient.mockImplementation(async (url: string, init?: { method?: string; body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}");
    if (url.startsWith("/api/exercises/") && init?.method === "PUT") {
      if ("weight" in body && typeof body.weight !== "number") throw { message: "weight debe ser número", status: 400 };
      return { _id: url.split("/").pop(), name: "Sentadilla", completed: false, ...body };
    }
    if (url === "/api/progress" && init?.method === "POST") {
      if ("_id" in body) throw { message: "_id no permitido", status: 400 };
      n += 1;
      return { ...body, _id: `p${n}`, userId: "u1" };
    }
    throw { message: "Ruta", status: 404 };
  });
}

describe("entrenar sin conexión", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
  });

  it("sin red, marcar un ejercicio y su progreso se guarda en el teléfono y se sube al volver la red", async () => {
    const store = setup();
    apiClient.mockRejectedValue(offline);

    await store
      .dispatch(updateExerciseCompleted({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true }))
      .unwrap();
    const local = await store.dispatch(addProgress(entry)).unwrap();
    expect(exercises(store)).toEqual([true, false]);
    expect(store.getState().progress.progress).toEqual([expect.objectContaining({ _id: local._id, weight: 20 })]);
    expect(store.getState().offline.pending).toBe(2);

    // Sigue sin red: no se pierde nada.
    await store.dispatch(syncOfflineQueue());
    expect(readQueue()).toHaveLength(2);

    onlineBackend();
    await store.dispatch(syncOfflineQueue());
    expect(apiClient.mock.calls.slice(-2).map(([url, init]) => [url, init.method])).toEqual([
      ["/api/exercises/e1", "PUT"],
      ["/api/progress", "POST"],
    ]);
    expect(readQueue()).toEqual([]);
    expect(store.getState().offline.pending).toBe(0);
    expect(store.getState().progress.progress).toEqual([expect.objectContaining({ _id: "p1", weight: 20 })]);
  });

  it("un error del servidor deja la cola para más tarde y uno del cliente descarta ese cambio", async () => {
    const store = setup();
    apiClient.mockRejectedValue(offline);
    await store.dispatch(updateExerciseCompleted({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true }));
    await store.dispatch(addProgress(entry));

    apiClient.mockRejectedValue({ message: "Error", status: 503 });
    await store.dispatch(syncOfflineQueue());
    expect(readQueue()).toHaveLength(2);

    // El ejercicio ya no existe (404): se descarta y sigue con la entrada de progreso.
    apiClient.mockReset();
    apiClient.mockRejectedValueOnce({ message: "No encontrado", status: 404 });
    apiClient.mockResolvedValueOnce({ ...entry, date: entry.date.toISOString(), _id: "p9", userId: "u1" });
    await store.dispatch(syncOfflineQueue());
    expect(readQueue()).toEqual([]);
  });

  it("un cambio hecho ya con red gana a la marca pendiente del mismo ejercicio", async () => {
    const store = setup();
    apiClient.mockRejectedValue(offline);
    await store.dispatch(updateExerciseCompleted({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true }));
    onlineBackend();
    await store.dispatch(updateExerciseCompleted({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: false }));
    expect(readQueue()).toEqual([]);
    expect(exercises(store)).toEqual([false, false]);
  });

  it("sin red, cambiar el peso o las repeticiones se guarda en el teléfono y se sube al volver la red", async () => {
    const store = setup();
    apiClient.mockRejectedValue(offline);
    const result = await store
      .dispatch(
        updateExercise({ routineId: "r1", dayId: "d1", exerciseId: "e1", exerciseData: { weight: 25, reps: 8 } })
      )
      .unwrap();
    expect(result.exercise).toMatchObject({ _id: "e1", name: "Sentadilla", weight: 25, reps: 8 });
    expect(store.getState().routine.routines[0].days[0].exercises[0]).toMatchObject({ weight: 25, reps: 8 });
    expect(store.getState().offline.pending).toBe(1);

    onlineBackend();
    await store.dispatch(syncOfflineQueue());
    const [url, init] = apiClient.mock.calls.slice(-1)[0] as [string, { method: string; body: string }];
    expect([url, init.method, JSON.parse(init.body)]).toEqual(["/api/exercises/e1", "PUT", { weight: 25, reps: 8 }]);
    expect(readQueue()).toEqual([]);
  });

  it("un cambio guardado ya con red no se pisa con el pendiente del mismo campo", async () => {
    const store = setup();
    apiClient.mockRejectedValue(offline);
    await store.dispatch(
      updateExercise({ routineId: "r1", dayId: "d1", exerciseId: "e1", exerciseData: { weight: 25, reps: 8 } })
    );
    onlineBackend();
    await store.dispatch(
      updateExercise({ routineId: "r1", dayId: "d1", exerciseId: "e1", exerciseData: { weight: 30 } })
    );
    expect(readQueue()).toEqual([expect.objectContaining({ data: { reps: 8 } })]);
  });

  it("al recargar rutinas y progreso mantiene lo pendiente", async () => {
    const store = setup();
    apiClient.mockRejectedValue(offline);
    await store.dispatch(updateExerciseCompleted({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true }));
    const local = await store.dispatch(addProgress(entry)).unwrap();

    apiClient.mockImplementation(async (url: string) => (url === "/api/routines" ? [routine()] : []));
    await store.dispatch(fetchRoutines({ force: true }));
    await store.dispatch(fetchProgress({ force: true }));
    expect(exercises(store)).toEqual([true, false]);
    expect(store.getState().progress.progress.map((p) => p._id)).toEqual([local._id]);
  });

  it("editar o borrar una entrada pendiente no llama al servidor con el id local", async () => {
    const store = setup();
    apiClient.mockRejectedValue(offline);
    const local = await store.dispatch(addProgress(entry)).unwrap();
    apiClient.mockReset();

    await store.dispatch(editProgress({ progressId: local._id, updatedEntry: { weight: 30 } })).unwrap();
    expect(store.getState().progress.progress[0].weight).toBe(30);
    await store.dispatch(deleteProgress(local._id)).unwrap();
    expect(store.getState().progress.progress).toEqual([]);
    expect(readQueue()).toEqual([]);
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("un error que no es de red se sigue mostrando como antes", async () => {
    const store = setup();
    apiClient.mockRejectedValue({ message: "Datos inválidos", status: 400 });
    const result = await store.dispatch(addProgress(entry));
    expect(addProgress.rejected.match(result)).toBe(true);
    expect(readQueue()).toEqual([]);
  });
});
