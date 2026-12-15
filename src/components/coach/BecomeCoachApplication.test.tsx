import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: userReducer } = await import("../../store/userSlice");
const { default: userManagementReducer } = await import("../../store/userManagementSlice");
const { default: BecomeCoachApplication } = await import("./BecomeCoachApplication");

type Init = { method?: string; body?: string };
type Request = { _id: string; message: string; status: "pending" | "approved" | "rejected" };

const ME = { _id: "u1", username: "Ana", email: "ana@correo.com", role: "user" };

/**
 * Responde como el backend: GET /api/admin/user devuelve la última solicitud o null, y POST rechaza
 * con 400 si ya hay una pendiente. `failLoads` hace fallar ese número de cargas.
 */
function fakeBackend(initial: Request | null, failLoads = 0) {
  let current = initial;
  let failures = failLoads;
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const method = init?.method ?? "GET";
    if (url === "/api/admin/user" && method === "GET") {
      if (failures > 0) {
        failures -= 1;
        throw Object.assign(new Error(""), { status: 500 });
      }
      return current;
    }
    if (url === "/api/admin/coach-requests" && method === "POST") {
      if (current?.status === "pending") {
        throw Object.assign(new Error("Ya tienes una solicitud pendiente"), { status: 400 });
      }
      current = { _id: "r2", message: JSON.parse(init?.body ?? "{}").message, status: "pending" };
      return current;
    }
    throw new Error(`Unexpected ${method} ${url}`);
  });
}

function renderApplication() {
  const store = configureStore({ reducer: { user: userReducer, userManagement: userManagementReducer } });
  store.dispatch({ type: "user/setUser", payload: { user: ME, token: "t" } });
  render(
    <Provider store={store}>
      <BecomeCoachApplication />
    </Provider>
  );
}

beforeEach(() => {
  apiClient.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("BecomeCoachApplication", () => {
  it("sends a request and then shows it as pending", async () => {
    fakeBackend(null);
    renderApplication();
    await userEvent.type(await screen.findByLabelText("Mensaje para el equipo"), "Soy entrenador");
    await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));

    expect((await screen.findByRole("status")).textContent).toBe("Solicitud enviada correctamente.");
    expect(screen.getByText("Solicitud en revisión")).toBeTruthy();
    expect(screen.queryByLabelText("Mensaje para el equipo")).toBeNull();
  });

  it("does not offer the form when the current request could not be loaded, and can retry", async () => {
    fakeBackend({ _id: "r1", message: "Hola", status: "pending" }, 1);
    renderApplication();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("No se pudo cargar tu solicitud de coach.");
    expect(screen.queryByLabelText("Mensaje para el equipo")).toBeNull();
    expect(screen.queryByRole("button", { name: "Enviar solicitud" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("Solicitud en revisión")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lets the user apply again after a rejection", async () => {
    fakeBackend({ _id: "r1", message: "Hola", status: "rejected" });
    renderApplication();
    expect(await screen.findByText(/fue rechazada/)).toBeTruthy();
    expect(screen.getByLabelText("Mensaje para el equipo")).toBeTruthy();
  });

  it("asks for a message before sending", async () => {
    fakeBackend(null);
    renderApplication();
    await userEvent.click(await screen.findByRole("button", { name: "Enviar solicitud" }));
    expect(screen.getByRole("alert").textContent).toBe("Cuéntanos por qué quieres ser coach.");
    expect(apiClient).toHaveBeenCalledTimes(1);
  });
});
