import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminFeedbackItem } from "../types/feedback";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: userReducer } = await import("../store/userSlice");
const { default: userManagementReducer } = await import("../store/userManagementSlice");
const { default: Admin } = await import("./Admin");

type Init = { method?: string; body?: string };
type Role = "user" | "coach" | "admin";
type User = { _id: string; username: string; email: string; role: Role };
type Request = { _id: string; userId: User | null; message: string; status: string; createdAt: string };

const user = (id: string, username: string, role: Role = "user"): User => ({
  _id: id,
  username,
  email: `${username.toLowerCase().replace(/\s+/g, ".")}@correo.com`,
  role,
});

const ANA = user("u1", "Ana");
const JOSE = user("u2", "José Núñez");
const LEO = user("u3", "Leo", "coach");
/** La cuenta con la sesión abierta en las pruebas (renderPage usa _id "admin"). */
const ME = user("admin", "Admin Principal", "admin");

const request = (id: string, who: User | null, status = "pending"): Request => ({
  _id: id,
  userId: who,
  message: `Quiero ser coach (${id})`,
  status,
  createdAt: "2026-05-01T10:00:00.000Z",
});

const feedback = (over: Partial<AdminFeedbackItem>): AdminFeedbackItem => ({
  id: "f1",
  userId: "u1",
  username: "Ana",
  email: "ana@correo.com",
  category: "bug",
  message: "El timer se reinicia",
  status: "new",
  createdAt: "2026-05-02T10:00:00.000Z",
  ...over,
});

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

type Backend = {
  users?: User[];
  requests?: Request[];
  items?: AdminFeedbackItem[];
  feedbackError?: { status: number; message: string };
  updateError?: string;
  /** Se lee en cada petición: una prueba puede arreglarlo antes de pulsar "Reintentar". */
  loadFailures?: { users?: boolean; requests?: boolean };
};

/** Responde como el backend: PUT /users devuelve el usuario y approve/reject la solicitud con userId poblado. */
function fakeBackend({ users = [], requests = [], items = [], feedbackError, updateError, loadFailures }: Backend) {
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const method = init?.method ?? "GET";
    if (url === "/api/admin/users" && method === "GET") {
      if (loadFailures?.users) throw Object.assign(new Error("Error al obtener usuarios"), { status: 500 });
      return users;
    }
    if (url === "/api/admin/coach-requests" && method === "GET") {
      if (loadFailures?.requests) throw Object.assign(new Error("Error al obtener solicitudes"), { status: 500 });
      return requests;
    }
    if (url.startsWith("/api/admin/growth")) {
      return {
        weeks: 8,
        cohorts: [],
        totals: { registered: 0, createdRoutine: 0, trained: 0, week2Eligible: 0, returnedWeek2: 0 },
        activeLast7Days: 0,
      };
    }
    if (url === "/api/admin/client-errors") {
      return { errors: [] };
    }
    if (url.startsWith("/api/admin/ai-usage")) {
      return { days: [], alert: { minUnanswered: 5, unansweredRatio: 0.2 } };
    }
    if (url.startsWith("/api/admin/hands-free")) {
      return { days: [], users: { total: 0, returning: 0, activeLast7Days: 0 } };
    }
    if (url === "/api/feedback/admin") {
      if (feedbackError) throw Object.assign(new Error(feedbackError.message), { status: feedbackError.status });
      return items;
    }
    const put = url.match(/^\/api\/admin\/users\/(\w+)$/);
    if (put && method === "PUT") {
      if (updateError) throw Object.assign(new Error(updateError), { status: 400 });
      const body = JSON.parse(init!.body!) as { name: string; email: string; role: Role };
      return { _id: put[1], username: body.name, email: body.email, role: body.role };
    }
    const action = url.match(/^\/api\/admin\/coach-requests\/(\w+)\/(approve|reject)$/);
    if (action && method === "POST") {
      const found = requests.find((r) => r._id === action[1])!;
      return { ...found, status: action[2] === "approve" ? "approved" : "rejected" };
    }
    throw new Error(`inesperado: ${method} ${url}`);
  });
}

function renderPage(backend: Backend = {}, { role = "admin", token = "t" as string | null } = {}) {
  fakeBackend(backend);
  const store = configureStore({ reducer: { user: userReducer, userManagement: userManagementReducer } });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "admin", role }, token } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route path="/admin" element={<Admin />} />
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

const saveButton = (username: string) => screen.getByRole("button", { name: `Guardar cambios de ${username}` });

