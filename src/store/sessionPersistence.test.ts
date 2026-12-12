import { beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: vi.fn(),
}));

const { loginUser, logout, verifyUser, clearUserCoachLink } = await import("./userSlice");
const { setupStore } = await import("./index");

const USER = { _id: "u1", username: "navi", email: "n@n.n", role: "user", coachId: "c1" };
const cachedUser = () => JSON.parse(sessionStorage.getItem("mv_user_session") ?? "null");

// En la app el estado inicial sale del storage; aquí lo precargamos igual.
const makeStore = (token: string | null = null) =>
  setupStore({ user: { user: null, token, loading: false, error: null } });

describe("persistencia de sesión (listener)", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it("login guarda el token y cachea el usuario; logout borra ambos", async () => {
    apiClient.mockResolvedValue({ token: "jwt-1", user: USER });
    const store = makeStore();
    await store.dispatch(loginUser({ email: "n@n.n", password: "x" }));
    expect(localStorage.getItem("token")).toBe("jwt-1");
    expect(cachedUser()).toMatchObject({ _id: "u1" });

    store.dispatch(logout());
    expect(localStorage.getItem("token")).toBeNull();
    expect(cachedUser()).toBeNull();
  });

  it("guarda el token renovado que devuelve /verify", async () => {
    localStorage.setItem("token", "viejo");
    apiClient.mockResolvedValue({ user: USER, token: "renovado" });
    const store = makeStore("viejo");
    await store.dispatch(verifyUser());
    expect(store.getState().user.token).toBe("renovado");
    expect(localStorage.getItem("token")).toBe("renovado");
  });

  it("un 401 en /verify cierra la sesión guardada", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 60_000); // saltar el debounce de verify entre tests
    localStorage.setItem("token", "expirado");
    apiClient.mockRejectedValue({ message: "Token inválido", status: 401 });
    const store = makeStore("expirado");
    await store.dispatch(verifyUser());
    expect(store.getState().user.token).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("los cambios del usuario actualizan la caché", async () => {
    apiClient.mockResolvedValue({ token: "jwt-1", user: USER });
    const store = makeStore();
    await store.dispatch(loginUser({ email: "n@n.n", password: "x" }));
    store.dispatch(clearUserCoachLink());
    expect(cachedUser().coachId).toBeUndefined();
  });
});
