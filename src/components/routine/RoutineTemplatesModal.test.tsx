import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
const { ROUTINE_TEMPLATES } = await import("../../data/routineTemplates");
const { default: RoutineTemplatesModal } = await import("./RoutineTemplatesModal");

type Init = { method?: string; body?: string };
const calls = (method: string, pattern: RegExp) =>
  (apiClient.mock.calls as [string, Init?][]).filter(
    ([url, init]) => (init?.method ?? "GET") === method && pattern.test(url)
  );

function renderModal() {
  const onClose = vi.fn();
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/routine"]}>
        <Routes>
          <Route path="/routine" element={<RoutineTemplatesModal onClose={onClose} />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return { onClose, store };
}

const template = ROUTINE_TEMPLATES[0];

describe("RoutineTemplatesModal", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(cleanup);

  it("crea la rutina y sus días sin mandar ids de ejercicio", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/routines" && init?.method === "POST") return { _id: "r9", name: template.draft.name, days: [] };
      if (url === "/api/routines/r9/days") return { _id: `d-${Math.random()}`, ...JSON.parse(init?.body ?? "{}") };
      return {};
    });
    const { onClose, store } = renderModal();
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: `Usar plantilla ${template.name}` })[0]);

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    const dayBodies = calls("POST", /\/api\/routines\/r9\/days$/).map(([, init]) => JSON.parse(init?.body ?? "{}"));
    expect(dayBodies).toHaveLength(template.draft.days.length);
    for (const day of dayBodies) {
      expect(day.exercises.length).toBeGreaterThan(0);
      for (const ex of day.exercises) expect(ex).not.toHaveProperty("_id");
    }
    expect(store.getState().routine.routines.find((r) => r._id === "r9")?.days).toHaveLength(
      template.draft.days.length
    );
  });

  it("si falla un día, muestra el error y borra la rutina a medio crear", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/routines" && init?.method === "POST") return { _id: "r9", name: template.draft.name, days: [] };
      if (url === "/api/routines/r9/days") throw { message: "Datos de día inválidos", status: 400 };
      return {};
    });
    const { onClose, store } = renderModal();
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: `Usar plantilla ${template.name}` })[0]);

    expect((await screen.findByRole("alert")).textContent).toContain("Datos de día inválidos");
    expect(calls("DELETE", /^\/api\/routines\/r9$/)).toHaveLength(1);
    expect(store.getState().routine.routines.find((r) => r._id === "r9")).toBeUndefined();
    expect(onClose).not.toHaveBeenCalled();
    expect(
      (screen.getAllByRole("button", { name: `Usar plantilla ${template.name}` })[0] as HTMLButtonElement).disabled
    ).toBe(false);
  });

  it("es un diálogo con nombre que se cierra con Escape", async () => {
    const { onClose } = renderModal();
    const dialog = screen.getByRole("dialog", { name: "Plantillas de rutina" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("no se cierra con Escape mientras aplica una plantilla", async () => {
    apiClient.mockImplementation(() => new Promise(() => {}));
    const { onClose } = renderModal();
    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: `Usar plantilla ${template.name}` })[0]);
    await vi.waitFor(() => expect(calls("POST", /^\/api\/routines$/)).toHaveLength(1));

    await user.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
  });
});
