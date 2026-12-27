// Sin conexión, apiClient rechaza con "Failed to fetch": ningún thunk debe enseñar ese texto en inglés.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setupStore } from "./index";
import { loginUser, registerUser, setUser, updateProfile } from "./userSlice";
import { addProgress, fetchProgress } from "./progressSlice";
import { approveCoachRequest, fetchUsers } from "./userManagementSlice";
import { acceptCoachRequest, fetchClients } from "./coach/coachClientThunks";
import { fetchMyCoachOverview, requestCoach } from "./coach/athleteCoachThunks";
import type { IUser } from "../models/Users";

const OFFLINE = "No hay conexión con el servidor. Comprueba tu internet.";
const USER = { _id: "u1", username: "ana", email: "ana@x.y", role: "admin" } as unknown as IUser;

const respond = (status: number, body: unknown) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

function setup() {
  const store = setupStore();
  store.dispatch(setUser({ user: USER, token: "jwt" }));
  return store;
}

describe("mensajes de error sin conexión", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
  });
  afterEach(() => vi.restoreAllMocks());

  it("login y registro lo dicen en español", async () => {
    const store = setup();
    const login = await store.dispatch(loginUser({ email: "ana@x.y", password: "secreta1" }));
    expect(login.payload).toBe(OFFLINE);
    const register = await store.dispatch(registerUser({ username: "ana", email: "ana@x.y", password: "secreta1" }));
    expect(register.payload).toBe(OFFLINE);
    expect(store.getState().user.error).toBe(OFFLINE);
  });

  it("guardar el perfil y el progreso lo dicen en español", async () => {
    const store = setup();
    const profile = await store.dispatch(updateProfile({ username: "ana", email: "ana@x.y" }));
    expect(profile.payload).toMatchObject({ message: OFFLINE });
    const progress = await store.dispatch(fetchProgress({ force: true }));
    expect(progress.payload).toMatchObject({ message: OFFLINE });
    expect(store.getState().progress.loadError).toBe(OFFLINE);
    // Añadir progreso sin red ya no falla: se guarda en el teléfono (ver offlineSync.test.ts).
    const add = await store.dispatch(addProgress({ date: "2026-12-27T10:00:00.000Z" } as never));
    expect(addProgress.fulfilled.match(add)).toBe(true);
  });

  it("la administración lo dice en español", async () => {
    const store = setup();
    expect((await store.dispatch(fetchUsers())).payload).toMatchObject({ message: OFFLINE });
    expect((await store.dispatch(approveCoachRequest("r1"))).payload).toMatchObject({ message: OFFLINE });
    expect(store.getState().userManagement.error).toBe(OFFLINE);
  });

  it("las acciones de coach y atleta lo dicen en español", async () => {
    const store = setup();
    expect((await store.dispatch(fetchClients())).payload).toMatchObject({ message: OFFLINE });
    expect((await store.dispatch(acceptCoachRequest("u2"))).payload).toMatchObject({ message: OFFLINE });
    expect((await store.dispatch(requestCoach("c1"))).payload).toMatchObject({ message: OFFLINE });
    expect((await store.dispatch(fetchMyCoachOverview())).payload).toMatchObject({ message: OFFLINE });
  });
});

describe("mensajes del servidor", () => {
  afterEach(() => vi.restoreAllMocks());

  it("se siguen mostrando tal cual", async () => {
    const store = setup();
    respond(401, { message: "Correo o contraseña incorrectos", data: null, error: null });
    expect((await store.dispatch(loginUser({ email: "ana@x.y", password: "mala" }))).payload).toBe(
      "Correo o contraseña incorrectos"
    );
    respond(409, { message: "Ya tienes una solicitud pendiente", data: null, error: null });
    expect((await store.dispatch(requestCoach("c1"))).payload).toMatchObject({
      message: "Ya tienes una solicitud pendiente",
      status: 409,
    });
  });
});
