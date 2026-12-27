import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import { NETWORK_ERROR_CODE, NETWORK_ERROR_MESSAGE } from "../utils/networkError";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("./index");
const { verifyUser, logout } = await import("./userSlice");
const { fetchRoutines, updateExerciseCompleted } = await import("./routineSlice");
const { addProgress, fetchProgress } = await import("./progressSlice");

const offline = { message: NETWORK_ERROR_MESSAGE, status: undefined, code: NETWORK_ERROR_CODE };
const USER = {
  _id: "u1",
  username: "ana",
  email: "ana@correo.es",
  role: "user",
  notes: "privado",
  createdAt: "2026-12-01",
};

const routine = (): RoutineData =>
  ({
    _id: "r1",
    userId: "u1",
    name: "Rutina",
    days: [{ _id: "d1", dayName: "Día 1", exercises: [{ _id: "e1", name: "Sentadilla", completed: false }] }],
    createdAt: "",
    updatedAt: "",
  }) as unknown as RoutineData;

const progressEntry = (id: string, date: string) => ({
  _id: id,
  userId: "u1",
  routineId: "r1",
  routineName: "Rutina",
  dayId: "d1",
  dayName: "Día 1",
  exerciseId: "e1",
  exerciseName: "Sentadilla",
  sets: 3,
  reps: 10,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 20,
  notes: "",
  date,
  completed: true,
});

let clock = Date.now();
/** verifyUser ignora llamadas seguidas (15 s): cada prueba avanza el reloj. */
function nextVerifyWindow() {
  clock += 60_000;
  vi.setSystemTime(clock);
}

/** Como al abrir la app: token en el teléfono, sin usuario en memoria (la caché de sesión se pierde al cerrar). */
function coldStart() {
  localStorage.setItem("token", "jwt");
  sessionStorage.clear();
  return setupStore({ user: { user: null, token: "jwt", loading: false, error: null } });
}

/** Una sesión con conexión que deja guardado lo necesario para abrir sin red. */
async function onlineSession() {
  apiClient.mockImplementation(async (url: string) => {
    if (url === "/api/auth/verify") return { user: USER };
    if (url === "/api/routines") return [routine()];
    if (url === "/api/progress") return [progressEntry("p1", "2026-12-26T10:00:00.000Z")];
    throw { message: "Ruta", status: 404 };
  });
  const store = coldStart();
  await store.dispatch(verifyUser());
  await store.dispatch(fetchRoutines());
  await store.dispatch(fetchProgress());
  return store;
}

describe("abrir la app sin conexión", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    nextVerifyWindow();
    apiClient.mockReset();
    localStorage.clear();
    sessionStorage.clear();
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ["sin red", offline],
    ["si el servidor tarda", { message: "Tardó", status: 408 }],
    ["si el servidor falla", { message: "Caído", status: 503 }],
  ])("%s no cierra la sesión y recupera el usuario guardado", async (_, error) => {
    await onlineSession();
    nextVerifyWindow();
    apiClient.mockRejectedValue(error);
    const store = coldStart();
    await store.dispatch(verifyUser());
    expect(store.getState().user.token).toBe("jwt");
    expect(localStorage.getItem("token")).toBe("jwt");
    expect(store.getState().user.user).toMatchObject({ _id: "u1", username: "ana", role: "user" });
    expect(store.getState().user.error).toBeNull();
  });

  it("el usuario guardado en el teléfono no incluye el correo ni las notas", async () => {
    await onlineSession();
    const stored = localStorage.getItem("mv_offline_user") ?? "";
    expect(stored).toContain("ana");
    expect(stored).not.toContain("ana@correo.es");
    expect(stored).not.toContain("privado");
  });

  it("un token rechazado sigue cerrando la sesión", async () => {
    await onlineSession();
    nextVerifyWindow();
    apiClient.mockRejectedValue({ message: "Token inválido", status: 401 });
    const store = coldStart();
    await store.dispatch(verifyUser());
    expect(store.getState().user.token).toBeNull();
  });

  it("muestra las rutinas y el progreso guardados, con lo marcado sin conexión", async () => {
    const first = await onlineSession();
    apiClient.mockRejectedValue(offline);
    await first.dispatch(updateExerciseCompleted({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true }));
    const local = await first
      .dispatch(addProgress({ ...progressEntry("x", "2026-12-27T10:00:00.000Z"), _id: undefined } as never))
      .unwrap();

    const store = coldStart();
    await store.dispatch(fetchRoutines());
    await store.dispatch(fetchProgress());
    expect(store.getState().routine.status).toBe("succeeded");
    expect(store.getState().routine.routines[0].days[0].exercises[0].completed).toBe(true);
    expect(store.getState().progress.progress.map((p) => p._id)).toEqual(["p1", local._id]);
    expect(store.getState().offline.stale).toEqual({ routines: true, progress: true });
  });

  it("al volver a cargar con red deja de usar lo guardado", async () => {
    await onlineSession();
    apiClient.mockRejectedValue(offline);
    const store = coldStart();
    await store.dispatch(fetchRoutines());
    expect(store.getState().offline.stale.routines).toBe(true);

    apiClient.mockResolvedValue([{ ...routine(), name: "Renombrada" }]);
    await store.dispatch(fetchRoutines({ force: true }));
    expect(store.getState().routine.routines[0].name).toBe("Renombrada");
    expect(store.getState().offline.stale.routines).toBe(false);
  });

  it("la recarga en segundo plano no muestra el cargador ni cambia la rutina abierta", async () => {
    await onlineSession();
    apiClient.mockRejectedValue(offline);
    const store = coldStart();
    await store.dispatch(fetchRoutines());
    const second = { ...routine(), _id: "r2", name: "Otra" };
    store.dispatch({
      type: "routine/fetchRoutines/fulfilled",
      payload: [routine(), second],
      meta: { arg: { silent: true } },
    });
    store.dispatch({ type: "routine/selectRoutine/fulfilled", payload: "r2" });

    let resolve: (value: RoutineData[]) => void = () => {};
    apiClient.mockImplementation(() => new Promise((r) => (resolve = r)));
    const reload = store.dispatch(fetchRoutines({ force: true, silent: true }));
    expect(store.getState().routine.loading).toBe(false);
    resolve([routine(), second]);
    await reload;
    expect(store.getState().routine.selectedRoutineId).toBe("r2");
  });

  it("sin nada guardado, el error se muestra como antes", async () => {
    apiClient.mockRejectedValue(offline);
    const store = coldStart();
    const result = await store.dispatch(fetchRoutines());
    expect(fetchRoutines.rejected.match(result)).toBe(true);
    expect(store.getState().routine.status).toBe("failed");
  });

  it("cerrar sesión borra lo guardado para abrir sin red", async () => {
    const store = await onlineSession();
    store.dispatch(logout());
    expect(localStorage.getItem("mv_offline_user")).toBeNull();
    expect(localStorage.getItem("mv_offline_routines")).toBeNull();
    expect(localStorage.getItem("mv_offline_progress")).toBeNull();
  });
});
