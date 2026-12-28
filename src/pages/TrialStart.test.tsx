// Probar antes de registrarse: unas preguntas → rutina generada sin cuenta → crear cuenta para guardarla.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../store");
const { default: TrialStart } = await import("./TrialStart");
const { readPendingTrialRoutine } = await import("../utils/trialRoutine");
const { hasDeviceAccount } = await import("../utils/deviceAccount");

type Init = { method?: string; body?: string };

const DRAFT = {
  _id: "draft1",
  name: "Fuerza 3 días (fuerza)",
  days: [
    {
      _id: "d1",
      dayName: "Pierna",
      musclesWorked: ["Piernas"],
      warmupOptions: [],
      explanation: "",
      exercises: [{ _id: "e1", name: "Sentadilla", sets: 4, reps: 8, repsUnit: "count", weight: 0, rest: "90" }],
    },
  ],
};

function fakeBackend({
  trialError,
  starterPlan,
}: { trialError?: { status: number; message: string; code?: string }; starterPlan?: boolean } = {}) {
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const method = init?.method ?? "GET";
    if (url === "/api/trial/routine" && method === "POST") {
      if (trialError) throw Object.assign(new Error(trialError.message), trialError);
      return starterPlan ? { ...structuredClone(DRAFT), starterPlan: true } : structuredClone(DRAFT);
    }
    if (url === "/api/users" && method === "POST") {
      const body = JSON.parse(init!.body!) as { password: string };
      if (body.password.length < 8) throw Object.assign(new Error("Contraseña corta"), { status: 400 });
      return { _id: "u9" };
    }
    if (url === "/api/auth/google" && method === "POST") {
      return {
        token: "tok",
        user: { _id: "u9", username: "Ana", email: "ana@gmail.com", role: "user" },
        created: true,
      };
    }
    if (url === "/api/auth/login" && method === "POST") {
      return { token: "tok", user: { _id: "u9", username: "Ana", email: "ana@x.com", role: "user" } };
    }
    if (url === "/api/routines" && method === "POST") return { _id: "r1", name: "x", days: [] };
    if (url === "/api/routines/r1/days" && method === "POST") return { _id: "nd1", dayName: "Pierna", exercises: [] };
    throw new Error(`inesperado: ${method} ${url}`);
  });
}

function Where() {
  const location = useLocation();
  const state = location.state as { firstWorkout?: boolean } | null;
  return <p>{`Página ${location.pathname}${state?.firstWorkout ? " (primer entrenamiento)" : ""}`}</p>;
}

