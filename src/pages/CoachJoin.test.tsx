// Lado del atleta: elegir coach de la lista (CoachesDashboard) o unirse con un código (JoinCoach).
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: userReducer } = await import("../store/userSlice");
const { default: coachReducer } = await import("../store/coachSlice");
const { default: trainingProfileReducer } = await import("../store/trainingProfileSlice");
const { default: JoinCoach } = await import("./JoinCoach");
const { default: CoachesDashboard } = await import("./CoachesDashboard");

type Init = { method?: string; body?: string; auth?: boolean };

const ME = { _id: "u1", username: "Ana", email: "ana@correo.com", role: "user", goals: ["Ganar fuerza"] };
const LEO = { _id: "c1", username: "Coach Leo", bio: "Fuerza y movilidad", specialties: ["Fuerza"] };
const MIA = { _id: "c2", username: "Coach Mía", specialties: [] as string[] };

const preview = (code: string, coach = LEO, acceptingClients = true) => ({
  ...coach,
  coachCode: code,
  acceptingClients,
  clientCount: 3,
  clientLimit: 10,
});

function Where() {
  const location = useLocation();
  return <p>{`Página ${location.pathname} ${JSON.stringify(location.state ?? null)}`}</p>;
}

type Backend = {
  codes?: Record<string, ReturnType<typeof preview>>;
  joinError?: string;
  requestError?: string;
  coaches?: unknown[];
  slowRequest?: Promise<unknown>;
  /** Cuántas veces falla GET /api/coaches antes de responder. */
  coachesFailures?: number;
  /** Búsquedas de código que fallan (sin conexión) antes de responder. */
  lookupFailures?: number;
};

/** Responde como el backend: buscar código es público; unirse y solicitar devuelven 400 con su mensaje. */
function fakeBackend({
  codes = {},
  joinError,
  requestError,
  coaches = [],
  slowRequest,
  coachesFailures = 0,
  lookupFailures = 0,
}: Backend = {}) {
  let failuresLeft = coachesFailures;
  let lookupFailuresLeft = lookupFailures;
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(init.body) : undefined;
    const lookup = url.match(/^\/api\/coaches\/code\/(.+)$/);
    if (lookup && method === "GET") {
      if (lookupFailuresLeft > 0) {
        lookupFailuresLeft -= 1;
        throw Object.assign(new Error("Error del servidor"), { status: 500 });
      }
      const found = codes[decodeURIComponent(lookup[1]).toUpperCase()];
      if (!found) throw Object.assign(new Error("Coach no encontrado"), { status: 404 });
      return found;
    }
    if (url === "/api/coaches/join" && method === "POST") {
      if (joinError) throw Object.assign(new Error(joinError), { status: 400 });
      if (!codes[body.code]) throw Object.assign(new Error("Coach no encontrado con ese código"), { status: 404 });
      return { id: "req1" };
    }
    if (url === "/api/coaches" && method === "GET") {
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        throw Object.assign(new Error("Error del servidor"), { status: 500 });
      }
      return coaches;
    }
    if (url === "/api/coaches/requests" && method === "POST") {
      if (slowRequest) await slowRequest;
      if (requestError) throw Object.assign(new Error(requestError), { status: 400 });
      return { id: "req1" };
    }
    if (url === "/api/profile" && method === "PUT") return { ...ME, ...body, goals: [body.goals] };
    if (url === "/api/profile/training" && method === "GET") return null;
    if (url === "/api/profile/training" && method === "PUT") return body;
    throw new Error(`inesperado: ${method} ${url}`);
  });
}