describe("Admin", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("sin sesión lleva al login y sin rol admin al inicio, sin pedir datos", async () => {
    renderPage({}, { role: "user" });
    expect(await screen.findByText("Página /home")).toBeTruthy();
    cleanup();
    renderPage({}, { token: null });
    expect(await screen.findByText("Página /login")).toBeTruthy();
    expect(calls("GET", "/api/admin/users")).toHaveLength(0);
  });

  it("lista usuarios y solo las solicitudes pendientes", async () => {
    renderPage({
      users: [ANA, JOSE, LEO],
      requests: [request("r1", ANA), request("r2", JOSE, "approved"), request("r3", LEO, "rejected")],
    });
    expect(await screen.findByDisplayValue("José Núñez")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Rol de Leo" })).toHaveProperty("value", "coach");
    expect(screen.getByText("Usuario: Ana (ana@correo.com)")).toBeTruthy();
    expect(screen.getByText("Quiero ser coach (r1)")).toBeTruthy();
    expect(screen.queryByText(/Quiero ser coach \(r2\)/)).toBeNull();
    expect(screen.queryByText(/Quiero ser coach \(r3\)/)).toBeNull();
  });

  it("muestra el uso de la IA", async () => {
    renderPage({ users: [ANA] });
    expect(await screen.findByRole("heading", { name: "Uso de la IA" })).toBeTruthy();
    expect(await screen.findByText("Sin uso de la IA en los últimos 14 días.")).toBeTruthy();
  });

  it("mientras carga no dice que no hay usuarios ni solicitudes", async () => {
    renderPage({ users: [ANA], requests: [request("r1", JOSE)] });

    expect(screen.queryByText("No se encontraron usuarios.")).toBeNull();
    expect(screen.queryByText("No hay solicitudes pendientes.")).toBeNull();
    expect(await screen.findByRole("button", { name: "Guardar cambios de Ana" })).toBeTruthy();
  });

  it("si fallan los usuarios lo dice en vez de mostrar la lista vacía, y Reintentar los carga", async () => {
    const loadFailures = { users: true };
    renderPage({ users: [ANA], requests: [request("r1", JOSE)], loadFailures });

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudieron cargar los usuarios.");
    expect(screen.queryByText("No se encontraron usuarios.")).toBeNull();
    expect(screen.getByRole("button", { name: "Aprobar solicitud de José Núñez" })).toBeTruthy();

    loadFailures.users = false;
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByRole("button", { name: "Guardar cambios de Ana" })).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("si fallan las solicitudes lo dice en vez de decir que no hay pendientes", async () => {
    renderPage({ users: [ANA], requests: [request("r1", JOSE)], loadFailures: { requests: true } });

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudieron cargar las solicitudes.");
    expect(screen.queryByText("No hay solicitudes pendientes.")).toBeNull();
    expect(screen.getByRole("button", { name: "Guardar cambios de Ana" })).toBeTruthy();
  });

  it("los campos y botones se nombran en español con el usuario", async () => {
    renderPage({ users: [ANA], requests: [request("r1", ANA)] });
    expect(await screen.findByRole("textbox", { name: "Nombre de Ana" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Email de Ana" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Rol de Ana" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Aprobar solicitud de Ana" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Rechazar solicitud de Ana" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Volver" })).toBeTruthy();
  });

  it("busca por nombre o correo sin distinguir mayúsculas", async () => {
    renderPage({ users: [ANA, JOSE, LEO] });
    await screen.findByDisplayValue("Ana");
    const search = screen.getByRole("textbox", { name: /Buscar usuario/ });
    await userEvent.type(search, "NÚÑEZ");
    expect(screen.getByDisplayValue("José Núñez")).toBeTruthy();
    expect(screen.queryByDisplayValue("Ana")).toBeNull();
    await userEvent.clear(search);
    await userEvent.type(search, "leo@correo");
    expect(screen.getByDisplayValue("Leo")).toBeTruthy();
    await userEvent.clear(search);
    await userEvent.type(search, "nadie");
    expect(screen.getByText("No se encontraron usuarios.")).toBeTruthy();
  });

  it("guardar manda nombre, correo y rol, avisa y actualiza la lista", async () => {
    renderPage({ users: [ANA, JOSE] });
    await screen.findByDisplayValue("José Núñez");
    expect(saveButton("José Núñez")).toHaveProperty("disabled", true);

    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Rol de José Núñez" }), "coach");
    await userEvent.click(saveButton("José Núñez"));

    expect(await screen.findByText("Usuario actualizado correctamente")).toBeTruthy();
    expect(calls("PUT", "/api/admin/users/u2")).toEqual([
      { name: "José Núñez", email: "josé.núñez@correo.com", role: "coach" },
    ]);
    expect(screen.getByRole("combobox", { name: "Rol de José Núñez" })).toHaveProperty("value", "coach");
    expect(saveButton("José Núñez")).toHaveProperty("disabled", true);
  });

  it("si el servidor rechaza el cambio, muestra su mensaje y conserva lo editado", async () => {
    renderPage({ users: [ANA], updateError: "El correo ya está en uso" });
    await userEvent.clear(await screen.findByRole("textbox", { name: "Email de Ana" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Email de Ana" }), "leo@correo.com");
    await userEvent.click(saveButton("Ana"));
    expect(await screen.findByText("El correo ya está en uso")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Email de Ana" })).toHaveProperty("value", "leo@correo.com");
    expect(saveButton("Ana")).toHaveProperty("disabled", false);
  });

  it("aprobar convierte al usuario en coach; rechazar quita la solicitud", async () => {
    renderPage({ users: [ANA, JOSE], requests: [request("r1", ANA), request("r2", JOSE)] });
    await userEvent.click(await screen.findByRole("button", { name: "Aprobar solicitud de Ana" }));
    expect(await screen.findByText("Solicitud de coach aprobada")).toBeTruthy();
    expect(screen.queryByText("Quiero ser coach (r1)")).toBeNull();
    expect(screen.getByRole("combobox", { name: "Rol de Ana" })).toHaveProperty("value", "coach");

    await userEvent.click(screen.getByRole("button", { name: "Rechazar solicitud de José Núñez" }));
    expect(await screen.findByText("No hay solicitudes pendientes.")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Rol de José Núñez" })).toHaveProperty("value", "user");
  });

  it("una solicitud de un usuario borrado se muestra sin romper la página y se puede rechazar", async () => {
    renderPage({ users: [ANA], requests: [request("r1", null)] });
    expect(await screen.findByText("Usuario: Usuario eliminado")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Aprobar solicitud de Usuario eliminado" }));
    expect(await screen.findByText("Solicitud de coach aprobada")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Rol de Ana" })).toHaveProperty("value", "user");
  });

  it("pagina de a 10 y permite volver a menos por página tras elegir 20", async () => {
    const many = Array.from({ length: 12 }, (_, i) => user(`p${i + 1}`, `Persona ${i + 1}`));
    renderPage({ users: many });
    await screen.findByDisplayValue("Persona 1");
    expect(screen.queryByDisplayValue("Persona 11")).toBeNull();
    expect(screen.getByText("de 2")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Página siguiente" }));
    expect(screen.getByDisplayValue("Persona 11")).toBeTruthy();
    expect(screen.queryByDisplayValue("Persona 1")).toBeNull();
    expect(screen.getByRole("button", { name: "Página siguiente" })).toHaveProperty("disabled", true);

    const perPage = screen.getByRole("combobox", { name: "Usuarios por página" });
    await userEvent.selectOptions(perPage, "20");
    expect(screen.getByDisplayValue("Persona 1")).toBeTruthy();
    expect(screen.getByDisplayValue("Persona 12")).toBeTruthy();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Usuarios por página" }), "5");
    expect(screen.getByText("de 3")).toBeTruthy();
  });

  it("comentarios: filtra por categoría y texto", async () => {
    renderPage({
      items: [
        feedback({
          id: "f1",
          category: "bug",
          message: "El timer se reinicia",
          rating: 2,
          platform: "android",
          appVersion: "1.4.0",
        }),
        feedback({
          id: "f2",
          category: "idea",
          message: "Modo oscuro más fuerte",
          username: "Leo",
          email: "leo@correo.com",
        }),
      ],
    });
    const section = within(await screen.findByRole("region", { name: "Comentarios (Tu opinión)" }));
    expect(await section.findByText("Mostrando 2 de 2 (máx. 100 recientes)")).toBeTruthy();
    expect(section.getByText("android · v1.4.0")).toBeTruthy();
    expect(section.getByLabelText("2 de 5")).toBeTruthy();

    await userEvent.selectOptions(section.getByRole("combobox", { name: "Filtrar por categoría" }), "idea");
    expect(section.getByText("Modo oscuro más fuerte")).toBeTruthy();
    expect(section.queryByText("El timer se reinicia")).toBeNull();

    await userEvent.type(section.getByRole("searchbox", { name: /Buscar por mensaje/ }), "timer");
    expect(section.getByText("Ningún comentario coincide con el filtro.")).toBeTruthy();
  });

  it("comentarios: un error se muestra y un 403 lleva al login", async () => {
    renderPage({ feedbackError: { status: 500, message: "Error al cargar comentarios" } });
    expect((await screen.findByRole("alert")).textContent).toBe("Error al cargar comentarios");
    cleanup();
    renderPage({ feedbackError: { status: 403, message: "Acceso denegado" } });
    expect(await screen.findByText("Página /login")).toBeTruthy();
  });

  describe("quitarse el rol de admin", () => {
    const WARNING = /Vas a quitarte el rol de administrador/;

    it("pide confirmación y, si se cancela, no guarda ni pierde lo editado", async () => {
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      renderPage({ users: [ME, ANA] });
      await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Rol de Admin Principal" }), "user");
      await userEvent.click(saveButton("Admin Principal"));

      expect(confirm).toHaveBeenCalledWith(expect.stringMatching(WARNING));
      expect(calls("PUT", "/api/admin/users/admin")).toHaveLength(0);
      expect(screen.getByRole("combobox", { name: "Rol de Admin Principal" })).toHaveProperty("value", "user");
      expect(saveButton("Admin Principal")).toHaveProperty("disabled", false);
    });

    it("al confirmar guarda, actualiza la sesión y sale de la administración", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(true);
      const store = renderPage({ users: [ME, ANA] });
      await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Rol de Admin Principal" }), "coach");
      await userEvent.click(saveButton("Admin Principal"));

      expect(await screen.findByText("Página /home")).toBeTruthy();
      expect(calls("PUT", "/api/admin/users/admin")).toEqual([
        { name: "Admin Principal", email: "admin.principal@correo.com", role: "coach" },
      ]);
      expect(store.getState().user.user?.role).toBe("coach");
      expect(store.getState().user.token).toBe("t");
    });

    it("si el servidor rechaza el cambio, sigue siendo admin y se queda en la pantalla", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(true);
      const store = renderPage({ users: [ME], updateError: "Error al actualizar usuario" });
      await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Rol de Admin Principal" }), "user");
      await userEvent.click(saveButton("Admin Principal"));
      expect(await screen.findByText("Error al actualizar usuario")).toBeTruthy();
      expect(store.getState().user.user?.role).toBe("admin");
    });

    it("no pregunta al cambiar el rol de otro usuario ni al editar solo el propio nombre", async () => {
      const confirm = vi.spyOn(window, "confirm");
      renderPage({ users: [ME, ANA] });
      await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Rol de Ana" }), "admin");
      await userEvent.click(saveButton("Ana"));
      await screen.findByText("Usuario actualizado correctamente");

      await userEvent.type(screen.getByRole("textbox", { name: "Nombre de Admin Principal" }), " 2");
      await userEvent.click(saveButton("Admin Principal"));
      expect(await screen.findByDisplayValue("Admin Principal 2")).toBeTruthy();
      await screen.findAllByText("Usuario actualizado correctamente");
      expect(calls("PUT", "/api/admin/users/admin")).toEqual([
        { name: "Admin Principal 2", email: "admin.principal@correo.com", role: "admin" },
      ]);
      expect(confirm).not.toHaveBeenCalled();
    });
  });

  describe("quitar el rol de coach", () => {
    const WARNING = /Leo dejará de ser coach: sus clientes quedarán sin coach/;

    it("pide confirmación y, si se cancela, no guarda", async () => {
      const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
      renderPage({ users: [ME, LEO] });
      await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Rol de Leo" }), "user");
      await userEvent.click(saveButton("Leo"));

      expect(confirm).toHaveBeenCalledWith(expect.stringMatching(WARNING));
      expect(calls("PUT", "/api/admin/users/u3")).toHaveLength(0);
      expect(screen.getByRole("combobox", { name: "Rol de Leo" })).toHaveProperty("value", "user");
    });

    it("al confirmar guarda el cambio", async () => {
      vi.spyOn(window, "confirm").mockReturnValue(true);
      renderPage({ users: [ME, LEO] });
      await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Rol de Leo" }), "admin");
      await userEvent.click(saveButton("Leo"));

      expect(await screen.findByText("Usuario actualizado correctamente")).toBeTruthy();
      expect(calls("PUT", "/api/admin/users/u3")).toEqual([{ name: "Leo", email: LEO.email, role: "admin" }]);
    });

    it("no pregunta al editar a un coach sin quitarle el rol", async () => {
      const confirm = vi.spyOn(window, "confirm");
      renderPage({ users: [ME, LEO] });
      await userEvent.type(await screen.findByRole("textbox", { name: "Nombre de Leo" }), " 2");
      await userEvent.click(saveButton("Leo"));

      expect(await screen.findByText("Usuario actualizado correctamente")).toBeTruthy();
      expect(confirm).not.toHaveBeenCalled();
    });
  });
});
