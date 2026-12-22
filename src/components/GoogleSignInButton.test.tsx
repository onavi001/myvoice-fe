// Botón "Continuar con Google" (web): solo aparece con el client ID configurado y entrega el ID token.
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
vi.mock("./InstallPrompt", () => ({ default: () => null }));

type GisInit = { client_id: string; callback: (r: { credential: string }) => void };
const gis = {
  initialize: vi.fn<(config: GisInit) => void>(),
  renderButton: vi.fn((el: HTMLElement) => {
    const button = document.createElement("button");
    button.textContent = "Google";
    el.appendChild(button);
  }),
};

const { default: GoogleSignInButton } = await import("./GoogleSignInButton");
const { setupStore } = await import("../store");
const { default: Login } = await import("../pages/Login");

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

describe("Continuar con Google", () => {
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

  it("sin client ID no se muestra", () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "");
    const { container } = render(<GoogleSignInButton onCredential={vi.fn()} />);
    expect(container.innerHTML).toBe("");
    expect(gis.initialize).not.toHaveBeenCalled();
  });

  it("con client ID muestra el botón y entrega el token", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "web-client.apps.googleusercontent.com");
    const onCredential = vi.fn();
    render(<GoogleSignInButton onCredential={onCredential} />);
    await vi.waitFor(() => expect(gis.renderButton).toHaveBeenCalled());
    expect(gis.initialize.mock.calls[0][0].client_id).toBe("web-client.apps.googleusercontent.com");
    gis.initialize.mock.calls[0][0].callback({ credential: "id-token" });
    expect(onCredential).toHaveBeenCalledWith("id-token");
  });

  it("en el login entra con Google y va al inicio", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "web-client.apps.googleusercontent.com");
    apiClient.mockImplementation(async (url: string, init?: { method?: string; body?: string }) => {
      if (url === "/api/auth/google" && init?.method === "POST") {
        expect(JSON.parse(init.body!)).toEqual({ idToken: "id-token" });
        return {
          token: "tok",
          user: { _id: "u1", username: "Ana", email: "ana@gmail.com", role: "user" },
          created: true,
        };
      }
      throw new Error(`inesperado ${url}`);
    });
    render(
      <Provider store={setupStore()}>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="*" element={<Where />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    await vi.waitFor(() => expect(gis.renderButton).toHaveBeenCalled());
    gis.initialize.mock.calls[0][0].callback({ credential: "id-token" });
    expect(await screen.findByText("Página /home")).toBeTruthy();
  });

  it("si falla al entrar con Google lo dice", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "web-client.apps.googleusercontent.com");
    apiClient.mockRejectedValue({
      message: "No pudimos verificar tu cuenta de Google. Inténtalo de nuevo.",
      status: 401,
    });
    render(
      <Provider store={setupStore()}>
        <MemoryRouter initialEntries={["/login"]}>
          <Routes>
            <Route path="/login" element={<Login />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    await vi.waitFor(() => expect(gis.renderButton).toHaveBeenCalled());
    gis.initialize.mock.calls[0][0].callback({ credential: "id-token" });
    expect(await screen.findByText(/No pudimos verificar tu cuenta de Google/)).toBeTruthy();
    void userEvent;
  });
});
