// Sesión cerrada en el servidor (cambio de contraseña) y token renovado al cambiarla en este dispositivo.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { store } from "./index";
import { setUser, updateProfile } from "./userSlice";
import { apiClient } from "../utils/apiClient";
import type { IUser } from "../models/Users";

const USER = { _id: "u1", username: "ana", email: "ana@x.y", role: "user" } as unknown as IUser;

const respond = (status: number, body: unknown) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

describe("revocación de sesión", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    store.dispatch(setUser({ user: USER, token: "jwt-viejo" }));
  });
  afterEach(() => vi.restoreAllMocks());

  it("un 401 en una petición autenticada cierra la sesión", async () => {
    respond(401, { message: "La sesión se cerró. Inicia sesión de nuevo.", data: null, error: null });
    await expect(apiClient("/api/routines")).rejects.toMatchObject({ status: 401 });
    expect(store.getState().user).toMatchObject({ token: null, user: null });
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("un 401 de una petición sin autenticación no cierra la sesión", async () => {
    respond(401, { message: "Correo o contraseña incorrectos", data: null, error: null });
    await expect(apiClient("/api/auth/login", { method: "POST", auth: false })).rejects.toMatchObject({ status: 401 });
    expect(store.getState().user.token).toBe("jwt-viejo");
  });

  it("cambiar la contraseña guarda el token nuevo y no lo mezcla con el usuario", async () => {
    respond(200, { message: "ok", data: { ...USER, bio: "hola", token: "jwt-nuevo" }, error: null });
    await store.dispatch(updateProfile({ password: "nueva-456", oldPassword: "vieja-123" } as never)).unwrap();
    expect(store.getState().user.token).toBe("jwt-nuevo");
    expect(localStorage.getItem("token")).toBe("jwt-nuevo");
    expect(store.getState().user.user).not.toHaveProperty("token");
    expect(store.getState().user.user).toMatchObject({ bio: "hola" });
  });

  it("editar el perfil sin token nuevo conserva el actual", async () => {
    respond(200, { message: "ok", data: { ...USER, bio: "otra" }, error: null });
    await store.dispatch(updateProfile({ bio: "otra" } as never)).unwrap();
    expect(store.getState().user.token).toBe("jwt-viejo");
  });
});
