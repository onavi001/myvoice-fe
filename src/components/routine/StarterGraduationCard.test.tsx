import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
const { default: StarterGraduationCard } = await import("./StarterGraduationCard");

const routine = (overrides: Partial<RoutineData> = {}): RoutineData =>
  ({
    _id: "r1",
    userId: "u1",
    name: "Plan de inicio (ganar músculo)",
    starterPlan: true,
    starterStage: 3,
    days: [1, 2, 3].map((n) => ({
      _id: `d${n}`,
      dayName: `Día ${n}`,
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [],
    })),
    createdAt: "",
    updatedAt: "",
    ...overrides,
  }) as RoutineData;

const intermediate = routine({ _id: "r2", name: "Plan intermedio (ganar músculo)", starterPlan: undefined });

/** Como el backend: modo standard → 201 {routine}, ai → 200 {routine: null}, otro → 400. */
function fakeBackend(fail?: { message: string; status: number }) {
  apiClient.mockImplementation(async (url: string, init?: { method?: string; body?: string }) => {
    if (url !== "/api/routines/r1/graduate" || init?.method !== "POST") throw { message: "Ruta", status: 404 };
    if (fail) throw fail;
    const { mode } = JSON.parse(init.body ?? "{}");
    if (mode === "standard") return { routine: intermediate };
    if (mode === "ai") return { routine: null };
    throw { message: "Modo inválido", status: 400 };
  });
}

let lastLocation: { pathname: string; state: unknown } | null = null;
function LocationSpy() {
  const location = useLocation();
  lastLocation = { pathname: location.pathname, state: location.state };
  return null;
}

function renderCard(r: RoutineData, sessionsDone: number) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [r] });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/routine"]}>
        <LocationSpy />
        <Routes>
          <Route path="/routine" element={<StarterGraduationCard routine={r} sessionsDone={sessionsDone} />} />
          <Route path="/routine-AI" element={<p>Crear con IA</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const card = () => screen.queryByRole("region", { name: "¡Te gradúas!" });

describe("StarterGraduationCard", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    lastLocation = null;
  });
  afterEach(cleanup);

  it("no aparece antes de tiempo ni fuera de un plan de inicio", () => {
    renderCard(routine(), 11);
    expect(card()).toBeNull();
    cleanup();
    renderCard(routine({ starterPlan: undefined }), 40);
    expect(card()).toBeNull();
  });

  it("crea el plan intermedio, deja empezarlo y no vuelve a aparecer", async () => {
    fakeBackend();
    const user = userEvent.setup();
    const store = renderCard(routine(), 12);
    expect(card()?.textContent).toContain("Llevas 12 entrenos");

    await user.click(screen.getByRole("button", { name: "Plan intermedio al instante" }));
    expect((await screen.findByRole("status")).textContent).toContain("Plan intermedio (ganar músculo)");

    const [, init] = apiClient.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(init.body)).toEqual({ mode: "standard" });
    expect(store.getState().routine.routines.map((r) => r._id)).toEqual(["r1", "r2"]);
    // No cambia de plan sin que el usuario lo pida.
    expect(store.getState().routine.selectedRoutineId).toBe("r1");
    await user.click(screen.getByRole("button", { name: "Empezar el plan intermedio" }));
    expect(store.getState().routine.selectedRoutineId).toBe("r2");

    cleanup();
    renderCard(routine(), 30);
    expect(card()).toBeNull();
  });

  it("si falla, lo dice y deja reintentar", async () => {
    fakeBackend({ message: "Has alcanzado el máximo de rutinas", status: 400 });
    const user = userEvent.setup();
    renderCard(routine(), 12);

    await user.click(screen.getByRole("button", { name: "Plan intermedio al instante" }));
    expect((await screen.findByRole("alert")).textContent).toContain("máximo de rutinas");
    expect((screen.getByRole("button", { name: "Plan intermedio al instante" }) as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it("«Personalizar con IA» lo registra y abre la IA con nivel intermedio y una nota", async () => {
    fakeBackend();
    const user = userEvent.setup();
    renderCard(routine(), 12);

    await user.click(screen.getByRole("button", { name: "Personalizar con IA" }));
    expect(await screen.findByText("Crear con IA")).toBeTruthy();
    const [, init] = apiClient.mock.calls[0] as [string, { body: string }];
    expect(JSON.parse(init.body)).toEqual({ mode: "ai" });
    const prefill = (lastLocation?.state as { prefill: { level: string; notes: string } }).prefill;
    expect(prefill.level).toBe("intermedio");
    expect(prefill.notes).toContain("12 entrenos");
  });

  it("«Personalizar con IA» abre la IA aunque no se pueda registrar", async () => {
    fakeBackend({ message: "Sin conexión", status: 0 });
    const user = userEvent.setup();
    renderCard(routine(), 12);
    await user.click(screen.getByRole("button", { name: "Personalizar con IA" }));
    expect(await screen.findByText("Crear con IA")).toBeTruthy();
  });

  it("«Ahora no» la esconde hasta 3 entrenos más", async () => {
    const user = userEvent.setup();
    renderCard(routine(), 12);
    await user.click(screen.getByRole("button", { name: "Ahora no" }));
    expect(card()).toBeNull();
    expect(apiClient).not.toHaveBeenCalled();
    cleanup();
    renderCard(routine(), 14);
    expect(card()).toBeNull();
    cleanup();
    renderCard(routine(), 15);
    expect(card()).toBeTruthy();
  });
});
