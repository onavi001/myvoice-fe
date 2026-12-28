// Navegación principal: pestañas (Rutina, Progreso, Coach IA, Más), la pantalla «Más» y el encabezado.
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
const { default: Layout } = await import("../layout");
const { default: Navbar } = await import("../Navbar");
const { default: More } = await import("../../pages/More");
const { default: RoutineSelector } = await import("../routine/RoutineSelector");
const { AppChatProvider } = await import("../../contexts/AppChatProvider");

function storeWith(role = "user", extra: Record<string, unknown> = {}) {
  const store = setupStore();
  store.dispatch({
    type: "user/setUser",
    payload: { user: { _id: "u1", username: "Ana", role, ...extra }, token: "t" },
  });
  return store;
}

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

function renderApp(path: string, role = "user", extra: Record<string, unknown> = {}) {
  const store = storeWith(role, extra);
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <AppChatProvider>
          <Navbar />
          <Layout>
            <Routes>
              <Route path="/mas" element={<More />} />
              <Route path="*" element={<Where />} />
            </Routes>
          </Layout>
        </AppChatProvider>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const tabs = () => within(screen.getByRole("navigation", { name: "Principal" }));

beforeEach(() => {
  localStorage.clear();
  apiClient.mockReset();
  apiClient.mockResolvedValue([]);
});
afterEach(cleanup);

describe("pestañas", () => {
  it("muestra Rutina, Progreso, Coach IA y Más, y marca la pantalla actual", async () => {
    renderApp("/routine");
    expect(tabs().getByRole("link", { name: "Rutina" }).getAttribute("aria-current")).toBe("page");
    expect(tabs().getByRole("link", { name: "Progreso" }).getAttribute("aria-current")).toBeNull();
    expect(tabs().getByRole("button", { name: "Coach IA" })).toBeTruthy();
    expect(tabs().getByRole("link", { name: "Más" })).toBeTruthy();

    await userEvent.click(tabs().getByRole("link", { name: "Progreso" }));
    expect(screen.getByText("Página /progress")).toBeTruthy();
    expect(tabs().getByRole("link", { name: "Progreso" }).getAttribute("aria-current")).toBe("page");
  });

  it("Coach IA abre el chat en vez del botón flotante", async () => {
    renderApp("/routine");
    const coach = tabs().getByRole("button", { name: "Coach IA" });
    expect(coach.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(coach);
    expect(screen.getByRole("textbox", { name: "Mensaje para el Coach IA" })).toBeTruthy();
    expect(coach.getAttribute("aria-expanded")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Cerrar chat" }));
    expect(screen.queryByRole("textbox", { name: "Mensaje para el Coach IA" })).toBeNull();
  });

  it("no aparecen al crear o editar una rutina", () => {
    renderApp("/routine-AI");
    expect(screen.queryByRole("navigation", { name: "Principal" })).toBeNull();
  });
});

describe("encabezado", () => {
  it("ya no tiene el menú de tres rayas ni el botón de IA", () => {
    renderApp("/routine");
    expect(screen.queryByRole("button", { name: /Abrir menú/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Crear rutina con inteligencia artificial/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Ir a mi rutina" })).toBeTruthy();
  });
});

describe("pantalla Más", () => {
  it("agrupa entrenar, coach y cuenta, y lleva a cada pantalla", async () => {
    renderApp("/mas");
    expect(tabs().getByRole("link", { name: "Más" }).getAttribute("aria-current")).toBe("page");
    const entrenar = within(screen.getByRole("region", { name: "Entrenar" }));
    expect(entrenar.getByRole("button", { name: /Nueva rutina/ })).toBeTruthy();
    expect(entrenar.getByRole("button", { name: /Mis medallas/ })).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Coach" })).getByRole("button", { name: /Buscar coach/ })
    ).toBeTruthy();
    expect(
      within(screen.getByRole("region", { name: "Coach" })).getByRole("button", { name: /Ser coach/ })
    ).toBeTruthy();
    const cuenta = within(screen.getByRole("region", { name: "Cuenta" }));
    expect(cuenta.queryByRole("button", { name: /Admin/ })).toBeNull();

    await userEvent.click(entrenar.getByRole("button", { name: /Crear rutina con IA/ }));
    expect(screen.getByText("Página /routine-AI")).toBeTruthy();
  });

  it("a un admin le muestra Admin y no buscar coach", () => {
    renderApp("/mas", "admin");
    expect(within(screen.getByRole("region", { name: "Cuenta" })).getByRole("button", { name: /Admin/ })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Coach" })).toBeNull();
  });

  it("un coach ve sus clientes y quien tiene coach ve «Mi coach»", async () => {
    renderApp("/mas", "coach");
    await userEvent.click(screen.getByRole("button", { name: /Mis clientes/ }));
    expect(screen.getByText("Página /coach")).toBeTruthy();
    cleanup();
    renderApp("/mas", "user", { coachId: "c1" });
    expect(screen.getByRole("button", { name: /Mi coach/ })).toBeTruthy();
  });

  it("cerrar sesión borra la sesión y lleva al login", async () => {
    const store = renderApp("/mas");
    await userEvent.click(screen.getByRole("button", { name: /Cerrar sesión/ }));
    expect(store.getState().user.token).toBeNull();
    expect(screen.getByText("Página /login")).toBeTruthy();
  });
});

describe("selector de rutinas", () => {
  it("tiene un botón «+ Nueva» que lleva a crear otra rutina", async () => {
    const store = storeWith();
    store.dispatch({
      type: "routine/fetchRoutines/fulfilled",
      payload: [{ _id: "r1", userId: "u1", name: "Fuerza", days: [], createdAt: "", updatedAt: "" }],
    });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/routine"]}>
          <RoutineSelector selectedDayId={null} setSelectedDayId={() => {}} setSelectedDay={() => {}} />
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    await userEvent.click(screen.getByRole("button", { name: "Nueva rutina" }));
    expect(screen.getByText("Página /routine-form")).toBeTruthy();
  });

  it("tiene «Editar» para la rutina elegida, que lleva a editarla", async () => {
    const store = storeWith();
    store.dispatch({
      type: "routine/fetchRoutines/fulfilled",
      payload: [{ _id: "r1", userId: "u1", name: "Fuerza", days: [], createdAt: "", updatedAt: "" }],
    });
    store.dispatch({ type: "routine/selectRoutine/fulfilled", payload: "r1" });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/routine"]}>
          <RoutineSelector selectedDayId={null} setSelectedDayId={() => {}} setSelectedDay={() => {}} />
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    await userEvent.click(await screen.findByRole("button", { name: "Editar rutina Fuerza" }));
    expect(screen.getByText("Página /routine-edit/r1")).toBeTruthy();
  });
});
