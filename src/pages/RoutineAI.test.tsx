import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";
import { RoutineAiOnboardingContext } from "../contexts/RoutineAiOnboardingContext";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

vi.mock("../utils/platform", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/platform")>()),
  isWebPlatform: () => false,
}));

const { default: routineReducer } = await import("../store/routineSlice");
const { default: userReducer } = await import("../store/userSlice");
const { default: trainingProfileReducer } = await import("../store/trainingProfileSlice");
const { default: RoutineAI } = await import("./RoutineAI");
const { getUsageCount } = await import("../utils/freemium");
const { ROUTINE_TEMPLATES } = await import("../data/routineTemplates");

const generated: RoutineData = {
  _id: "draft",
  userId: "u1",
  name: "Rutina IA",
  days: [
    {
      _id: "d1",
      dayName: "  Empuje ",
      musclesWorked: ["pecho"],
      warmupOptions: [],
      explanation: "",
      exercises: [
        {
          _id: "e1",
          name: " Press banca ",
          muscleGroup: ["pecho", ""],
          sets: 0,
          reps: 10,
          repsUnit: "count",
          weightUnit: "kg",
          weight: -5,
          rest: "90",
          tips: ["Codos a 45°", " "],
          completed: false,
          videos: [],
        },
      ],
    },
    { _id: "d2", dayName: "", musclesWorked: [], warmupOptions: [], explanation: "", exercises: [] },
  ],
  createdAt: "",
  updatedAt: "",
};

type Responder = (url: string, init?: { method?: string; body?: string }) => unknown;
let respond: Responder;
const onboarding = { complete: vi.fn(), setDraftReady: vi.fn() };

/** Como el menú de la app: permite irse a otra pantalla en cualquier momento. */
function GoToProgress() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/progress")}>
      Ir a progreso
    </button>
  );
}

function renderPage(state?: unknown) {
  const store = configureStore({
    reducer: { routine: routineReducer, user: userReducer, trainingProfile: trainingProfileReducer },
  });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  render(
    <Provider store={store}>
      <RoutineAiOnboardingContext.Provider
        value={{ isActive: false, step: null, advance: vi.fn(), skip: vi.fn(), ...onboarding }}
      >
        <MemoryRouter initialEntries={[{ pathname: "/routine-ai", state }]}>
          <GoToProgress />
          <Routes>
            <Route path="/routine-ai" element={<RoutineAI />} />
            <Route path="/routine" element={<p>Mis rutinas</p>} />
            <Route path="/login" element={<p>Pantalla de login</p>} />
            <Route path="/progress" element={<p>Pantalla de progreso</p>} />
          </Routes>
        </MemoryRouter>
      </RoutineAiOnboardingContext.Provider>
    </Provider>
  );
  return store;
}

const callsTo = (url: string, method = "POST") =>
  apiClient.mock.calls.filter(([u, init]) => u === url && (init?.method ?? "GET") === method);

/**
 * Responde las preguntas del asistente (objetivo, experiencia, lugar y, si empieza, qué priorizar) hasta llegar a
 * la de los días.
 */
async function answerWizard(answers = ["Ganar músculo", "Estoy empezando", "Gimnasio", "Equilibrado"]) {
  for (const answer of answers) {
    await userEvent.click(await screen.findByRole("button", { name: answer }));
  }
  await screen.findByRole("button", { name: "Generar mi rutina" });
}

async function clickGenerate() {
  await answerWizard();
  await userEvent.click(screen.getByRole("button", { name: "Generar mi rutina" }));
}

async function openAdvanced() {
  await answerWizard();
  await userEvent.click(screen.getByRole("button", { name: "Opciones avanzadas" }));
}

async function generateDraft() {
  await clickGenerate();
  await screen.findByRole("button", { name: "Guardar y empezar" });
}

async function openEditor() {
  await userEvent.click(screen.getByRole("button", { name: "Editar detalles" }));
}

async function generateAndEdit() {
  await generateDraft();
  await openEditor();
}