function renderAt(path: string, { token = "t" as string | null, role = "user" } = {}) {
  const store = configureStore({
    reducer: { user: userReducer, coach: coachReducer, trainingProfile: trainingProfileReducer },
  });
  if (token) store.dispatch({ type: "user/setUser", payload: { user: { ...ME, role }, token } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/join-coach" element={<JoinCoach />} />
          <Route path="/join-coach/:code" element={<JoinCoach />} />
          <Route path="/coaches" element={<CoachesDashboard />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const calls = (method: string, url: string) =>
  apiClient.mock.calls
    .filter(([u, init]) => u === url && ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([, init]) => JSON.parse((init as Init).body ?? "null") as unknown);

const codeBox = () => screen.getByRole("textbox", { name: "Código del coach" });
const sheet = () => within(screen.getByRole("dialog"));

describe("unirse con código", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(cleanup);

  it("busca el código escrito (también con Enter) y muestra al coach", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123") } });
    renderAt("/join-coach");
    await userEvent.type(codeBox(), "mv-leo123{Enter}");
    expect(await screen.findByText("Coach Leo")).toBeTruthy();
    expect(screen.getByText("Fuerza y movilidad")).toBeTruthy();
    expect(screen.getByText("Código: MV-LEO123")).toBeTruthy();
  });

  it("un código inexistente muestra el error y no deja al coach anterior", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123") } });
    renderAt("/join-coach");
    await userEvent.type(codeBox(), "MV-LEO123");
    await userEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await screen.findByText("Coach Leo");
    await userEvent.clear(codeBox());
    await userEvent.type(codeBox(), "MV-NADA{Enter}");
    expect((await screen.findByRole("alert")).textContent).toBe("Coach no encontrado");
    expect(screen.queryByText("Coach Leo")).toBeNull();
  });

  it("solicita al coach que se ve aunque después se edite el campo", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123") } });
    renderAt("/join-coach");
    await userEvent.type(codeBox(), "MV-LEO123{Enter}");
    await screen.findByText("Coach Leo");
    await userEvent.type(codeBox(), "9");
    await userEvent.click(screen.getByRole("button", { name: /Solicitar coach/ }));
    await userEvent.click(sheet().getByRole("button", { name: "Enviar solicitud" }));

    expect(await screen.findByText("Solicitud enviada. Tu coach debe aceptarla.")).toBeTruthy();
    expect(calls("POST", "/api/coaches/join")).toEqual([{ code: "MV-LEO123" }]);
  });

  it("muestra el motivo del servidor si no puede enviar la solicitud", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123") }, joinError: "Ya tienes una solicitud pendiente" });
    renderAt("/join-coach/MV-LEO123");
    await userEvent.click(await screen.findByRole("button", { name: /Solicitar coach/ }));
    await userEvent.click(sheet().getByRole("button", { name: "Enviar solicitud" }));
    expect((await sheet().findByRole("alert")).textContent).toBe("Ya tienes una solicitud pendiente");
  });

  it("desde un enlace con código lo busca solo; sin sesión pide login y vuelve al enlace", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123") } });
    renderAt("/join-coach/MV-LEO123", { token: null });
    expect(await screen.findByText("Coach Leo")).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Código del coach" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Solicitar coach/ }));
    expect(screen.getByText('Página /login {"from":"/join-coach/MV-LEO123"}')).toBeTruthy();
  });

  it("desde un enlace, si la búsqueda falla permite reintentar sin escribir el código", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123") }, lookupFailures: 1 });
    renderAt("/join-coach/MV-LEO123");
    expect((await screen.findByRole("alert")).textContent).toBe("Error del servidor");

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Coach Leo")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  });

  it("un código que no existe no ofrece reintentar", async () => {
    fakeBackend();
    renderAt("/join-coach/MV-NADA");
    expect((await screen.findByRole("alert")).textContent).toBe("Coach no encontrado");
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  });

  it("un coach sin plazas no se puede solicitar", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123", LEO, false) } });
    renderAt("/join-coach/MV-LEO123");
    expect(await screen.findByRole("button", { name: /Coach sin plazas/ })).toHaveProperty("disabled", true);
  });

  it("la ventana de solicitud nombra sus campos y valida los objetivos", async () => {
    fakeBackend({ codes: { "MV-LEO123": preview("MV-LEO123") } });
    renderAt("/join-coach/MV-LEO123");
    await userEvent.click(await screen.findByRole("button", { name: /Solicitar coach/ }));
    const goals = await sheet().findByRole("textbox", { name: /Objetivos/ });
    expect(goals).toHaveProperty("value", "Ganar fuerza");
    expect(sheet().getByRole("textbox", { name: "Sobre ti" })).toBeTruthy();
    expect(sheet().getByRole("textbox", { name: "Notas para tu coach" })).toBeTruthy();
    await userEvent.clear(goals);
    await userEvent.click(sheet().getByRole("button", { name: "Enviar solicitud" }));
    expect(sheet().getByText("Indica al menos un objetivo para tu coach")).toBeTruthy();
    expect(calls("POST", "/api/coaches/join")).toHaveLength(0);
  });
});

describe("elegir coach de la lista", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(cleanup);

  it("sin sesión pide login y con otro rol va al inicio", async () => {
    fakeBackend();
    renderAt("/coaches", { token: null });
    expect(await screen.findByText(/Página \/login/)).toBeTruthy();
    cleanup();
    renderAt("/coaches", { role: "coach" });
    expect(await screen.findByText(/Página \/home/)).toBeTruthy();
  });

  it("lista los coaches y envía la solicitud con el perfil", async () => {
    fakeBackend({ coaches: [LEO, MIA] });
    renderAt("/coaches");
    expect(await screen.findByText("Coach Mía")).toBeTruthy();
    expect(screen.getByText("Especialidades: Fuerza")).toBeTruthy();
    await userEvent.click(screen.getAllByRole("button", { name: /Solicitar Coach/ })[0]);
    expect(screen.getByRole("heading", { name: "Solicitar a Coach Leo" })).toBeTruthy();
    await userEvent.click(await sheet().findByRole("button", { name: "Enviar solicitud" }));

    expect((await screen.findByRole("status")).textContent).toBe("Solicitud enviada. Espera la aprobación del coach.");
    expect(calls("POST", "/api/coaches/requests")).toEqual([{ id: "c1" }]);
    expect(calls("PUT", "/api/profile")).toEqual([
      { username: "Ana", email: "ana@correo.com", bio: "", goals: "Ganar fuerza", notes: "" },
    ]);
  });

  it("mientras envía la ventana sigue abierta, y si falla muestra el motivo del servidor", async () => {
    let release: () => void = () => {};
    const slowRequest = new Promise<void>((r) => (release = r));
    fakeBackend({ coaches: [LEO], requestError: "Ya tienes un coach asignado", slowRequest });
    renderAt("/coaches");
    await userEvent.click(await screen.findByRole("button", { name: /Solicitar Coach/ }));
    await userEvent.click(await sheet().findByRole("button", { name: "Enviar solicitud" }));

    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.queryByText("Cargando datos...")).toBeNull();
    release();
    expect((await sheet().findByRole("alert")).textContent).toBe("Ya tienes un coach asignado");
  });

  it("si no puede cargar la lista lo dice en vez de decir que no hay coaches, y permite reintentar", async () => {
    fakeBackend({ coaches: [LEO], coachesFailures: 1 });
    renderAt("/coaches");
    expect((await screen.findByRole("alert")).textContent).toContain("Error del servidor");
    expect(screen.queryByText("No hay coaches disponibles.")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Coach Leo")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
  });

  it("ofrece unirse con código", async () => {
    fakeBackend({ coaches: [] });
    renderAt("/coaches");
    expect(await screen.findByText("No hay coaches disponibles.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Unirme con código" }));
    expect(screen.getByRole("heading", { name: "Código de invitación" })).toBeTruthy();
  });
});
