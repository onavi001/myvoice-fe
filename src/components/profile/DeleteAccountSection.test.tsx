// Eliminar la cuenta: con la contraseña o, en cuentas creadas con Google, confirmando con Google.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

type GisInit = { client_id: string; callback: (r: { credential: string }) => void };
const gis = {
  initialize: vi.fn<(config: GisInit) => void>(),
  renderButton: vi.fn(),
};

const { default: DeleteAccountSection } = await import("./DeleteAccountSection");
const { setupStore } = await import("../../store");

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

function renderSection() {
  const store = setupStore();
  store.dispatch({
    type: "user/setUser",
    payload: { user: { _id: "u1", username: "Ana", email: "ana@gmail.com", role: "user" }, token: "tok" },
  });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/profile"]}>
        <Routes>
          <Route path="/profile" element={<DeleteAccountSection isCoach={false} />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

describe("Eliminar cuenta", () => {
  beforeEach(() => {
    apiClient.mockReset();
    gis.initialize.mockClear();
    gis.renderButton.mockClear();
    (window as unknown as { google?: unknown }).google = { accounts: { id: gis } };
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    delete (window as unknown as { google?: unknown }).google;
  });

  it("con la contraseña borra la cuenta y vuelve al login", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "");
    apiClient.mockResolvedValue({});
    const store = renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Eliminar mi cuenta" }));
    expect(screen.queryByText(/confirma con Google/)).toBeNull();
    await userEvent.type(screen.getByLabelText("Contraseña actual"), "secreta");
    await userEvent.click(screen.getByRole("button", { name: "Eliminar definitivamente" }));

    expect(await screen.findByText("Página /login")).toBeTruthy();
    expect(apiClient).toHaveBeenCalledWith("/api/profile", {
      method: "DELETE",
      body: JSON.stringify({ password: "secreta" }),
    });
    expect(store.getState().user.user).toBeNull();
  });

  it("si entró con Google puede confirmar con Google", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "web-client.apps.googleusercontent.com");
    apiClient.mockResolvedValue({});
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Eliminar mi cuenta" }));
    expect(screen.getByText(/¿Entraste con Google\? Confirma con Google/)).toBeTruthy();
    await vi.waitFor(() => expect(gis.renderButton).toHaveBeenCalled());

    gis.initialize.mock.calls[0][0].callback({ credential: "id-token" });

    expect(await screen.findByText("Página /login")).toBeTruthy();
    expect(apiClient).toHaveBeenCalledWith("/api/profile", {
      method: "DELETE",
      body: JSON.stringify({ googleIdToken: "id-token" }),
    });
  });

  it("si Google es de otra cuenta lo dice y no sale", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "web-client.apps.googleusercontent.com");
    apiClient.mockRejectedValue({ message: "Esa cuenta de Google no es la de este usuario", status: 400 });
    renderSection();
    await userEvent.click(screen.getByRole("button", { name: "Eliminar mi cuenta" }));
    await vi.waitFor(() => expect(gis.renderButton).toHaveBeenCalled());

    gis.initialize.mock.calls[0][0].callback({ credential: "id-token" });

    expect((await screen.findByRole("alert")).textContent).toBe("Esa cuenta de Google no es la de este usuario");
    expect(screen.queryByText("Página /login")).toBeNull();
  });
});
