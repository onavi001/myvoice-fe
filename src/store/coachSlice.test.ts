import { describe, expect, it } from "vitest";
import type { IUser } from "../models/Users";
import reducer, {
  acceptCoachRequest,
  assignRoutine,
  clearClientData,
  fetchClientProfile,
  fetchClientProgress,
  fetchClients,
  fetchCoachByCode,
  fetchCoachProfile,
  fetchCoachRequests,
  fetchMyCoachOverview,
  leaveCoach,
  markAssignmentSeen,
  rejectCoachRequest,
  removeClient,
  requestCoach,
} from "./coachSlice";

const init = () => reducer(undefined, { type: "@@init" });
const err = { message: "falló" };
const user = (id: string) => ({ _id: id, username: id, email: `${id}@x.y` }) as unknown as IUser;
const request = (id: string, userId: string) => ({
  _id: id,
  userId: user(userId),
  coachId: "c1",
  status: "pending" as const,
  createdAt: "",
});

describe("coach reducer", () => {
  it("las operaciones generales usan loading y error compartidos", () => {
    let state = reducer(init(), fetchClients.pending("r", undefined));
    expect(state).toMatchObject({ loading: true, error: null });
    state = reducer(state, fetchClients.fulfilled([{ _id: "u1" }] as never, "r", undefined));
    expect(state).toMatchObject({ loading: false, clients: [{ _id: "u1" }] });
    state = reducer(state, requestCoach.pending("r", "c1"));
    state = reducer(state, requestCoach.rejected(null, "r", "c1", err));
    expect(state).toMatchObject({ loading: false, error: "falló" });
    state = reducer(state, fetchClientProfile.pending("r", "u1"));
    expect(state.error).toBeNull();
  });

  it("progreso del cliente y perfil de coach tienen su propio indicador de carga", () => {
    let state = reducer(init(), fetchClientProgress.pending("r", "u1"));
    expect(state).toMatchObject({ clientProgressLoading: true, loading: false });
    state = reducer(state, fetchClientProgress.rejected(null, "r", "u1", err));
    expect(state).toMatchObject({ clientProgressLoading: false, error: "falló" });
    state = reducer(state, fetchCoachProfile.pending("r", undefined));
    expect(state).toMatchObject({ coachProfileLoading: true, loading: false, error: null });
    state = reducer(state, fetchCoachProfile.fulfilled({ code: "ABC" } as never, "r", undefined));
    expect(state).toMatchObject({ coachProfileLoading: false, coachProfile: { code: "ABC" } });
  });

  it("buscar coach por código limpia la vista previa anterior", () => {
    let state = reducer(init(), fetchCoachByCode.fulfilled({ code: "A" } as never, "r", "A"));
    state = reducer(state, fetchCoachByCode.pending("r", "B"));
    expect(state.coachCodePreview).toBeNull();
  });

  it("aceptar y rechazar solicitudes", () => {
    let state = reducer(
      init(),
      fetchCoachRequests.fulfilled([request("q1", "u1"), request("q2", "u2")], "r", undefined)
    );
    state = reducer(state, acceptCoachRequest.fulfilled(user("u1"), "r", "q1"));
    expect(state.clients.map((c) => c._id)).toEqual(["u1"]);
    expect(state.requests.map((q) => q._id)).toEqual(["q2"]);
    state = reducer(state, rejectCoachRequest.fulfilled(request("q2", "u2"), "r", "q2"));
    expect(state.requests).toEqual([]);
  });

  it("asignar rutina y quitar cliente seleccionado", () => {
    let state = reducer(init(), fetchClientProfile.fulfilled(user("u1"), "r", "u1"));
    state = reducer(state, assignRoutine.fulfilled({ _id: "rt" } as never, "r", {} as never));
    expect(state.clientRoutines).toHaveLength(1);
    state = reducer(state, removeClient.fulfilled({ clientId: "u1" } as never, "r", "u1"));
    expect(state).toMatchObject({ selectedClient: null, clientRoutines: [], clientProgress: [] });
  });

  it("vista del atleta: asignaciones vistas y dejar al coach", () => {
    const overview = {
      status: "assigned",
      pendingAssignments: [{ routineId: "a" }, { routineId: "b" }],
    } as never;
    let state = reducer(init(), fetchMyCoachOverview.fulfilled(overview, "r", undefined));
    state = reducer(state, markAssignmentSeen.fulfilled("a", "r", "a"));
    expect(state.myCoachOverview).toMatchObject({ pendingAssignments: [{ routineId: "b" }] });
    state = reducer(state, leaveCoach.fulfilled({ action: "left" } as never, "r", undefined));
    expect(state.myCoachOverview).toEqual({ status: "none" });
  });

  it("clearClientData limpia la ficha del cliente", () => {
    let state = reducer(init(), fetchClientProfile.fulfilled(user("u1"), "r", "u1"));
    state = reducer(state, clearClientData());
    expect(state).toMatchObject({ selectedClient: null, clientRoutines: [], clientProgress: [] });
  });
});
