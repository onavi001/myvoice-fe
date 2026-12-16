// Lado del coach: panel de clientes y solicitudes, ficha del cliente y solicitud para ser coach.
import { configureStore } from "@reduxjs/toolkit";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: userReducer } = await import("../store/userSlice");
const { default: coachReducer } = await import("../store/coachSlice");
const { default: routineReducer } = await import("../store/routineSlice");
const { default: userManagementReducer } = await import("../store/userManagementSlice");
const { default: CoachDashboard } = await import("./CoachDashboard");
const { default: ClientProfile } = await import("./ClientProfile");
const { default: BecomeCoach } = await import("./BecomeCoach");

type Init = { method?: string; body?: string };
type Handler = (body: Record<string, unknown> | undefined) => unknown;

const COACH = { _id: "c1", username: "Coach Leo", email: "leo@correo.com", role: "coach" };
const ANA = { _id: "u1", username: "Ana", goals: ["Fuerza"], notes: "Rodilla sensible", role: "user" };
const BEA = { _id: "u2", username: "Bea", goals: [], role: "user" };

const client = (u: { _id: string; username: string }, daysSinceLastSession: number | null, routines = 1) => ({
  ...u,
  assignedRoutineCount: routines,
  activity: { lastSessionAt: null, daysSinceLastSession, weekTrainingDays: daysSinceLastSession === 0 ? 2 : 0 },
});

const request = (id: string, who: Record<string, unknown> | null) => ({ _id: id, userId: who, status: "pending" });

const routine = (id: string, name: string, couchId?: string) => ({
  _id: id,
  userId: couchId ? "u1" : "c1",
  couchId,
  name,
  days: [{ _id: `${id}-d`, dayName: "Lunes", musclesWorked: [], warmupOptions: [], explanation: "", exercises: [] }],
  createdAt: "",
  updatedAt: "",
});

const fail = (message: string, status = 400) => {
  throw Object.assign(new Error(message), { status });
};

/** Las rutas que no se definen responden como el backend con datos vacíos o fallan si son inesperadas. */
function fakeBackend(routes: Record<string, Handler | unknown> = {}) {
  apiClient.mockImplementation(async (fullUrl: string, init?: Init) => {
    // Como Express, las rutas no incluyen los parámetros de la URL.
    const url = fullUrl.split("?")[0];
    const key = `${init?.method ?? "GET"} ${url}`;
    const body = init?.body ? JSON.parse(init.body) : undefined;
    if (key in routes) {
      const r = routes[key];
      return typeof r === "function" ? (r as Handler)(body) : r;
    }
    if (key === "GET /api/clients" || key === "GET /api/coaches/requests") return [];
    if (key === "GET /api/coaches/profile")
      return { coachCode: "MV-LEO123", clientCount: 2, clientLimit: 10, atLimit: false };
    if (key.startsWith("GET /api/clients/") && url.endsWith("/progress")) return [];
    throw new Error(`inesperado: ${key}`);
  });
}

