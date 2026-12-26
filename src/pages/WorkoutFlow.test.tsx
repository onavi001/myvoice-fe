// Entrenar: editar un ejercicio desde su tarjeta y el modo entrenamiento guiado.
import { act, cleanup, render, screen, within } from "@testing-library/react";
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
const speak = vi.fn();
vi.mock("../utils/voiceCoach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/voiceCoach")>()),
  speak: (...args: unknown[]) => speak(...args),
  isVoiceAvailable: () => true,
}));

const { setupStore } = await import("../store");
const { default: RoutinePage } = await import("./Routine");

type Init = { method?: string; body?: string };

const exercise = (id: string, name: string) => ({
  _id: id,
  name,
  muscleGroup: ["Pecho"],
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  rest: "90",
  tips: [],
  notes: "",
  completed: false,
  videos: [{ _id: `v-${id}`, url: "https://www.youtube.com/embed/abcdefghijk", isCurrent: true }],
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
      warmupOptions: [],
      explanation: "",
      exercises: [
        exercise("e1", "Press banca"),
        {
          ...exercise("e2", "Fondos"),
          tips: ["Baja doblando los codos hacia atrás. Con las rodillas dobladas es más fácil."],
        },
      ],
    },
  ],
  createdAt: "",
  updatedAt: "",
};

/** Backend falso: guarda lo que llega como lo haría el servidor real, que rechaza tipos incorrectos. */
function fakeBackend(overrides: Record<string, (body: Record<string, unknown>) => unknown> = {}) {
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    const body = init?.body ? JSON.parse(init.body) : {};
    if (overrides[key]) return overrides[key](body);
    if (init?.method === "PUT" && url.startsWith("/api/exercises/")) {
      const bad =
        ("weight" in body && typeof body.weight !== "number") ||
        ("rest" in body && typeof body.rest !== "string") ||
        ("sets" in body && !Number.isInteger(body.sets)) ||
        ("reps" in body && !Number.isInteger(body.reps));
      if (bad) throw { message: "Datos de ejercicio inválidos", status: 400 };
      const id = url.split("/").pop()!;
      const base = ROUTINE.days[0].exercises.find((e) => e._id === id)!;
      return { ...base, ...body };
    }
    if (key === "POST /api/progress") {
      if (typeof body.weight !== "number" || !Number.isInteger(body.sets)) {
        throw { message: "Datos de progreso inválidos", status: 400 };
      }
      return { _id: "p1", ...body };
    }
    throw new Error(`inesperado: ${key}`);
  });
}

function renderRoutine(routine: typeof ROUTINE = ROUTINE) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [structuredClone(routine)] });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [] });
  render(
    <Provider store={store}>
      <MemoryRouter>
        <RoutinePage />
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const calls = (method: string, prefix: string) =>
  apiClient.mock.calls
    .filter(([url, init]) => String(url).startsWith(prefix) && ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([url, init]) => ({ url, body: JSON.parse((init as Init).body ?? "null") as Record<string, unknown> }));

async function setField(label: RegExp, value: string, scope: Pick<typeof screen, "getByLabelText"> = screen) {
  const input = scope.getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, value);
}

