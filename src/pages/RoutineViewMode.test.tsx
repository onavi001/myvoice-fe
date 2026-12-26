// Vista simple y completa de "Mi rutina": la simple solo deja ver qué toca, anotar pesos y notas.
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));
vi.mock("../components/ads/WebAdBanner", () => ({ default: () => null }));

const { setupStore } = await import("../store");
const { default: RoutinePage } = await import("./Routine");
const { ROUTINE_VIEW_STORAGE_KEY } = await import("../hooks/useRoutineViewMode");

type Init = { method?: string; body?: string };

const exercise = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  _id: id,
  name,
  muscleGroup: ["Pecho"],
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  rest: "90",
  tips: ["Codos a 45 grados"],
  notes: "",
  completed: false,
  videos: [],
  ...over,
});

const ROUTINE = {
  _id: "r1",
  userId: "u1",
  name: "Fuerza",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: ["Pecho"],
      warmupOptions: ["Bici 5 min"],
      explanation: "Día pesado: descansa bien",
      exercises: [exercise("e1", "Press banca"), exercise("e2", "Fondos", { weight: 0, rest: "60" })],
    },
  ],
  createdAt: "",
  updatedAt: "",
};

function fakeBackend({ failReset = false } = {}) {
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const body = init?.body ? JSON.parse(init.body) : {};
    if (init?.method === "PUT" && url === "/api/days/d1/reset") {
      if (failReset) throw { message: "Error al resetear progreso del día", status: 500 };
      return { ok: true };
    }
    if (init?.method === "PUT" && url.startsWith("/api/exercises/")) {
      if ("weight" in body && typeof body.weight !== "number") throw { message: "Datos inválidos", status: 400 };
      const id = url.split("/").pop()!;
      return { ...ROUTINE.days[0].exercises.find((e) => e._id === id)!, ...body };
    }
    if (init?.method === "POST" && url === "/api/progress") return { _id: "p1", ...body };
    throw new Error(`inesperado: ${init?.method ?? "GET"} ${url}`);
  });
}

const DONE_ROUTINE = {
  ...ROUTINE,
  days: [
    {
      ...ROUTINE.days[0],
      exercises: ROUTINE.days[0].exercises.map((ex) => ({ ...ex, completed: true })),
    },
  ],
};

function renderRoutine(routine: typeof ROUTINE = ROUTINE) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine] });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [] });
  return render(
    <Provider store={store}>
      <MemoryRouter>
        <RoutinePage />
      </MemoryRouter>
    </Provider>
  );
}

const viewButton = (name: "Simple" | "Completa") =>
  within(screen.getByRole("group", { name: "Vista de la rutina" })).getByRole("button", { name });

