import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
const { default: StarterLevelUpCard } = await import("./StarterLevelUpCard");

const routine = (overrides: Partial<RoutineData> = {}): RoutineData =>
  ({
    _id: "r1",
    userId: "u1",
    name: "Plan de inicio",
    starterPlan: true,
    starterStage: 1,
    days: [
      {
        _id: "d1",
        dayName: "Cuerpo completo",
        musclesWorked: [],
        warmupOptions: [],
        explanation: "",
        exercises: [
          {
            _id: "e1",
            name: "Sentadilla",
            muscleGroup: [],
            sets: 3,
            reps: 10,
            repsUnit: "count",
            weightUnit: "kg",
            weight: 0,
            rest: "60",
            tips: [],
            completed: false,
            videos: [],
          },
        ],
      },
    ],
    createdAt: "",
    updatedAt: "",
    ...overrides,
  }) as RoutineData;

function renderCard(r: RoutineData, sessionsDone: number) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [r] });
  render(
    <Provider store={store}>
      <StarterLevelUpCard routine={r} sessionsDone={sessionsDone} />
    </Provider>
  );
  return store;
}

describe("StarterLevelUpCard", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
  });
  afterEach(cleanup);

  it("no aparece si aún no toca subir de nivel o si no es un plan de inicio", () => {
    renderCard(routine(), 2);
    expect(screen.queryByRole("region", { name: "¡Subes de nivel!" })).toBeNull();
    cleanup();
    renderCard(routine({ starterPlan: undefined }), 30);
    expect(screen.queryByRole("region", { name: "¡Subes de nivel!" })).toBeNull();
  });

  it("explica la etapa y al aceptar guarda la rutina con la etapa y las series nuevas", async () => {
    let resolve: (value: RoutineData) => void = () => {};
    apiClient.mockImplementation(() => new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    const store = renderCard(routine(), 3);

    const card = screen.getByRole("region", { name: "¡Subes de nivel!" });
    expect(card.textContent).toContain("Llevas 3 entrenos");
    expect(card.textContent).toContain("Una serie más");

    await user.click(screen.getByRole("button", { name: "Subir de nivel" }));
    expect((screen.getByRole("button", { name: "Subiendo…" }) as HTMLButtonElement).disabled).toBe(true);

    const [url, options] = apiClient.mock.calls[0] as [string, { method: string; body: string }];
    expect(url).toBe("/api/routines/r1");
    expect(options.method).toBe("PUT");
    const { routineData } = JSON.parse(options.body);
    expect(routineData.starterStage).toBe(2);
    expect(routineData.days[0].exercises).toEqual([{ _id: "e1", sets: 4, reps: 10 }]);

    const updated = routine({ starterStage: 2 });
    updated.days[0].exercises[0].sets = 4;
    resolve(updated);
    expect((await screen.findByRole("status")).textContent).toContain("etapa 2");
    expect(store.getState().routine.routines[0].starterStage).toBe(2);
  });

  it("si falla, lo dice y deja reintentar", async () => {
    apiClient.mockRejectedValue({ message: "Sin conexión", status: 0 });
    const user = userEvent.setup();
    renderCard(routine(), 3);

    await user.click(screen.getByRole("button", { name: "Subir de nivel" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Sin conexión");
    expect((screen.getByRole("button", { name: "Subir de nivel" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("«Ahora no» la oculta hasta el siguiente entreno", async () => {
    const user = userEvent.setup();
    renderCard(routine(), 3);
    await user.click(screen.getByRole("button", { name: "Ahora no" }));
    expect(screen.queryByRole("region", { name: "¡Subes de nivel!" })).toBeNull();
    expect(apiClient).not.toHaveBeenCalled();

    cleanup();
    renderCard(routine(), 3);
    expect(screen.queryByRole("region", { name: "¡Subes de nivel!" })).toBeNull();
    cleanup();
    renderCard(routine(), 4);
    expect(screen.getByRole("region", { name: "¡Subes de nivel!" })).toBeTruthy();
  });
});
