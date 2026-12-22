// La raíz "/" muestra la presentación pública solo en la web; en la app instalada va directo a entrar.
import { cleanup, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const native = vi.hoisted(() => ({ value: false }));

vi.mock("@capacitor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@capacitor/core")>();
  return {
    ...actual,
    Capacitor: {
      ...actual.Capacitor,
      isNativePlatform: () => native.value,
      getPlatform: () => (native.value ? "android" : "web"),
    },
  };
});

const { setupStore } = await import("../store");
const { default: StartPage } = await import("./StartPage");

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

function renderStart(loggedIn: boolean) {
  const store = setupStore();
  if (loggedIn) store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", username: "Ana" }, token: "t" } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route path="/" element={<StartPage />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe("página de inicio", () => {
  afterEach(() => {
    cleanup();
    native.value = false;
    localStorage.clear();
  });

  it("en la web muestra la presentación con el enlace de descarga", () => {
    renderStart(false);
    expect(screen.getByText(/Descargar gratis/)).toBeTruthy();
  });

  it("en la app Android, la primera vez muestra la bienvenida", () => {
    native.value = true;
    renderStart(false);
    expect(screen.getByText("Página /bienvenida")).toBeTruthy();
    expect(screen.queryByText(/Descargar gratis/)).toBeNull();
  });

  it("en la app Android, si ya hubo una cuenta en el teléfono va directo al login", () => {
    native.value = true;
    localStorage.setItem("mv_device_has_account", "true");
    renderStart(false);
    expect(screen.getByText("Página /login")).toBeTruthy();
  });

  it("en la app Android con sesión va a inicio", () => {
    native.value = true;
    renderStart(true);
    expect(screen.getByText("Página /home")).toBeTruthy();
  });
});
