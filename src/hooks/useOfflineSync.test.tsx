import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../store");
const { useOfflineSync } = await import("./useOfflineSync");
const { enqueueCompletion, readQueue } = await import("../utils/offlineQueue");

function renderSync(loggedIn: boolean) {
  const store = setupStore();
  if (loggedIn) store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  renderHook(() => useOfflineSync(), { wrapper });
  return store;
}

describe("useOfflineSync", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    enqueueCompletion({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true });
  });
  afterEach(cleanup);

  it("al entrar sube lo pendiente", async () => {
    apiClient.mockResolvedValue({ completed: true });
    const store = renderSync(true);
    await waitFor(() => expect(readQueue()).toEqual([]));
    expect(store.getState().offline.pending).toBe(0);
  });

  it("sin red lo deja pendiente y lo sube al volver la red", async () => {
    apiClient.mockRejectedValue({ message: "Sin red", code: "NETWORK_ERROR" });
    const store = renderSync(true);
    await waitFor(() => expect(store.getState().offline.pending).toBe(1));
    await waitFor(() => expect(store.getState().offline.syncing).toBe(false));

    apiClient.mockResolvedValue({ completed: true });
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(readQueue()).toEqual([]));
  });

  it("si se abrió con datos guardados, los vuelve a pedir al volver la red", async () => {
    apiClient.mockResolvedValue({ completed: true });
    const store = renderSync(true);
    await waitFor(() => expect(readQueue()).toEqual([]));
    store.dispatch({ type: "offline/setStale", payload: { routines: true, progress: true } });

    apiClient.mockReset();
    apiClient.mockResolvedValue([]);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(store.getState().offline.stale).toEqual({ routines: false, progress: false }));
    const urls = apiClient.mock.calls.map(([url]) => url);
    expect(urls).toEqual(expect.arrayContaining(["/api/routines", "/api/progress"]));
  });

  it("sin sesión no envía nada", () => {
    renderSync(false);
    expect(apiClient).not.toHaveBeenCalled();
  });
});