describe("vista de Mi rutina", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    fakeBackend();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("empieza en la vista simple, sin exportar, progreso ni músculos del día", async () => {
    renderRoutine();
    await screen.findByText("Press banca");
    expect(viewButton("Simple").getAttribute("aria-pressed")).toBe("true");
    expect(viewButton("Completa").getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("button", { name: "Descargar rutina en PDF" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Resumen de progreso" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver músculos en el modelo" })).toBeNull();
    expect(screen.queryByText("Bici 5 min")).toBeNull();
    // Las notas del día y el botón para entrenar sí se ven.
    expect(screen.getByText("Día pesado: descansa bien")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Empezar entrenamiento/ })).toBeTruthy();
  });

  it("cada ejercicio dice qué toca hacer y marca el siguiente pendiente", async () => {
    renderRoutine();
    const press = await screen.findByRole("button", { name: /^Press banca/ });
    expect(press.textContent).toContain("4 × 8 reps · 90 s · 60 kg");
    expect(press.textContent).toContain("Toca ahora");
    const fondos = screen.getByRole("button", { name: /^Fondos/ });
    expect(fondos.textContent).toContain("4 × 8 reps · 60 s");
    expect(fondos.textContent).not.toContain("kg");
    expect(fondos.textContent).not.toContain("Toca ahora");

    await userEvent.click(screen.getByRole("checkbox", { name: "Marcar Press banca como hecho" }));
    await screen.findByRole("checkbox", { name: "Marcar Press banca como hecho", checked: true });
    expect(screen.getByRole("button", { name: /^Press banca/ }).textContent).not.toContain("Toca ahora");
    expect(screen.getByRole("button", { name: /^Fondos/ }).textContent).toContain("Toca ahora");
  });

  it("al abrir un ejercicio solo pide peso y notas, sin buscar videos", async () => {
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    expect(screen.getByLabelText("Peso")).toBeTruthy();
    expect(screen.getByLabelText("Unidad peso")).toBeTruthy();
    expect(screen.getByLabelText("Notas")).toBeTruthy();
    expect(screen.queryByLabelText(/^Series/)).toBeNull();
    expect(screen.queryByLabelText(/^Descanso/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Regenerar ejercicio con IA" })).toBeNull();
    expect(screen.queryByText("Codos a 45 grados")).toBeNull();
    expect(apiClient.mock.calls.some(([url]) => String(url).startsWith("/api/videos"))).toBe(false);
  });

  it("guarda el peso y las notas desde la vista simple", async () => {
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    const weight = screen.getByLabelText("Peso");
    await userEvent.clear(weight);
    await userEvent.type(weight, "62.5");
    await userEvent.type(screen.getByLabelText("Notas"), "Última serie costó");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    const put = apiClient.mock.calls.find(([, init]) => (init as Init | undefined)?.method === "PUT");
    expect(put?.[0]).toBe("/api/exercises/e1");
    expect(JSON.parse((put?.[1] as Init).body!)).toMatchObject({
      weight: 62.5,
      notes: "Última serie costó",
      sets: 4,
      reps: 8,
      rest: "90",
    });
  });

  it("la vista completa muestra todo y se recuerda", async () => {
    const { unmount } = renderRoutine();
    await screen.findByText("Press banca");
    await userEvent.click(viewButton("Completa"));
    expect(viewButton("Completa").getAttribute("aria-pressed")).toBe("true");
    const pdf = screen.getByRole("button", { name: "Descargar rutina en PDF" });
    // Exportar va después de los ejercicios: lo primero que se ve es qué entrenar.
    const firstExercise = screen.getByRole("button", { name: /^Press banca/ });
    expect(firstExercise.compareDocumentPosition(pdf) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("region", { name: "Resumen de progreso" })).toBeTruthy();
    expect(screen.getByText("Bici 5 min")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Press banca/ }).textContent).not.toContain("Toca ahora");
    expect(localStorage.getItem(ROUTINE_VIEW_STORAGE_KEY)).toBe("full");

    unmount();
    renderRoutine();
    await screen.findByText("Press banca");
    expect(viewButton("Completa").getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: /^Fondos/ }));
    expect(screen.getByLabelText(/^Series/)).toBeTruthy();
  });

  it("el modo entrenamiento en vista simple oculta la edición de series y los datos del día", async () => {
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText("4 × 8 reps · 60 kg")).toBeTruthy();
    expect(dialog.getByLabelText("Peso")).toBeTruthy();
    expect(dialog.getByLabelText("Notas")).toBeTruthy();
    expect(dialog.queryByLabelText("Series")).toBeNull();
    expect(dialog.queryByText("Calentamiento del día")).toBeNull();
    expect(dialog.queryByRole("button", { name: "Regenerar ejercicio con IA" })).toBeNull();
    expect(dialog.getByRole("button", { name: /Iniciar ejercicio/ })).toBeTruthy();
  });

  it("el modo entrenamiento en vista completa mantiene todos los campos", async () => {
    localStorage.setItem(ROUTINE_VIEW_STORAGE_KEY, "full");
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByLabelText("Series")).toBeTruthy();
    expect(dialog.getByText("Calentamiento del día")).toBeTruthy();
  });

  it("con el día pendiente no ofrece empezarlo de nuevo", async () => {
    renderRoutine();
    await screen.findByText("Press banca");
    expect(screen.queryByRole("button", { name: "Empezar de nuevo este día" })).toBeNull();
  });

  it("con el día terminado permite empezarlo de nuevo sin pasar a la vista completa", async () => {
    renderRoutine(DONE_ROUTINE);
    expect(await screen.findByText("¡Día completado!")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Empezar de nuevo este día" }));

    expect(
      ((await screen.findByRole("checkbox", { name: "Marcar Press banca como hecho" })) as HTMLInputElement).checked
    ).toBe(false);
    expect(
      apiClient.mock.calls.some(([url, init]) => url === "/api/days/d1/reset" && (init as Init).method === "PUT")
    ).toBe(true);
    expect(screen.getByRole("button", { name: /^Press banca/ }).textContent).toContain("Toca ahora");
    expect(screen.queryByText("¡Día completado!")).toBeNull();
  });

  it("si empezar de nuevo falla, lo avisa y el día sigue marcado", async () => {
    fakeBackend({ failReset: true });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderRoutine(DONE_ROUTINE);
    await userEvent.click(await screen.findByRole("button", { name: "Empezar de nuevo este día" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Error al resetear progreso del día");
    expect((screen.getByRole("checkbox", { name: "Marcar Press banca como hecho" }) as HTMLInputElement).checked).toBe(
      true
    );
    expect((screen.getByRole("button", { name: "Empezar de nuevo este día" }) as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it("la vista completa no muestra la tarjeta (allí está el resumen de progreso)", async () => {
    localStorage.setItem(ROUTINE_VIEW_STORAGE_KEY, "full");
    renderRoutine(DONE_ROUTINE);
    await screen.findByText("Press banca");
    expect(screen.queryByRole("button", { name: "Empezar de nuevo este día" })).toBeNull();
  });
});