describe("editar un ejercicio desde su tarjeta", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    // Estas pruebas usan la vista completa (videos, series, descanso, regenerar).
    localStorage.setItem("routineViewMode", "full");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("guarda peso y descanso con los tipos que exige el servidor y registra el progreso", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await setField(/^Peso/, "62.5");
    await setField(/^Descanso/, "120");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await vi.waitFor(() => expect(calls("POST", "/api/progress")).toHaveLength(1));
    const [put] = calls("PUT", "/api/exercises/");
    expect(put.url).toBe("/api/exercises/e1");
    expect(put.body).toMatchObject({ weight: 62.5, rest: "120", sets: 4, reps: 8 });
    expect(calls("POST", "/api/progress")[0].body).toMatchObject({ weight: 62.5, exerciseId: "e1" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("no envía series con decimales y explica por qué", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await setField(/^Series/, "2.5");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Las series deben ser un número entero");
    expect(calls("PUT", "/api/exercises/")).toHaveLength(0);
  });
});

describe("modo entrenamiento", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    // Estas pruebas usan la vista completa (videos, series, descanso, regenerar).
    localStorage.setItem("routineViewMode", "full");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("mantiene la pantalla encendida mientras el modo entrenamiento está abierto", async () => {
    const release = vi.fn(async () => {});
    const request = vi.fn(async () => ({ released: false, release }));
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
    try {
      fakeBackend();
      renderRoutine();
      await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
      await vi.waitFor(() => expect(request).toHaveBeenCalledWith("screen"));

      await userEvent.click(screen.getByRole("button", { name: "Salir" }));
      await vi.waitFor(() => expect(release).toHaveBeenCalled());
    } finally {
      Reflect.deleteProperty(navigator, "wakeLock");
    }
  });

  it("es un diálogo que recorre los ejercicios y marca el actual como hecho", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    expect(dialog.getByText(/Ejercicio 1\/2 · 0 hechos/)).toBeTruthy();
    expect(dialog.getByRole("heading", { name: "Press banca" })).toBeTruthy();

    await userEvent.click(dialog.getByRole("button", { name: "Marcar como hecho" }));
    // Al marcarlo pasa solo al siguiente ejercicio pendiente y lo anuncia.
    expect(await dialog.findByText(/Ejercicio 2\/2 · 1 hechos · 50%/)).toBeTruthy();
    expect(dialog.getByRole("heading", { name: "Fondos" })).toBeTruthy();
    expect(dialog.getByRole("status").textContent).toBe("«Press banca» hecho. Sigue con «Fondos».");
    expect(calls("PUT", "/api/exercises/")[0]).toEqual({ url: "/api/exercises/e1", body: { completed: true } });

    await userEvent.click(dialog.getByRole("button", { name: /Anterior/ }));
    expect(dialog.getByRole("heading", { name: "Press banca" })).toBeTruthy();
    expect(dialog.queryByRole("button", { name: "Marcar como hecho" })).toBeNull();
    await userEvent.click(dialog.getByRole("button", { name: "Salir" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Happy presenta el día, anuncia el siguiente ejercicio y se puede silenciar", async () => {
    speak.mockClear();
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    expect(speak).toHaveBeenCalledWith(
      "Empezamos Lunes. Primer ejercicio: Press banca, 4 series de 8 repeticiones con 60 kilos.",
      { interrupt: true }
    );

    await userEvent.click(dialog.getByRole("button", { name: "Marcar como hecho" }));
    await dialog.findByText(/Ejercicio 2\/2 · 1 hechos/);
    expect(speak.mock.calls.map(([text]) => text)).toContain(
      "Siguiente: Fondos, 4 series de 8 repeticiones con 60 kilos. Clave: baja doblando los codos hacia atrás."
    );

    const toggle = dialog.getByRole("button", { name: /Voz de Happy activada/ });
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(toggle);
    expect(dialog.getByRole("button", { name: /Voz de Happy silenciada/ }).getAttribute("aria-pressed")).toBe("false");
    expect(localStorage.getItem("mv_voice_coach")).toBe("off");
  });

  it("si marcar falla, lo avisa dentro del modo entrenamiento", async () => {
    fakeBackend({
      "PUT /api/exercises/e1": () => {
        throw { message: "Failed to fetch" };
      },
    });
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    await userEvent.click(dialog.getByRole("button", { name: "Marcar como hecho" }));
    expect((await dialog.findByRole("alert")).textContent).toContain("No hay conexión con el servidor");
    expect(dialog.getByRole("button", { name: "Marcar como hecho" })).toHaveProperty("disabled", false);
  });

  it("los campos de edición se nombran con su etiqueta", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    for (const label of ["Series", "Reps", "Unidad reps", "Descanso", "Peso", "Unidad peso", "Notas"]) {
      expect(dialog.getByLabelText(label)).toBeTruthy();
    }
    await setField(/^Peso$/, "70", dialog);
    await userEvent.click(dialog.getByRole("button", { name: "Guardar cambios" }));
    await vi.waitFor(() => expect(calls("PUT", "/api/exercises/")).toHaveLength(1));
    expect(calls("PUT", "/api/exercises/")[0].body).toMatchObject({ weight: 70, rest: "90" });
  });
});

/** Rutina con el primer ejercicio cambiado. */
const withFirstExercise = (patch: Record<string, unknown>) => {
  const routine = structuredClone(ROUTINE);
  Object.assign(routine.days[0].exercises[0], patch);
  return routine;
};

describe("campos numéricos y descanso", () => {
  beforeEach(() => {
    apiClient.mockReset();
    localStorage.clear();
    // Estas pruebas usan la vista completa (videos, series, descanso, regenerar).
    localStorage.setItem("routineViewMode", "full");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("en el modo entrenamiento el peso se puede borrar y reescribir sin un 0 delante", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    const weight = dialog.getByLabelText("Peso") as HTMLInputElement;
    await userEvent.clear(weight);
    expect(weight.value).toBe("");
    await userEvent.type(weight, "62.5");
    expect(weight.value).toBe("62.5");
  });

  it("la tarjeta muestra un peso de 0 en vez de dejar el campo vacío", async () => {
    fakeBackend();
    renderRoutine(withFirstExercise({ weight: 0 }));
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    expect((screen.getByLabelText(/^Peso/) as HTMLInputElement).value).toBe("0");
  });

  it("no guarda series vacías como 0", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await userEvent.clear(screen.getByLabelText(/^Series/));
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Indica cuántas series haces");
    expect(calls("PUT", "/api/exercises/")).toHaveLength(0);
  });

  it("guarda el descanso en segundos aunque se escriba en minutos", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await setField(/^Descanso/, "1:30");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await vi.waitFor(() => expect(calls("PUT", "/api/exercises/")).toHaveLength(1));
    expect(calls("PUT", "/api/exercises/")[0].body).toMatchObject({ rest: "90" });
  });

  it("un descanso que no se entiende no se guarda", async () => {
    fakeBackend();
    renderRoutine();
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await setField(/^Descanso/, "un rato");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "El descanso debe ser en segundos o minutos (por ejemplo 90 o 1:30)"
    );
    expect(calls("PUT", "/api/exercises/")).toHaveLength(0);
  });

  it("editar solo el peso no exige corregir un descanso antiguo", async () => {
    fakeBackend();
    renderRoutine(withFirstExercise({ rest: "1-2 min" }));
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await setField(/^Peso/, "70");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await vi.waitFor(() => expect(calls("PUT", "/api/exercises/")).toHaveLength(1));
    expect(calls("PUT", "/api/exercises/")[0].body).toMatchObject({ weight: 70, rest: "1-2 min" });
  });

  it("el temporizador no arranca con un descanso que no se entiende y explica por qué", async () => {
    fakeBackend();
    renderRoutine(withFirstExercise({ rest: "1-2 min" }));
    await userEvent.click(await screen.findByRole("button", { name: /^Press banca/ }));
    await userEvent.click(screen.getByRole("button", { name: /Iniciar ejercicio/ }));

    expect(screen.queryByRole("dialog", { name: "Temporizador de ejercicio" })).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe(
      "Indica el descanso en segundos (por ejemplo 90) para usar el temporizador"
    );
  });

  it("el temporizador arranca con un descanso en minutos y descansa 90 s", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fakeBackend();
    renderRoutine(withFirstExercise({ rest: "1:30" }));
    await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
    const dialog = within(screen.getByRole("dialog", { name: "Lunes" }));
    expect(dialog.getByText("Descanso: 90 s entre series")).toBeTruthy();
    await userEvent.click(dialog.getByRole("button", { name: /Iniciar ejercicio/ }));
    const timer = within(screen.getByRole("dialog", { name: "Temporizador de ejercicio" }));
    // 10 s de preparación y 30 s de serie: empieza el descanso entre la serie 1 y la 2.
    act(() => vi.advanceTimersByTime(40_000));
    expect(timer.getByText(/^Descanso · siguiente: serie 2/)).toBeTruthy();
    expect(timer.getByText("90 s")).toBeTruthy();
  });
});
