import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider, useSelector } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

type Init = { method?: string; body?: string };
const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
const { default: AdjustSessionCard } = await import("./AdjustSessionCard");
type Store = ReturnType<typeof setupStore>;
type State = ReturnType<Store["getState"]>;

const exercise = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  _id: id,
  name,
  muscleGroup: ["Piernas"],
  sets: 4,
  reps: 8,
  repsUnit: "count" as const,
  weightUnit: "kg" as const,
  weight: 80,
  rest: "120",
  tips: [],
  completed: false,
  videos: [],
  ...extra,
});

const routine = (extra: Partial<RoutineData> = {}, dayExtra: Record<string, unknown> = {}): RoutineData => ({
  _id: "r1",
  userId: "u1",
  name: "Fuerza",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e1", "Sentadilla con barra"), exercise("e2", "Press banca")],
      ...dayExtra,
    },
  ],
  createdAt: "",
  updatedAt: "",
  ...extra,
});

const proposal = {
  summary: "Sin cargar la rodilla",
  source: "ai",
  changes: [
    {
      exerciseId: "e1",
      action: "replace",
      why: "Evita flexionar la rodilla con carga",
      before: {
        name: "Sentadilla con barra",
        sets: 4,
        reps: 8,
        repsUnit: "count",
        weight: 80,
        weightUnit: "kg",
        rest: "120",
        tips: [],
        muscleGroup: ["Piernas"],
      },
      after: {
        name: "Puente de glúteos",
        sets: 3,
        reps: 12,
        repsUnit: "count",
        weight: 0,
        weightUnit: "kg",
        rest: "60",
        tips: [],
        muscleGroup: ["Glúteos"],
      },
    },
  ],
};

/** La tarjeta recibe el día del store, como en la página de rutina. */
function Harness() {
  const current = useSelector((state: State) => state.routine.routines[0]);
  return current ? <AdjustSessionCard routine={current} day={current.days[0]} dayId="d1" /> : null;
}

function setup(data: RoutineData = routine()) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [data] });
  render(
    <Provider store={store}>
      <Harness />
    </Provider>
  );
  return store;
}

const calls = (url: string) => apiClient.mock.calls.filter(([u]) => u === url);
const bodyOf = (url: string) => JSON.parse((calls(url)[0][1] as Init).body ?? "{}");

beforeEach(() => {
  apiClient.mockReset();
  localStorage.clear();
});
afterEach(cleanup);

describe("AdjustSessionCard", () => {
  it("pide la propuesta con los motivos elegidos, la muestra y la aplica solo por hoy", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/days/d1/adjust") return proposal;
      if (url === "/api/days/d1/adjust/apply") {
        const body = JSON.parse(init?.body ?? "{}");
        return {
          ...routine().days[0],
          adjustment: { summary: body.summary, appliedAt: new Date().toISOString(), expiresAt: body.expiresAt },
          exercises: [
            exercise("e1", "Puente de glúteos", { sets: 3, reps: 12, weight: 0 }),
            exercise("e2", "Press banca"),
          ],
        };
      }
      throw new Error(`unexpected ${url}`);
    });
    const store = setup();

    await userEvent.click(screen.getByRole("button", { name: /Ajustar sesión de hoy/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Ajustar sesión de hoy" }));
    const submit = dialog.getByRole("button", { name: "Proponer ajuste" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    await userEvent.click(dialog.getByRole("button", { name: "30 min" }));
    await userEvent.click(dialog.getByRole("button", { name: "rodilla" }));
    expect(dialog.getByRole("button", { name: "rodilla" }).getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(dialog.getByRole("button", { name: "Solo mancuernas" }));
    await userEvent.type(dialog.getByLabelText("¿Alguna máquina ocupada?"), "rack");
    await userEvent.click(submit);

    expect(bodyOf("/api/days/d1/adjust")).toEqual({
      minutes: 30,
      pain: ["rodilla"],
      equipment: "mancuernas",
      busy: "rack",
    });
    expect(await dialog.findByText("Sin cargar la rodilla")).toBeTruthy();
    expect(dialog.getByText("Puente de glúteos")).toBeTruthy();
    expect(dialog.getByText("Evita flexionar la rodilla con carga")).toBeTruthy();
    expect(dialog.getByText(/Solo por hoy/)).toBeTruthy();

    await userEvent.click(dialog.getByRole("button", { name: "Aplicar a hoy" }));
    const applied = bodyOf("/api/days/d1/adjust/apply");
    expect(applied.summary).toBe("Sin cargar la rodilla");
    expect(applied.changes).toEqual([{ exerciseId: "e1", action: "replace", after: proposal.changes[0].after }]);
    expect(new Date(applied.expiresAt).getHours()).toBe(23);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(store.getState().routine.routines[0].days[0].exercises[0].name).toBe("Puente de glúteos");
    expect(screen.getByRole("status").textContent).toContain("Sesión ajustada para hoy");
    expect(screen.getByRole("status").textContent).toContain("Sin cargar la rodilla");
  });

  it("vuelve a la sesión original", async () => {
    apiClient.mockResolvedValue(routine().days[0]);
    const store = setup(
      routine(
        {},
        { adjustment: { summary: "Corta", appliedAt: "", expiresAt: new Date(Date.now() + 3_600_000).toISOString() } }
      )
    );
    await userEvent.click(screen.getByRole("button", { name: "Volver a la original" }));
    expect(calls("/api/days/d1/adjust/restore")).toHaveLength(1);
    expect(store.getState().routine.routines[0].days[0].adjustment).toBeUndefined();
    expect(screen.getByRole("button", { name: /Ajustar sesión de hoy/ })).toBeTruthy();
  });

  it("muestra el error de la IA y deja reintentar", async () => {
    apiClient.mockRejectedValue({ message: "No pudimos ajustar la sesión ahora.", status: 503 });
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Ajustar sesión de hoy/ }));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "Sin equipo" }));
    await userEvent.click(dialog.getByRole("button", { name: "Proponer ajuste" }));
    expect((await dialog.findByRole("alert")).textContent).toContain("No pudimos ajustar la sesión");
    expect((dialog.getByRole("button", { name: "Proponer ajuste" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("avisa del límite mensual sin llamar a la IA", async () => {
    localStorage.setItem(
      `mv_usage_${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`,
      JSON.stringify({ aiAdjustSession: 10 })
    );
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Ajustar sesión de hoy/ }));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "20 min" }));
    await userEvent.click(dialog.getByRole("button", { name: "Proponer ajuste" }));
    expect(dialog.getByRole("alert").textContent).toContain("10/mes");
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("si no hace falta cambiar nada lo dice y no ofrece aplicar", async () => {
    apiClient.mockResolvedValue({ summary: "Tu sesión ya cabe en 60 minutos.", source: "rules", changes: [] });
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Ajustar sesión de hoy/ }));
    const dialog = within(screen.getByRole("dialog"));
    await userEvent.click(dialog.getByRole("button", { name: "60 min" }));
    await userEvent.click(dialog.getByRole("button", { name: "Proponer ajuste" }));
    expect(await dialog.findByText("Tu sesión ya cabe en 60 minutos.")).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Aplicar a hoy" })).toBeNull();
  });

  it("no aparece en una rutina diseñada por el coach", () => {
    setup(routine({ couchId: "coach1" }));
    expect(screen.queryByRole("button", { name: /Ajustar sesión de hoy/ })).toBeNull();
  });

  it("se cierra con Escape", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /Ajustar sesión de hoy/ }));
    await act(async () => {
      await userEvent.keyboard("{Escape}");
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