function renderTrial({ loggedIn = false } = {}) {
  const store = setupStore();
  if (loggedIn) store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/empezar"]}>
        <Routes>
          <Route path="/empezar" element={<TrialStart />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

async function answerAndGenerate() {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Ponerme más fuerte" }));
  await user.click(screen.getByRole("button", { name: "Estoy empezando" }));
  await user.click(screen.getByRole("button", { name: "Gimnasio" }));
  await user.click(screen.getByRole("button", { name: "Equilibrado" }));
  await user.click(screen.getByRole("button", { name: "Generar mi rutina" }));
  await screen.findByText("Sentadilla");
  return user;
}

const calls = (method: string, url: string) =>
  apiClient.mock.calls.filter(([u, init]) => u === url && ((init as Init | undefined)?.method ?? "GET") === method);

describe("probar antes de registrarse", () => {
  beforeEach(() => {
    apiClient.mockReset();
    sessionStorage.clear();
    localStorage.clear();
  });
  afterEach(cleanup);

  it("genera la rutina sin cuenta y no ofrece plantillas que necesitan sesión", async () => {
    fakeBackend();
    renderTrial();
    expect(screen.queryByRole("button", { name: /Usar plantilla/ })).toBeNull();
    await answerAndGenerate();
    const [, init] = calls("POST", "/api/trial/routine")[0];
    expect(JSON.parse((init as Init).body!)).toMatchObject({
      goal: "fuerza",
      level: "principiante",
      equipment: "gym",
      focus: "equilibrado",
    });
    expect(screen.getByText("Pierna")).toBeTruthy();
    // Si sale de la pantalla, la rutina sigue esperando a guardarse.
    expect(readPendingTrialRoutine()?.days).toHaveLength(1);
  });

  it("al crear la cuenta guarda la rutina y lleva al primer entrenamiento", async () => {
    fakeBackend();
    renderTrial();
    const user = await answerAndGenerate();
    await user.click(screen.getByRole("button", { name: "Guardar mi rutina gratis" }));
    await user.type(screen.getByLabelText("Nombre"), "Ana");
    await user.type(screen.getByLabelText("Correo electrónico"), "ana@x.com");
    await user.type(screen.getByLabelText("Contraseña"), "segura123");
    await user.click(screen.getByRole("button", { name: "Crear cuenta y guardar" }));

    expect(await screen.findByText("Página /routine (primer entrenamiento)")).toBeTruthy();
    expect(calls("POST", "/api/users")).toHaveLength(1);
    expect(calls("POST", "/api/routines")).toHaveLength(1);
    expect(calls("POST", "/api/routines/r1/days")).toHaveLength(1);
    expect(readPendingTrialRoutine()).toBeNull();
    expect(hasDeviceAccount()).toBe(true);
  });

  it("un plan de inicio se guarda marcado como tal, para poder subir de nivel", async () => {
    fakeBackend({ starterPlan: true });
    renderTrial();
    const user = await answerAndGenerate();
    await user.click(screen.getByRole("button", { name: "Guardar mi rutina gratis" }));
    await user.type(screen.getByLabelText("Nombre"), "Ana");
    await user.type(screen.getByLabelText("Correo electrónico"), "ana@x.com");
    await user.type(screen.getByLabelText("Contraseña"), "segura123");
    await user.click(screen.getByRole("button", { name: "Crear cuenta y guardar" }));

    expect(await screen.findByText("Página /routine (primer entrenamiento)")).toBeTruthy();
    const [[, init]] = calls("POST", "/api/routines") as [string, Init & { body: string }][];
    expect(JSON.parse(init.body)).toMatchObject({ starterPlan: true });
  });

  it("puede guardarla entrando con Google (web)", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "web-client.apps.googleusercontent.com");
    let callback: ((r: { credential: string }) => void) | null = null;
    (window as unknown as { google?: unknown }).google = {
      accounts: {
        id: {
          initialize: (config: { callback: (r: { credential: string }) => void }) => {
            callback = config.callback;
          },
          renderButton: () => {},
        },
      },
    };
    try {
      fakeBackend();
      renderTrial();
      const user = await answerAndGenerate();
      await user.click(screen.getByRole("button", { name: "Guardar mi rutina gratis" }));
      await vi.waitFor(() => expect(callback).not.toBeNull());
      callback!({ credential: "id-token" });
      expect(await screen.findByText("Página /routine (primer entrenamiento)")).toBeTruthy();
      expect(calls("POST", "/api/auth/google")).toHaveLength(1);
      expect(calls("POST", "/api/users")).toHaveLength(0);
      expect(calls("POST", "/api/routines")).toHaveLength(1);
    } finally {
      vi.unstubAllEnvs();
      delete (window as unknown as { google?: unknown }).google;
    }
  });

  it("valida la contraseña antes de crear la cuenta", async () => {
    fakeBackend();
    renderTrial();
    const user = await answerAndGenerate();
    await user.click(screen.getByRole("button", { name: "Guardar mi rutina gratis" }));
    await user.type(screen.getByLabelText("Nombre"), "Ana");
    await user.type(screen.getByLabelText("Correo electrónico"), "ana@x.com");
    await user.type(screen.getByLabelText("Contraseña"), "corta");
    await user.click(screen.getByRole("button", { name: "Crear cuenta y guardar" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/8/);
    expect(calls("POST", "/api/users")).toHaveLength(0);
  });

  it("con sesión abierta guarda directamente", async () => {
    fakeBackend();
    renderTrial({ loggedIn: true });
    const user = await answerAndGenerate();
    await user.click(screen.getByRole("button", { name: "Guardar y empezar" }));
    expect(await screen.findByText("Página /routine (primer entrenamiento)")).toBeTruthy();
    expect(calls("POST", "/api/users")).toHaveLength(0);
  });

  it("si se acabaron las pruebas invita a crear la cuenta", async () => {
    fakeBackend({
      trialError: {
        status: 429,
        code: "TRIAL_LIMIT_EXCEEDED",
        message: "Ya probaste varias veces hoy. Crea tu cuenta gratis para generar más rutinas.",
      },
    });
    renderTrial();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Ponerme más fuerte" }));
    await user.click(screen.getByRole("button", { name: "Estoy empezando" }));
    await user.click(screen.getByRole("button", { name: "Gimnasio" }));
    await user.click(screen.getByRole("button", { name: "Equilibrado" }));
    await user.click(screen.getByRole("button", { name: "Generar mi rutina" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Crea tu cuenta gratis/);
    await user.click(screen.getByRole("link", { name: "Crear cuenta" }));
    expect(screen.getByText("Página /login")).toBeTruthy();
  });

  it("recupera la rutina pendiente al volver", async () => {
    fakeBackend();
    const { savePendingTrialRoutine } = await import("../utils/trialRoutine");
    savePendingTrialRoutine(structuredClone(DRAFT) as never);
    renderTrial();
    expect(screen.getByText("Sentadilla")).toBeTruthy();
    expect(calls("POST", "/api/trial/routine")).toHaveLength(0);
  });

  it("si es un plan de inicio lo explica", async () => {
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/trial/routine" && init?.method === "POST")
        return { ...structuredClone(DRAFT), starterPlan: true };
      throw new Error(`inesperado: ${url}`);
    });
    renderTrial();
    await answerAndGenerate();
    expect(screen.getByText(/Plan de inicio/)).toBeTruthy();
  });

  it("si no es un plan de inicio no lo menciona", async () => {
    fakeBackend();
    renderTrial();
    await answerAndGenerate();
    expect(screen.queryByText(/Plan de inicio/)).toBeNull();
  });
});
