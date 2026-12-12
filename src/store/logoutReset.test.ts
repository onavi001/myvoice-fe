// Al cerrar sesión no deben quedar en memoria datos de la cuenta anterior.
import { describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import type { IUser } from "../models/Users";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("./index");
const { logout, setUser } = await import("./userSlice");
const { fetchMyCoachOverview } = await import("./coachSlice");

const USER = { _id: "u1", username: "ana", email: "ana@x.y", role: "user", coachId: "c1" } as unknown as IUser;
const coach = { _id: "c1", username: "Coach Leo" };

describe("cerrar sesión", () => {
  it("descarta rutinas, progreso, perfil de entrenamiento y coach", () => {
    const store = setupStore();
    const initial = store.getState();
    store.dispatch(setUser({ user: USER, token: "t" }));
    store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [{ _id: "r1" } as RoutineData] });
    store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [{ _id: "p1" }] });
    store.dispatch({ type: "trainingProfile/fetch/fulfilled", payload: { experienceLevel: "beginner" } });
    store.dispatch({
      type: "coach/fetchMyCoachOverview/fulfilled",
      payload: { status: "assigned", coach, assignedRoutineCount: 1 },
    });
    expect(store.getState().routine).not.toEqual(initial.routine);
    expect(store.getState().coach).not.toEqual(initial.coach);

    store.dispatch(logout());

    const { user, ...rest } = store.getState();
    const { user: initialUser, ...initialRest } = initial;
    expect(rest).toEqual(initialRest);
    expect(user).toMatchObject({ user: null, token: null });
    expect(initialUser).toBeDefined();
  });

  it("la siguiente cuenta carga su propio coach en vez de ver el anterior", async () => {
    const store = setupStore();
    store.dispatch(setUser({ user: USER, token: "t" }));
    apiClient.mockResolvedValueOnce({ status: "assigned", coach, assignedRoutineCount: 1 });
    await store.dispatch(fetchMyCoachOverview());

    store.dispatch(logout());
    store.dispatch(setUser({ user: { ...USER, _id: "u2", coachId: undefined }, token: "t2" }));
    apiClient.mockResolvedValueOnce({ status: "none" });
    await store.dispatch(fetchMyCoachOverview());

    expect(store.getState().coach.myCoachOverview).toEqual({ status: "none" });
    expect(apiClient).toHaveBeenCalledTimes(2);
  });
});

describe("resumen de mi coach", () => {
  it("sin force no repite la carga; con force la renueva", async () => {
    apiClient.mockReset();
    const store = setupStore();
    apiClient.mockResolvedValueOnce({ status: "none" });
    await store.dispatch(fetchMyCoachOverview());
    await store.dispatch(fetchMyCoachOverview());
    expect(apiClient).toHaveBeenCalledTimes(1);

    apiClient.mockResolvedValueOnce({ status: "assigned", coach, assignedRoutineCount: 2 });
    await store.dispatch(fetchMyCoachOverview({ force: true }));
    expect(apiClient).toHaveBeenCalledTimes(2);
    expect(store.getState().coach.myCoachOverview).toMatchObject({ status: "assigned", assignedRoutineCount: 2 });
  });

  it("no lanza una segunda petición mientras otra está en curso", async () => {
    apiClient.mockReset();
    const store = setupStore();
    let resolve: (v: unknown) => void = () => {};
    apiClient.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const first = store.dispatch(fetchMyCoachOverview({ force: true }));
    await store.dispatch(fetchMyCoachOverview({ force: true }));
    resolve({ status: "none" });
    await first;
    expect(apiClient).toHaveBeenCalledTimes(1);
  });
});
