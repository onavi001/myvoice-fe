import { act, cleanup, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../store");
const { default: OfflineNotice } = await import("./OfflineNotice");

function setOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => value });
}

function renderNotice(pending = 0) {
  const store = setupStore();
  store.dispatch({ type: "offline/setPending", payload: pending });
  render(
    <Provider store={store}>
      <OfflineNotice />
    </Provider>
  );
}

describe("OfflineNotice", () => {
  beforeEach(() => setOnline(true));
  afterEach(() => {
    cleanup();
    setOnline(true);
  });

  it("sin red explica que se puede seguir entrenando", () => {
    setOnline(false);
    renderNotice();
    expect(screen.getByRole("status").textContent).toContain("puedes seguir marcando ejercicios");
  });

  it("con cambios pendientes dice cuántos faltan por subir", () => {
    renderNotice(3);
    expect(screen.getByRole("status").textContent).toContain("3 cambios guardados en el teléfono");
  });

  it("con red y sin pendientes no muestra nada, y reacciona al perder la red", () => {
    renderNotice();
    expect(screen.queryByRole("status")).toBeNull();
    act(() => {
      setOnline(false);
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
