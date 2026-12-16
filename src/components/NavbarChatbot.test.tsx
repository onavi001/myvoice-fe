// Cierre de sesión (datos en el dispositivo), chat con el AI Coach y menú de navegación.
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../store");
const { logout } = await import("../store/userSlice");
const { default: Chatbot } = await import("./Chatbot");
const { default: Navbar } = await import("./Navbar");

type Init = { method?: string; body?: string };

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

describe("cerrar sesión", () => {
  beforeEach(() => localStorage.clear());

  it("borra del dispositivo el chat y la rutina elegida, pero no las preferencias", () => {
    const store = storeWith();
    localStorage.setItem(
      "chatbotMessages",
      JSON.stringify([{ id: "1", query: "me duele la rodilla", response: "..." }])
    );
    localStorage.setItem("routineId", "r1");
    localStorage.setItem("dayId", "d1");
    localStorage.setItem("mv_progress_selected_routine", "r1");
    localStorage.setItem("mv_reminders_enabled", "true");

    store.dispatch(logout());

    for (const key of ["chatbotMessages", "routineId", "dayId", "mv_progress_selected_routine", "token"]) {
      expect(localStorage.getItem(key)).toBeNull();
    }
    expect(localStorage.getItem("mv_reminders_enabled")).toBe("true");
  });

  it("arrancar sin sesión no borra nada", () => {
    localStorage.setItem("mv_reminders_enabled", "true");
    localStorage.setItem("routineId", "r1");
    const store = setupStore();
    store.dispatch({ type: "user/setUser", payload: { user: null, token: null } });
    expect(localStorage.getItem("routineId")).toBe("r1");
  });
});

describe("chat con el AI Coach", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function renderChat() {
    const store = storeWith();
    store.dispatch({ type: "routine/selectRoutine/fulfilled", payload: "r1" });
    render(
      <Provider store={store}>
        <MemoryRouter>
          <Chatbot onClose={() => {}} />
        </MemoryRouter>
      </Provider>
    );
  }

  it("envía la pregunta con la rutina y las últimas respuestas, y muestra la respuesta", async () => {
    localStorage.setItem(
      "chatbotMessages",
      JSON.stringify(["1", "2", "3", "4"].map((id) => ({ id, query: `q${id}`, response: `r${id}` })))
    );
    apiClient.mockResolvedValue({ content: "Haz 3 series de remo." });
    renderChat();
    await userEvent.type(screen.getByRole("textbox", { name: "Mensaje para el AI Coach" }), "  ¿Qué hago hoy?  ");
    await userEvent.click(screen.getByRole("button", { name: "Enviar" }));

    const log = within(screen.getByRole("log", { name: "Conversación con el AI Coach" }));
    expect(await log.findByText("Haz 3 series de remo.")).toBeTruthy();
    const [url, init] = apiClient.mock.calls[0] as [string, Init];
    expect(url).toBe("/api/chatBot");
    expect(JSON.parse(init.body!)).toEqual({
      prompt: "¿Qué hago hoy?",
      selectedRoutineId: "r1",
      chatHistory: [
        { query: "q2", response: "r2" },
        { query: "q3", response: "r3" },
        { query: "q4", response: "r4" },
      ],
      // El servidor calcula "hoy" con el día del usuario, no con el suyo (UTC).
      timezoneOffset: new Date().getTimezoneOffset(),
    });
    expect((screen.getByRole("textbox", { name: "Mensaje para el AI Coach" }) as HTMLTextAreaElement).value).toBe("");
  });

  it("si falla, lo avisa y conserva la pregunta para reintentar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    apiClient.mockRejectedValue({ message: "Límite de IA alcanzado", status: 429 });
    renderChat();
    const box = screen.getByRole("textbox", { name: "Mensaje para el AI Coach" }) as HTMLTextAreaElement;
    await userEvent.type(box, "Rutina de espalda");
    await userEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Límite de IA alcanzado");
    expect(box.value).toBe("Rutina de espalda");
  });
});

describe("menú de navegación", () => {
  afterEach(cleanup);

  function renderNavbar(role: string) {
    const store = storeWith(role);
    const Shell = () => {
      return (
        <>
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
        </>
      );
    };
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/routine"]}>
          <NavbarWithRouter />
          <Shell />
        </MemoryRouter>
      </Provider>
    );
  }

  function NavbarWithRouter() {
    const noop = () => {};
    return (
      <Navbar
        onMyRoutine={noop}
        onNewRoutine={noop}
        onProgress={noop}
        onAdmin={noop}
        onLogout={noop}
        onGenerateRoutine={noop}
      />
    );
  }

  it("a un admin no le ofrece buscar coach, que lo devolvería a inicio", async () => {
    renderNavbar("admin");
    await userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    const menu = within(screen.getByRole("group", { name: "Menú" }));
    expect(menu.getByRole("button", { name: /Admin/ })).toBeTruthy();
    expect(menu.queryByRole("button", { name: /Buscar coach|Mi coach/ })).toBeNull();
  });

  it("un usuario ve buscar coach y el menú se cierra con Escape o al navegar", async () => {
    renderNavbar("user");
    await userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    expect(screen.getByRole("button", { name: /Buscar coach/ })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("group", { name: "Menú" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    await userEvent.click(screen.getByRole("button", { name: /Tu opinión/ }));
    expect(screen.getByText("Página /tu-opinion")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Menú" })).toBeNull();
  });
});