describe("RoutineAI", () => {
  beforeEach(() => {
    apiClient.mockReset();
    onboarding.complete.mockReset();
    onboarding.setDraftReady.mockReset();
    localStorage.clear();
    respond = (url, init) => {
      if (url === "/api/profile/training" && !init?.method) {
        return { biologicalSex: "femenino", heightCm: 162, weightKg: 58, sessionDurationMin: 45 };
      }
      if (url === "/api/routines/generate") return structuredClone(generated);
      return {};
    };
    apiClient.mockImplementation(async (url: string, init?: { method?: string; body?: string }) => respond(url, init));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("rellena el formulario con el perfil guardado y genera con esos datos", async () => {
    renderPage();
    await openAdvanced();
    await waitFor(() => expect(screen.getByLabelText("Altura (cm)")).toHaveProperty("value", "162"));
    await userEvent.click(screen.getByRole("button", { name: "Generar mi rutina" }));
    await screen.findByRole("button", { name: "Guardar y empezar" });

    const [, init] = callsTo("/api/routines/generate")[0];
    expect(JSON.parse(init.body)).toEqual({
      biologicalSex: "femenino",
      heightCm: 162,
      weightKg: 58,
      sessionDurationMin: 45,
      level: "principiante",
      goal: "hipertrofia",
      focus: "equilibrado",
      days: 3,
      equipment: "gym",
      name: "Ganar músculo · 3 días",
      notes: "",
    });
    expect(onboarding.setDraftReady).toHaveBeenLastCalledWith(true);
    expect(getUsageCount("aiGenerate")).toBe(1);
  });

  it("el nombre y las notas no pasan del máximo que acepta el servidor", async () => {
    renderPage();
    await openAdvanced();
    expect((await screen.findByLabelText("Nombre de la rutina")).getAttribute("maxlength")).toBe("120");
    expect(document.getElementById("routine-ai-notes")?.getAttribute("maxlength")).toBe("1000");
  });

  it("no reescribe el perfil al abrir la página", async () => {
    renderPage();
    await openAdvanced();
    await waitFor(() => expect(screen.getByLabelText("Altura (cm)")).toHaveProperty("value", "162"));
    await act(() => new Promise((r) => setTimeout(r, 1000)));
    expect(callsTo("/api/profile/training", "PUT")).toHaveLength(0);
  });

  it("guarda el perfil de entrenamiento cuando el usuario lo cambia", async () => {
    renderPage();
    await openAdvanced();
    const height = await screen.findByLabelText("Altura (cm)");
    await waitFor(() => expect(height).toHaveProperty("value", "162"));
    fireEvent.focus(height);
    fireEvent.change(height, { target: { value: "175" } });
    fireEvent.blur(height);
    await waitFor(() => expect(callsTo("/api/profile/training", "PUT")).toHaveLength(1), { timeout: 2000 });
    expect(JSON.parse(callsTo("/api/profile/training", "PUT")[0][1].body)).toEqual({
      biologicalSex: "femenino",
      heightCm: 175,
      weightKg: 58,
      sessionDurationMin: 45,
    });
    await act(() => new Promise((r) => setTimeout(r, 1000)));
    expect(callsTo("/api/profile/training", "PUT")).toHaveLength(1);
  });

  it("muestra el límite del plan gratis cuando la IA responde sin cuota", async () => {
    respond = (url, init) => {
      if (url === "/api/routines/generate") throw { message: "Sin cuota", status: 403, code: "AI_QUOTA_EXCEEDED" };
      return url === "/api/profile/training" && !init?.method ? null : {};
    };
    renderPage();
    await clickGenerate();
    expect(await screen.findByText("Límite del plan gratis")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Guardar y empezar" })).toBeNull();
  });

  it("muestra el error de generación y mantiene el formulario", async () => {
    respond = (url, init) => {
      if (url === "/api/routines/generate") throw { message: "La IA no respondió", status: 500 };
      return url === "/api/profile/training" && !init?.method ? null : {};
    };
    renderPage();
    await clickGenerate();
    expect(await screen.findByText("La IA no respondió")).toBeTruthy();
    // Se queda en la última pregunta, con las respuestas, para reintentar.
    expect(screen.getByRole("button", { name: "Generar mi rutina" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "3" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("redirige a login si la generación responde 401", async () => {
    respond = (url, init) => {
      if (url === "/api/routines/generate") throw { message: "Unauthorized", status: 401 };
      return url === "/api/profile/training" && !init?.method ? null : {};
    };
    renderPage();
    await clickGenerate();
    expect(await screen.findByText("Pantalla de login")).toBeTruthy();
  });

  it("ni el plan de inicio ni la rutina base (IA ocupada) descuentan generaciones del mes", async () => {
    const { getUsageCount } = await import("../utils/freemium");
    const base = respond;
    let reply: RoutineData = { ...structuredClone(generated), starterPlan: true };
    respond = (url, init) => (url === "/api/routines/generate" ? reply : base(url, init));
    renderPage();
    await generateDraft();
    expect(getUsageCount("aiGenerate")).toBe(0);
    cleanup();

    reply = { ...structuredClone(generated), aiFallback: true };
    renderPage();
    await generateDraft();
    expect(getUsageCount("aiGenerate")).toBe(0);
    expect(screen.getByText(/La IA está muy solicitada/)).toBeTruthy();
    cleanup();

    reply = structuredClone(generated);
    renderPage();
    await generateDraft();
    expect(getUsageCount("aiGenerate")).toBe(1);
    expect(screen.queryByText(/La IA está muy solicitada/)).toBeNull();
  });

  it("un plan de inicio se guarda marcado como tal", async () => {
    const base = respond;
    respond = (url, init) => {
      if (url === "/api/routines/generate") return { ...structuredClone(generated), starterPlan: true };
      if (url === "/api/routines" && init?.method === "POST") return { ...generated, _id: "r9", days: [] };
      if (url === "/api/routines/r9/days") return { _id: "nd", ...JSON.parse(init?.body ?? "{}") };
      return base(url, init);
    };
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));

    expect(await screen.findByText("Rutina guardada correctamente")).toBeTruthy();
    expect(JSON.parse(callsTo("/api/routines")[0][1].body)).toMatchObject({ starterPlan: true });
  });

  it("guarda la rutina y sus días saneados, y vuelve a Mis rutinas", async () => {
    const base = respond;
    respond = (url, init) => {
      if (url === "/api/routines" && init?.method === "POST") return { ...generated, _id: "r9", days: [] };
      if (url === "/api/routines/r9/days") return { _id: "nd", ...JSON.parse(init?.body ?? "{}") };
      return base(url, init);
    };
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));

    expect(await screen.findByText("Rutina guardada correctamente")).toBeTruthy();
    expect(JSON.parse(callsTo("/api/routines")[0][1].body)).toMatchObject({
      name: "Ganar músculo · 3 días",
      days: [],
      notes: "",
    });
    expect(JSON.parse(callsTo("/api/routines")[0][1].body)).not.toHaveProperty("starterPlan");
    const days = callsTo("/api/routines/r9/days").map(([, init]) => JSON.parse(init.body));
    expect(days).toEqual([
      {
        dayName: "Empuje",
        explanation: "",
        warmupOptions: [],
        musclesWorked: ["pecho"],
        exercises: [
          {
            name: "Press banca",
            sets: 1,
            reps: 10,
            weight: 0,
            weightUnit: "kg",
            repsUnit: "count",
            rest: "90",
            tips: ["Codos a 45°"],
            muscleGroup: ["pecho"],
            completed: false,
            videos: [],
          },
        ],
      },
      {
        dayName: "Día sin nombre",
        explanation: "",
        warmupOptions: [],
        musclesWorked: [],
        exercises: [
          {
            name: "Ejercicio sin nombre",
            sets: 1,
            reps: 1,
            weight: 0,
            weightUnit: "kg",
            repsUnit: "count",
            rest: "60",
            tips: [],
            muscleGroup: [],
            completed: false,
            videos: [],
          },
        ],
      },
    ]);
    expect(onboarding.complete).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("Mis rutinas", undefined, { timeout: 2000 })).toBeTruthy();
  });

  it("avisa si solo se guardaron algunos días", async () => {
    const base = respond;
    let dayCalls = 0;
    respond = (url, init) => {
      if (url === "/api/routines" && init?.method === "POST") return { ...generated, _id: "r9", days: [] };
      if (url === "/api/routines/r9/days") {
        dayCalls += 1;
        if (dayCalls === 2) throw { message: "boom", status: 500 };
        return { _id: "nd", ...JSON.parse(init?.body ?? "{}") };
      }
      return base(url, init);
    };
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));
    expect(
      await screen.findByText("Se guardó la rutina con 1 de 2 días. Completa el resto en Mis rutinas.")
    ).toBeTruthy();
    expect((screen.getByRole("button", { name: /Guardar y empezar|Guardando/ }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it("si no se guarda ningún día, borra la rutina vacía y deja reintentar sin duplicarla", async () => {
    const base = respond;
    let created = 0;
    let failDays = true;
    respond = (url, init) => {
      if (url === "/api/routines" && init?.method === "POST") {
        created += 1;
        return { ...generated, _id: `r${created}`, days: [] };
      }
      if (/^\/api\/routines\/r\d\/days$/.test(url)) {
        if (failDays) throw { message: "Sin conexión", status: 0 };
        return { _id: "nd", ...JSON.parse(init?.body ?? "{}") };
      }
      if (url === "/api/routines/r1" && init?.method === "DELETE") return {};
      return base(url, init);
    };
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));

    expect(await screen.findByText("No se pudo guardar la rutina: Sin conexión. Inténtalo de nuevo.")).toBeTruthy();
    expect(callsTo("/api/routines/r1", "DELETE")).toHaveLength(1);
    expect(onboarding.complete).not.toHaveBeenCalled();

    failDays = false;
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));
    expect(await screen.findByText("Rutina guardada correctamente")).toBeTruthy();
    expect(callsTo("/api/routines/r2/days")).toHaveLength(2);
  });

  it("si tampoco puede borrar la rutina vacía, lo dice", async () => {
    const base = respond;
    respond = (url, init) => {
      if (url === "/api/routines" && init?.method === "POST") return { ...generated, _id: "r9", days: [] };
      if (url === "/api/routines/r9/days") throw { message: "boom", status: 500 };
      if (url === "/api/routines/r9" && init?.method === "DELETE") throw { message: "boom", status: 500 };
      return base(url, init);
    };
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));
    expect(
      await screen.findByText("Se creó la rutina vacía. Bórrala o añade los días desde Mis rutinas.")
    ).toBeTruthy();
  });

  it("tras guardar no deja guardar otra vez mientras vuelve a Mis rutinas", async () => {
    const base = respond;
    respond = (url, init) => {
      if (url === "/api/routines" && init?.method === "POST") return { ...generated, _id: "r9", days: [] };
      if (url === "/api/routines/r9/days") return { _id: "nd", ...JSON.parse(init?.body ?? "{}") };
      return base(url, init);
    };
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));
    await screen.findByText("Rutina guardada correctamente");
    expect((screen.getByRole("button", { name: /Guardar y empezar|Guardando/ }) as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it("si el usuario se va a otra pantalla justo después de guardar, no lo devuelve a Mis rutinas", async () => {
    const base = respond;
    respond = (url, init) => {
      if (url === "/api/routines" && init?.method === "POST") return { ...generated, _id: "r9", days: [] };
      if (url === "/api/routines/r9/days") return { _id: "nd", ...JSON.parse(init?.body ?? "{}") };
      return base(url, init);
    };
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));
    await screen.findByText("Rutina guardada correctamente");

    await userEvent.click(screen.getByRole("button", { name: "Ir a progreso" }));
    expect(screen.getByText("Pantalla de progreso")).toBeTruthy();
    await act(() => new Promise((resolve) => setTimeout(resolve, 1300)));

    expect(screen.getByText("Pantalla de progreso")).toBeTruthy();
    expect(screen.queryByText("Mis rutinas")).toBeNull();
  });

  it("descartar el borrador vuelve al formulario", async () => {
    renderPage();
    await generateDraft();
    await userEvent.click(screen.getByRole("button", { name: "Descartar y crear otra" }));
    expect(await screen.findByRole("button", { name: "Ganar músculo" })).toBeTruthy();
    expect(onboarding.setDraftReady).toHaveBeenLastCalledWith(false);
  });

  it("alterna entre crear desde cero e importar", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("tab", { name: "Desde PDF / TXT" }));
    expect(screen.getByRole("tab", { name: "Desde PDF / TXT" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("button", { name: "Ganar músculo" })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Desde cero" }));
    expect(screen.getByRole("button", { name: "Ganar músculo" })).toBeTruthy();
  });

  it("cambiar de pestaña no reinicia las preguntas ya respondidas", async () => {
    renderPage();
    await answerWizard();
    await userEvent.click(screen.getByRole("tab", { name: "Desde PDF / TXT" }));
    await userEvent.click(screen.getByRole("tab", { name: "Desde cero" }));
    expect(screen.getByText("Paso 5 de 5")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Generar mi rutina" })).toBeTruthy();
  });

  it("mientras la IA genera no se puede cambiar de pestaña", async () => {
    const base = respond;
    let release: () => void = () => undefined;
    respond = (url, init) =>
      url === "/api/routines/generate"
        ? new Promise((resolve) => {
            release = () => resolve(structuredClone(generated));
          })
        : base(url, init);
    renderPage();
    await clickGenerate();
    await screen.findByRole("status", { name: "Generando tu rutina" });
    const importTab = screen.getByRole("tab", { name: "Desde PDF / TXT" }) as HTMLButtonElement;
    expect(importTab.disabled).toBe(true);
    await userEvent.click(importTab);
    expect(screen.getByRole("status", { name: "Generando tu rutina" })).toBeTruthy();
    release();
    await screen.findByRole("button", { name: "Guardar y empezar" });
  });

  it("al llegar desde la graduación del plan de inicio, empieza en intermedio con la nota ya escrita", async () => {
    const notes = "Terminé el plan de inicio de My Voice (12 entrenos) y quiero seguir progresando.";
    renderPage({ prefill: { level: "intermedio", notes } });
    expect(await screen.findByText("Paso 1 de 4")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Ganar músculo" }));
    expect(screen.getByRole("button", { name: /Ya entreno/ }).getAttribute("aria-pressed")).toBe("true");
    await answerWizard(["Ya entreno", "Gimnasio"]);
    await userEvent.click(screen.getByRole("button", { name: "Opciones avanzadas" }));
    // El perfil guardado llega después y no borra la nota.
    await waitFor(() => expect(screen.getByLabelText("Altura (cm)")).toHaveProperty("value", "162"));
    expect(screen.getByLabelText("Notas para la IA")).toHaveProperty("value", notes);
    await userEvent.click(screen.getByRole("button", { name: "Generar mi rutina" }));
    await screen.findByRole("button", { name: "Guardar y empezar" });
    expect(JSON.parse(callsTo("/api/routines/generate")[0][1].body)).toMatchObject({ level: "intermedio", notes });
  });

  describe("asistente de creación", () => {
    it("traduce las respuestas a lo que espera el servidor y nombra la rutina sola", async () => {
      renderPage();
      // Hasta saber si empieza, cuenta con la pregunta de qué priorizar.
      expect(await screen.findByText("Paso 1 de 5")).toBeTruthy();
      await answerWizard(["Ponerme más fuerte", "Ya entreno", "Casa con pesas"]);
      expect(screen.getByText("Paso 4 de 4")).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: "4" }));
      await userEvent.click(screen.getByRole("button", { name: "Generar mi rutina" }));
      await screen.findByRole("button", { name: "Guardar y empezar" });
      expect(JSON.parse(callsTo("/api/routines/generate")[0][1].body)).toMatchObject({
        goal: "fuerza",
        level: "intermedio",
        equipment: "pesas",
        days: 4,
        name: "Ponerme más fuerte · 4 días",
      });
    });

    it("«Atrás» vuelve a la pregunta anterior con la respuesta marcada", async () => {
      renderPage();
      await userEvent.click(await screen.findByRole("button", { name: "Mejorar condición física" }));
      expect(screen.getByText("Paso 2 de 5")).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: "Atrás" }));
      expect(screen.getByText("Paso 1 de 5")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Mejorar condición física" }).getAttribute("aria-pressed")).toBe(
        "true"
      );
    });

    it("las opciones avanzadas se abren con aria-expanded y un nombre propio reemplaza al automático", async () => {
      renderPage();
      await answerWizard();
      const toggle = screen.getByRole("button", { name: "Opciones avanzadas" });
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByLabelText("Altura (cm)")).toBeNull();
      await userEvent.click(toggle);
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
      const name = screen.getByLabelText("Nombre de la rutina") as HTMLInputElement;
      expect(name.placeholder).toBe("Ganar músculo · 3 días");
      await userEvent.type(name, "Mi plan");
      await userEvent.click(screen.getByRole("button", { name: "Generar mi rutina" }));
      await screen.findByRole("button", { name: "Guardar y empezar" });
      expect(JSON.parse(callsTo("/api/routines/generate")[0][1].body).name).toBe("Mi plan");
      expect(screen.getByRole("heading", { name: "Mi plan" })).toBeTruthy();
    });

    it("mientras la IA trabaja muestra el avance en lugar de las preguntas", async () => {
      const base = respond;
      let release: () => void = () => undefined;
      respond = (url, init) =>
        url === "/api/routines/generate"
          ? new Promise((resolve) => {
              release = () => resolve(structuredClone(generated));
            })
          : base(url, init);
      renderPage();
      await clickGenerate();
      const status = await screen.findByRole("status", { name: "Generando tu rutina" });
      expect(status.textContent).toContain("Puede tardar hasta un minuto");
      expect(screen.queryByRole("button", { name: "Generar mi rutina" })).toBeNull();
      release();
      await screen.findByRole("button", { name: "Guardar y empezar" });
      expect(screen.queryByRole("status", { name: "Generando tu rutina" })).toBeNull();
    });

    it("tras generar muestra un resumen; el editor solo aparece si se pide", async () => {
      renderPage();
      await generateDraft();
      expect(screen.getByRole("heading", { name: "Ganar músculo · 3 días" })).toBeTruthy();
      expect(screen.getByText("2 días · 1 ejercicio")).toBeTruthy();
      expect(screen.getByText("Empuje")).toBeTruthy();
      expect(screen.getByText("Press banca")).toBeTruthy();
      expect(screen.getByText("Día 2")).toBeTruthy();
      expect(screen.queryByLabelText("Nombre del día")).toBeNull();

      const edit = screen.getByRole("button", { name: "Editar detalles" });
      expect(edit.getAttribute("aria-expanded")).toBe("false");
      await userEvent.click(edit);
      expect(edit.getAttribute("aria-expanded")).toBe("true");
      expect(screen.getByLabelText("Nombre del día")).toBeTruthy();
    });

    it("sugiere una plantilla al instante y la crea sin gastar la IA", async () => {
      const base = respond;
      respond = (url, init) => {
        if (url === "/api/routines" && init?.method === "POST") return { _id: "r5", name: "x", days: [] };
        if (url === "/api/routines/r5/days") return { _id: `d${Math.random()}`, ...JSON.parse(init?.body ?? "{}") };
        return base(url, init);
      };
      renderPage();
      await answerWizard(["Ganar músculo", "Ya entreno", "Gimnasio"]);
      await userEvent.click(screen.getByRole("button", { name: "2" }));
      await userEvent.click(screen.getByRole("button", { name: "Usar plantilla Full body 3 días" }));
      expect(await screen.findByText("Mis rutinas")).toBeTruthy();
      expect(callsTo("/api/routines/generate")).toHaveLength(0);
      expect(callsTo("/api/routines/r5/days")).toHaveLength(ROUTINE_TEMPLATES[0].draft.days.length);
      expect(getUsageCount("aiGenerate")).toBe(0);
    });

    it("sin equipo no sugiere plantillas de gimnasio; con 4 días sugiere Upper / Lower", async () => {
      renderPage();
      await answerWizard(["Ganar músculo", "Ya entreno", "Casa sin equipo"]);
      expect(screen.queryByRole("button", { name: /^Usar plantilla/ })).toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "Atrás" }));
      await userEvent.click(screen.getByRole("button", { name: "Gimnasio" }));
      await userEvent.click(screen.getByRole("button", { name: "4" }));
      expect(screen.getByRole("button", { name: "Usar plantilla Upper / Lower" })).toBeTruthy();
    });
  });

  describe("editor del borrador", () => {
    const saveResponder = () => {
      const base = respond;
      respond = (url, init) => {
        if (url === "/api/routines" && init?.method === "POST") return { ...generated, _id: "r9", days: [] };
        if (url === "/api/routines/r9/days") return { _id: "nd", ...JSON.parse(init?.body ?? "{}") };
        return base(url, init);
      };
    };

    it("los campos tienen etiqueta y los días se abren con aria-expanded", async () => {
      renderPage();
      await generateAndEdit();
      const firstDay = screen.getByRole("button", { name: /Empuje/ });
      const secondDay = screen.getByRole("button", { name: /Día 2/ });
      expect(firstDay.getAttribute("aria-expanded")).toBe("true");
      expect(secondDay.getAttribute("aria-expanded")).toBe("false");

      expect((screen.getByLabelText("Nombre del día") as HTMLInputElement).value).toBe("  Empuje ");
      expect((screen.getByLabelText("Nombre del ejercicio 1") as HTMLInputElement).value).toBe(" Press banca ");
      expect(screen.getByLabelText("Notas del día")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Eliminar Press banca" })).toBeNull();

      await userEvent.click(screen.getByRole("button", { name: "Agregar ejercicio" }));
      expect(screen.getByRole("button", { name: "Eliminar Press banca" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Eliminar Nuevo ejercicio" })).toBeTruthy();
    });

    it("las series y el peso se pueden borrar y reescribir", async () => {
      saveResponder();
      renderPage();
      await generateAndEdit();
      const sets = screen.getByLabelText("Series del ejercicio 1") as HTMLInputElement;
      await userEvent.clear(sets);
      expect(sets.value).toBe("");
      await userEvent.type(sets, "5");
      expect(sets.value).toBe("5");

      const weight = screen.getByLabelText("Peso del ejercicio 1") as HTMLInputElement;
      await userEvent.clear(weight);
      await userEvent.type(weight, "42.5");
      expect(weight.value).toBe("42.5");

      const rest = screen.getByLabelText("Descanso en segundos del ejercicio 1") as HTMLInputElement;
      await userEvent.clear(rest);
      await userEvent.type(rest, "1 min");
      await userEvent.tab();
      expect(rest.value).toBe("1");

      const reps = screen.getByLabelText("Repeticiones o segundos del ejercicio 1") as HTMLInputElement;
      await userEvent.clear(reps);
      await userEvent.tab();
      expect(reps.value).toBe("10");

      await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));
      expect(await screen.findByText("Rutina guardada correctamente")).toBeTruthy();
      const [firstDay] = callsTo("/api/routines/r9/days").map(([, init]) => JSON.parse(init.body));
      expect(firstDay.exercises[0]).toMatchObject({ sets: 5, reps: 10, weight: 42.5, rest: "1" });
    });

    it("no guarda una rutina sin nombre", async () => {
      renderPage();
      await generateAndEdit();
      await userEvent.clear(screen.getByLabelText("Nombre de la rutina"));
      await userEvent.type(screen.getByLabelText("Nombre de la rutina"), "   ");
      expect(screen.getByRole("alert").textContent).toBe("Ponle un nombre a la rutina antes de guardar");
      const save = screen.getByRole("button", { name: "Guardar y empezar" }) as HTMLButtonElement;
      expect(save.disabled).toBe(true);
      await userEvent.click(save);
      expect(callsTo("/api/routines")).toHaveLength(0);
    });

    it("un descanso que no es un número se guarda como 60 s", async () => {
      saveResponder();
      respond = ((inner) => (url, init) => {
        if (url === "/api/routines/generate") {
          const draft = structuredClone(generated);
          draft.days[0].exercises[0].rest = "1-2 min";
          return draft;
        }
        return inner(url, init);
      })(respond);
      renderPage();
      await generateAndEdit();
      await userEvent.click(screen.getByRole("button", { name: "Guardar y empezar" }));
      expect(await screen.findByText("Rutina guardada correctamente")).toBeTruthy();
      const [firstDay] = callsTo("/api/routines/r9/days").map(([, init]) => JSON.parse(init.body));
      expect(firstDay.exercises[0].rest).toBe("60");
    });
  });

  describe("plan de inicio para quien empieza", () => {
    it("pregunta qué priorizar, lo manda y no ofrece plantillas", async () => {
      renderPage();
      for (const answer of ["Ganar músculo", "Estoy empezando", "Gimnasio"]) {
        await userEvent.click(await screen.findByRole("button", { name: answer }));
      }
      expect(screen.getByText("Paso 4 de 5")).toBeTruthy();
      expect(screen.getByRole("heading", { name: "¿Qué quieres priorizar?" })).toBeTruthy();
      await userEvent.click(screen.getByRole("button", { name: "Pierna y glúteo" }));
      expect(screen.getByText("Paso 5 de 5")).toBeTruthy();
      expect(screen.queryByRole("button", { name: /^Usar plantilla/ })).toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "Generar mi rutina" }));
      await screen.findByRole("button", { name: "Guardar y empezar" });
      expect(JSON.parse(callsTo("/api/routines/generate")[0][1].body)).toMatchObject({
        level: "principiante",
        focus: "pierna_gluteo",
      });
    });

    it("con experiencia no pregunta qué priorizar", async () => {
      renderPage();
      await answerWizard(["Ganar músculo", "Ya entreno", "Gimnasio"]);
      expect(screen.getByText("Paso 4 de 4")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Pierna y glúteo" })).toBeNull();
    });
  });
});