function renderAt(
  path: string,
  {
    role = "coach",
    token = "t" as string | null,
    coachId = undefined as string | undefined,
    seed = undefined as
      ((store: { dispatch: (action: { type: string; payload: unknown }) => unknown }) => void) | undefined,
  } = {}
) {
  const store = configureStore({
    reducer: { user: userReducer, coach: coachReducer, routine: routineReducer, userManagement: userManagementReducer },
  });
  if (token) store.dispatch({ type: "user/setUser", payload: { user: { ...COACH, role, coachId }, token } });
  seed?.(store);
  function Where() {
    return <p>{`Página ${useLocation().pathname}`}</p>;
  }
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/coach" element={<CoachDashboard />} />
          <Route path="/coach/client/:clientId" element={<ClientProfile />} />
          <Route path="/become-coach" element={<BecomeCoach />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const calls = (method: string, url: string) =>
  apiClient.mock.calls
    .filter(([u, init]) => String(u).split("?")[0] === url && ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([, init]) => JSON.parse((init as Init).body ?? "null") as unknown);

function deferred() {
  let resolve: (v?: unknown) => void = () => {};
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

describe("lado del coach", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe("panel de clientes", () => {
    it("sin sesión pide login y un usuario normal va a buscar coach", async () => {
      fakeBackend();
      renderAt("/coach", { token: null });
      expect(await screen.findByText("Página /login")).toBeTruthy();
      cleanup();
      renderAt("/coach", { role: "user" });
      expect(await screen.findByText("Página /coaches")).toBeTruthy();
    });

    it("pide los clientes con el desfase horario del dispositivo, para contar su actividad en días locales", async () => {
      fakeBackend();
      renderAt("/coach");
      await waitFor(() =>
        expect(apiClient.mock.calls.map(([u]) => u)).toContain(
          `/api/clients?timezoneOffset=${new Date().getTimezoneOffset()}`
        )
      );
    });

    it("lista solicitudes y clientes, y filtra los inactivos", async () => {
      fakeBackend({
        "GET /api/clients": [client(ANA, 0, 2), client(BEA, 9, 0)],
        "GET /api/clients/u2": BEA,
        "GET /api/clients/u2/routines": [],
        "GET /api/coaches/requests": [
          request("r1", { _id: "u3", username: "Cris", goals: ["Correr"], bio: "Corredora" }),
        ],
      });
      renderAt("/coach");
      expect(await screen.findByText("Cris")).toBeTruthy();
      expect(screen.getByText("Corredora")).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Clientes (2)" })).toBeTruthy();
      expect(screen.getByText(/2 rutinas · 2d esta semana/)).toBeTruthy();

      const inactive = screen.getByRole("button", { name: /Inactivos 7\+ días \(1\)/ });
      expect(inactive.getAttribute("aria-pressed")).toBe("false");
      await userEvent.click(inactive);
      expect(inactive.getAttribute("aria-pressed")).toBe("true");
      expect(screen.getByRole("heading", { name: "Clientes (1)" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: /^Ana/ })).toBeNull();

      await userEvent.click(screen.getByRole("button", { name: /^Bea/ }));
      expect(await screen.findByRole("heading", { name: "Bea" })).toBeTruthy();
    });

    it("aceptar mantiene el panel visible mientras espera y añade al cliente", async () => {
      const pending = deferred();
      fakeBackend({
        "GET /api/clients": [],
        "GET /api/coaches/requests": [request("r1", { _id: "u3", username: "Cris" })],
        "POST /api/coaches/accept": async (body: Record<string, unknown> | undefined) => {
          await pending.promise;
          return { _id: body!.id, username: "Cris", role: "user" };
        },
      });
      renderAt("/coach");
      await userEvent.click(await screen.findByRole("button", { name: "Aceptar a Cris" }));
      expect(screen.getByRole("heading", { name: "Mis clientes" })).toBeTruthy();
      await act(async () => pending.resolve());
      expect(await screen.findByRole("heading", { name: "Clientes (1)" })).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Aceptar a Cris" })).toBeNull();
      expect(calls("POST", "/api/coaches/accept")).toEqual([{ id: "u3" }]);
    });

    it("muestra el motivo del servidor al rechazar y bloquea aceptar si está al límite", async () => {
      fakeBackend({
        "GET /api/clients": [],
        "GET /api/coaches/requests": [request("r1", { _id: "u3", username: "Cris" })],
        "GET /api/coaches/profile": { coachCode: "MV-LEO123", clientCount: 10, clientLimit: 10, atLimit: true },
        "POST /api/coaches/reject": () => fail("Solicitud no encontrada", 404),
      });
      renderAt("/coach");
      expect(await screen.findByText(/Has alcanzado el límite de clientes/)).toBeTruthy();
      expect(screen.getByRole("button", { name: "Aceptar a Cris" })).toHaveProperty("disabled", true);
      await userEvent.click(screen.getByRole("button", { name: "Rechazar a Cris" }));
      expect((await screen.findByRole("alert")).textContent).toBe("Solicitud no encontrada");
    });

    it("si no puede cargar los clientes lo dice en vez de mostrar el panel vacío y permite reintentar", async () => {
      let failures = 1;
      fakeBackend({
        "GET /api/clients": () => (failures-- > 0 ? fail("Error del servidor", 500) : [client(ANA, 1)]),
      });
      renderAt("/coach");
      expect((await screen.findByRole("alert")).textContent).toContain("Error del servidor");
      expect(screen.getByText("No se pudieron cargar tus clientes.")).toBeTruthy();
      expect(screen.queryByText("Aún no tienes clientes asignados.")).toBeNull();

      await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
      expect(await screen.findByRole("button", { name: /^Ana/ })).toBeTruthy();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.queryByRole("button", { name: "Reintentar" })).toBeNull();
    });

    it("si no puede cargar las solicitudes lo dice y sigue mostrando los clientes", async () => {
      fakeBackend({
        "GET /api/clients": [client(ANA, 1)],
        "GET /api/coaches/requests": () => fail("Error del servidor", 500),
      });
      renderAt("/coach");
      expect(await screen.findByText("No se pudieron cargar las solicitudes.")).toBeTruthy();
      expect(screen.getByRole("button", { name: /^Ana/ })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy();
    });

    it("espera a clientes y solicitudes antes de mostrar el panel", async () => {
      const requests = deferred();
      fakeBackend({
        "GET /api/clients": [],
        "GET /api/coaches/requests": async () => {
          await requests.promise;
          return [request("r1", { _id: "u3", username: "Cris" })];
        },
      });
      renderAt("/coach");
      await waitFor(() => expect(calls("GET", "/api/clients")).toHaveLength(1));
      await act(async () => {});
      expect(screen.getByText("Cargando datos...")).toBeTruthy();
      expect(screen.queryByText("Aún no tienes clientes asignados.")).toBeNull();

      await act(async () => requests.resolve());
      expect(await screen.findByText("Cris")).toBeTruthy();
    });

    it("una solicitud de una cuenta borrada no rompe el panel", async () => {
      fakeBackend({
        "GET /api/clients": [client(ANA, 1)],
        "GET /api/coaches/requests": [request("r1", null), request("r2", { _id: "u3", username: "Cris" })],
        "POST /api/coaches/accept": { _id: "u3", username: "Cris", role: "user" },
      });
      renderAt("/coach");
      expect(await screen.findByText("Cris")).toBeTruthy();
      expect(screen.getByRole("heading", { name: "Solicitudes (1)" })).toBeTruthy();
      expect(screen.getByRole("button", { name: /^Ana/ })).toBeTruthy();

      await userEvent.click(screen.getByRole("button", { name: "Aceptar a Cris" }));
      expect(await screen.findByRole("heading", { name: "Clientes (2)" })).toBeTruthy();
      expect(screen.queryByRole("heading", { name: /Solicitudes/ })).toBeNull();
    });
  });

  describe("ficha del cliente", () => {
    const base = {
      "GET /api/clients/u1": ANA,
      "GET /api/clients/u1/routines": [routine("a1", "Plan de Ana", "c1")],
      "GET /api/routines": [routine("t1", "Fuerza base"), routine("t2", "Movilidad")],
    };

    it("si no puede cargar al cliente lo dice y permite volver", async () => {
      fakeBackend({
        "GET /api/clients/u9": () => fail("No autorizado", 403),
        "GET /api/clients/u9/routines": () => fail("No autorizado", 403),
        "GET /api/clients/u9/progress": () => fail("No autorizado", 403),
      });
      renderAt("/coach/client/u9");
      expect((await screen.findByRole("alert")).textContent).toBe("No autorizado");
      expect(screen.queryByText("Cargando perfil…")).toBeNull();
      await userEvent.click(screen.getByRole("button", { name: "Clientes" }));
      expect(await screen.findByRole("heading", { name: "Mis clientes" })).toBeTruthy();
    });

    it("si fallan sus rutinas o su progreso lo dice en vez de mostrarlo vacío", async () => {
      fakeBackend({
        "GET /api/clients/u1": ANA,
        "GET /api/clients/u1/routines": () => fail("Sin conexión", 0),
        "GET /api/clients/u1/progress": () => fail("Sin conexión", 0),
      });
      renderAt("/coach/client/u1");
      await screen.findByRole("heading", { name: "Ana" });

      const alerts = (await screen.findAllByRole("alert")).map((a) => a.textContent);
      expect(alerts).toContain("No se pudieron cargar las rutinas del cliente.");
      expect(alerts).toContain("No se pudo cargar el progreso del cliente.");
      expect(screen.queryByText("Aún no hay rutinas para este cliente.")).toBeNull();
      expect(screen.queryByText("Aún no hay entrenamientos registrados.")).toBeNull();
      expect(screen.queryByText(/Última sesión/)).toBeNull();
    });

    it("si no puede cargar al cliente, Reintentar vuelve a pedirlo y muestra la ficha", async () => {
      let offline = true;
      fakeBackend({
        ...base,
        "GET /api/clients/u1": () => (offline ? fail("Sin conexión", 0) : ANA),
      });
      renderAt("/coach/client/u1");
      expect((await screen.findByRole("alert")).textContent).toBe("Sin conexión");

      offline = false;
      await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

      expect(await screen.findByRole("heading", { name: "Ana" })).toBeTruthy();
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("si fallan sus rutinas o su progreso, cada sección permite reintentar", async () => {
      let offline = true;
      fakeBackend({
        ...base,
        "GET /api/clients/u1/routines": () => (offline ? fail("Sin conexión", 0) : []),
        "GET /api/clients/u1/progress": () => (offline ? fail("Sin conexión", 0) : []),
      });
      renderAt("/coach/client/u1");
      await screen.findByRole("heading", { name: "Ana" });
      await screen.findByText("No se pudieron cargar las rutinas del cliente.");

      offline = false;
      await userEvent.click(screen.getByRole("button", { name: "Reintentar cargar las rutinas" }));
      expect(await screen.findByText("Aún no hay rutinas para este cliente.")).toBeTruthy();
      expect(screen.queryByText("No se pudieron cargar las rutinas del cliente.")).toBeNull();

      await userEvent.click(screen.getByRole("button", { name: "Reintentar cargar el progreso" }));
      expect(await screen.findByText("Aún no hay entrenamientos registrados.")).toBeTruthy();
      expect(screen.queryByText("No se pudo cargar el progreso del cliente.")).toBeNull();
    });

    it("si falla el progreso de un cliente con rutinas, no muestra cifras a cero como si fueran reales", async () => {
      fakeBackend({ ...base, "GET /api/clients/u1/progress": () => fail("Sin conexión", 0) });
      renderAt("/coach/client/u1");
      await screen.findByText("Plan de Ana");

      expect(await screen.findByText("No se pudo cargar el progreso del cliente.")).toBeTruthy();
      expect(screen.queryByText(/Última sesión/)).toBeNull();
      expect(screen.getByRole("button", { name: "Reintentar cargar el progreso" })).toBeTruthy();
    });

    it("no muestra las rutinas del cliente anterior mientras carga las del nuevo", async () => {
      const routines = deferred();
      fakeBackend({ ...base, "GET /api/clients/u1/routines": () => routines.promise });
      renderAt("/coach/client/u1", {
        seed: (store) =>
          store.dispatch({
            type: "coach/fetchClientRoutines/fulfilled",
            payload: [routine("b1", "Plan de Bea", "c1")],
          }),
      });
      await screen.findByRole("heading", { name: "Ana" });
      expect(screen.queryByText("Plan de Bea")).toBeNull();

      routines.resolve([routine("a1", "Plan de Ana", "c1")]);
      expect(await screen.findByText("Plan de Ana")).toBeTruthy();
    });

    it("guarda notas privadas sin tocar los objetivos ni las notas compartidas", async () => {
      fakeBackend({
        ...base,
        "GET /api/clients/u1": { ...ANA, coachNotes: "Revisar técnica" },
        "PUT /api/clients/u1": (body: Record<string, unknown> | undefined) => ({
          ...ANA,
          coachNotes: body?.coachNotes,
        }),
      });
      renderAt("/coach/client/u1");
      const section = await screen.findByRole("region", { name: "Notas privadas" });
      expect(section.textContent).toContain("Revisar técnica");
      expect(section.textContent).toContain("Ana no las ve");

      await userEvent.click(within(section).getByRole("button", { name: "Editar notas privadas" }));
      const field = within(section).getByLabelText("Notas privadas");
      await userEvent.clear(field);
      await userEvent.type(field, "Bajar peso en press");
      await userEvent.click(within(section).getByRole("button", { name: "Guardar" }));

      expect(await within(section).findByText("Bajar peso en press")).toBeTruthy();
      expect(within(section).queryByLabelText("Notas privadas")).toBeNull();
      expect(calls("PUT", "/api/clients/u1")).toEqual([{ coachNotes: "Bajar peso en press" }]);
    });

    it("si guardar las notas privadas falla, muestra el motivo y conserva el texto", async () => {
      fakeBackend({
        ...base,
        "PUT /api/clients/u1": () => fail("Las notas privadas no pueden superar 2000 caracteres"),
      });
      renderAt("/coach/client/u1");
      const section = await screen.findByRole("region", { name: "Notas privadas" });
      expect(section.textContent).toContain("Sin notas privadas");

      await userEvent.click(within(section).getByRole("button", { name: "Editar notas privadas" }));
      const field = within(section).getByLabelText("Notas privadas") as HTMLTextAreaElement;
      expect(field.maxLength).toBe(2000);
      await userEvent.type(field, "Algo");
      await userEvent.click(within(section).getByRole("button", { name: "Guardar" }));

      expect((await within(section).findByRole("alert")).textContent).toBe(
        "Las notas privadas no pueden superar 2000 caracteres"
      );
      expect(field.value).toBe("Algo");
    });

    it("asigna una plantilla con nombre y mensaje sin cerrar la ventana mientras espera", async () => {
      const pending = deferred();
      let assigned = false;
      fakeBackend({
        ...base,
        "GET /api/clients/u1/routines": () =>
          assigned
            ? [routine("a1", "Plan de Ana", "c1"), routine("a2", "Pierna semana 1", "c1")]
            : [routine("a1", "Plan de Ana", "c1")],
        "POST /api/clients/u1/routines": async () => {
          await pending.promise;
          assigned = true;
          return routine("a2", "Pierna semana 1", "c1");
        },
      });
      renderAt("/coach/client/u1");
      expect(await screen.findByRole("heading", { name: "Ana" })).toBeTruthy();
      expect(screen.getByText("Plan de Ana")).toBeTruthy();

      await userEvent.click(screen.getByRole("button", { name: "Asignar rutina" }));
      const sheet = within(screen.getByRole("dialog"));
      await userEvent.click(await sheet.findByRole("option", { name: /Fuerza base/ }));
      const name = sheet.getByRole("textbox", { name: "Nombre de la rutina para el cliente" });
      await userEvent.clear(name);
      await userEvent.type(name, "Pierna semana 1");
      await userEvent.type(sheet.getByRole("textbox", { name: /Mensaje para el cliente/ }), "Sube volumen");
      await userEvent.click(sheet.getByRole("button", { name: "Asignar rutina" }));

      expect(screen.getByRole("dialog")).toBeTruthy();
      await act(async () => pending.resolve());
      expect(await screen.findByText("Pierna semana 1")).toBeTruthy();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(calls("POST", "/api/clients/u1/routines")).toEqual([
        { routineId: "t1", name: "Pierna semana 1", message: "Sube volumen" },
      ]);
    });

    it("si asignar falla, la ventana sigue abierta con el motivo", async () => {
      fakeBackend({ ...base, "POST /api/clients/u1/routines": () => fail("Rutina no encontrada", 404) });
      renderAt("/coach/client/u1");
      await userEvent.click(await screen.findByRole("button", { name: "Asignar rutina" }));
      const sheet = within(screen.getByRole("dialog"));
      await userEvent.click(await sheet.findByRole("option", { name: /Movilidad/ }));
      await userEvent.click(sheet.getByRole("button", { name: "Asignar rutina" }));
      expect((await sheet.findByRole("alert")).textContent).toBe("Rutina no encontrada");
      expect(screen.getByRole("dialog")).toBeTruthy();
    });

    it("eliminar pide confirmación; si falla avisa y si funciona vuelve al panel", async () => {
      let attempts = 0;
      fakeBackend({
        ...base,
        "DELETE /api/clients/u1": () => {
          attempts += 1;
          if (attempts === 1) fail("Error al eliminar cliente", 500);
          return { clientId: "u1", coachId: "c1" };
        },
      });
      const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
      renderAt("/coach/client/u1");
      const remove = await screen.findByRole("button", { name: "Eliminar de mi lista" });
      await userEvent.click(remove);
      expect(confirm).toHaveBeenCalledTimes(1);
      expect(attempts).toBe(0);

      await userEvent.click(remove);
      expect((await screen.findByRole("alert")).textContent).toBe("Error al eliminar cliente");
      await userEvent.click(screen.getByRole("button", { name: "Eliminar de mi lista" }));
      expect(await screen.findByRole("heading", { name: "Mis clientes" })).toBeTruthy();
    });
  });

  describe("solicitar ser coach", () => {
    it("un coach o un admin no ven la solicitud", async () => {
      fakeBackend();
      renderAt("/become-coach", { role: "coach" });
      expect(await screen.findByRole("heading", { name: "Mis clientes" })).toBeTruthy();
      cleanup();
      renderAt("/become-coach", { role: "admin" });
      expect(await screen.findByText("Página /admin")).toBeTruthy();
    });

    it("valida el mensaje y, al enviarlo, queda en revisión", async () => {
      fakeBackend({
        "GET /api/admin/user": null,
        "POST /api/admin/coach-requests": (body: Record<string, unknown> | undefined) => ({
          _id: "q1",
          message: body!.message,
          status: "pending",
          createdAt: "",
        }),
      });
      renderAt("/become-coach", { role: "user" });
      const box = await screen.findByRole("textbox", { name: "Mensaje para el equipo" });
      await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));
      expect(screen.getByRole("alert").textContent).toBe("Cuéntanos por qué quieres ser coach.");
      await userEvent.type(box, "  Soy entrenadora personal  ");
      await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));
      expect(await screen.findByText("Solicitud en revisión")).toBeTruthy();
      expect(screen.getByText("«Soy entrenadora personal»")).toBeTruthy();
      expect(calls("POST", "/api/admin/coach-requests")).toEqual([{ message: "Soy entrenadora personal" }]);
    });

    it("tras un rechazo permite enviar otra y muestra errores del servidor", async () => {
      fakeBackend({
        "GET /api/admin/user": { _id: "q0", message: "Hola", status: "rejected", createdAt: "" },
        "POST /api/admin/coach-requests": () => fail("Ya tienes una solicitud pendiente"),
      });
      renderAt("/become-coach", { role: "user", coachId: "c9" });
      expect(await screen.findByText(/Tu solicitud anterior fue rechazada/)).toBeTruthy();
      await userEvent.type(screen.getByRole("textbox", { name: "Mensaje para el equipo" }), "Ahora con más detalle");
      await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));
      expect((await screen.findByRole("alert")).textContent).toBe("Ya tienes una solicitud pendiente");
      await userEvent.click(screen.getByRole("button", { name: "Volver" }));
      expect(screen.getByText("Página /my-coach")).toBeTruthy();
    });
  });
});
