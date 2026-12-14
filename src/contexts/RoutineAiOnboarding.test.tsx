import { act, cleanup, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../utils/apiClient", () => ({ apiClient: vi.fn(), setUnauthorizedHandler: () => {} }));

const { setupStore } = await import("../store");
const { RoutineAiOnboardingProvider } = await import("./RoutineAiOnboardingProvider");

const routine = { _id: "r1", userId: "u1", name: "Fuerza", days: [], createdAt: "", updatedAt: "" };

function renderProvider() {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/routine"]}>
        <RoutineAiOnboardingProvider>
          <p>App</p>
        </RoutineAiOnboardingProvider>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

/** El overlay se carga con lazy(): se deja tiempo a que resuelva antes de comprobar que no está. */
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
const guide = () => screen.queryByRole("dialog", { name: "¡Bienvenido a My Voice!" });

describe("guía inicial de la rutina con IA", () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it("no aparece mientras se cargan las rutinas ni a quien ya tiene alguna", async () => {
    const store = renderProvider();
    await settle();
    expect(guide()).toBeNull();

    act(() => {
      store.dispatch({ type: "routine/fetchRoutines/pending" });
    });
    await settle();
    expect(guide()).toBeNull();

    act(() => {
      store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine] });
    });
    await settle();
    expect(guide()).toBeNull();
  });

  it("no aparece si no se pudieron cargar las rutinas", async () => {
    const store = renderProvider();
    act(() => {
      store.dispatch({ type: "routine/fetchRoutines/rejected", payload: { message: "Failed to fetch" } });
    });
    await settle();
    expect(guide()).toBeNull();
  });

  it("aparece a un usuario nuevo cuando se confirma que no tiene rutinas", async () => {
    const store = renderProvider();
    act(() => {
      store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [] });
    });
    expect(await screen.findByRole("dialog", { name: "¡Bienvenido a My Voice!" })).toBeTruthy();
  });
});
