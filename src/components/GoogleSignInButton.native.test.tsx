// "Continuar con Google" en la app Android: botón propio que abre el selector de cuentas nativo.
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
vi.mock("../utils/platform", () => ({
  isWebPlatform: () => false,
  isNativeAndroid: () => true,
}));

const socialLogin = {
  initialize: vi.fn<(options: unknown) => Promise<void>>(async () => {}),
  login: vi.fn<(options: unknown) => Promise<unknown>>(async () => ({})),
};
vi.mock("@capgo/capacitor-social-login", () => ({ SocialLogin: socialLogin }));

const { default: GoogleSignInButton } = await import("./GoogleSignInButton");
const { resetGoogleNativeSignInForTests } = await import("../utils/googleNativeSignIn");
const { setupStore } = await import("../store");
const { default: Login } = await import("../pages/Login");

const CLIENT_ID = "web-client.apps.googleusercontent.com";

function googleResult(idToken: string | null) {
  return {
    provider: "google",
    result: { responseType: "online", idToken, accessToken: null, profile: { email: "ana@gmail.com" } },
  };
}

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

describe("Continuar con Google en Android", () => {
  beforeEach(() => {
    apiClient.mockReset();
    socialLogin.initialize.mockClear();
    socialLogin.login.mockReset();
    resetGoogleNativeSignInForTests();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("sin client ID no se muestra", () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", "");
    const { container } = render(<GoogleSignInButton onCredential={vi.fn()} />);
    expect(container.innerHTML).toBe("");
  });

  it("abre el selector nativo con el client ID web y entrega el token", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", CLIENT_ID);
    socialLogin.login.mockResolvedValue(googleResult("id-token"));
    const onCredential = vi.fn();
    render(<GoogleSignInButton onCredential={onCredential} />);

    await userEvent.click(screen.getByRole("button", { name: "Continuar con Google" }));

    await vi.waitFor(() => expect(onCredential).toHaveBeenCalledWith("id-token"));
    expect(socialLogin.initialize).toHaveBeenCalledWith({
      google: { webClientId: CLIENT_ID, mode: "online", skipAuthOnlyAuthorizationAfterSignIn: true },
    });
    expect(socialLogin.login).toHaveBeenCalledWith({ provider: "google", options: {} });
  });

  it("inicializa el plugin una sola vez", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", CLIENT_ID);
    socialLogin.login.mockResolvedValue(googleResult("id-token"));
    render(<GoogleSignInButton onCredential={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Continuar con Google" });
    await userEvent.click(button);
    await vi.waitFor(() => expect(socialLogin.login).toHaveBeenCalledTimes(1));
    await userEvent.click(button);
    await vi.waitFor(() => expect(socialLogin.login).toHaveBeenCalledTimes(2));
    expect(socialLogin.initialize).toHaveBeenCalledTimes(1);
  });

  it("si el usuario cierra el selector no muestra error", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", CLIENT_ID);
    socialLogin.login.mockRejectedValue(
      Object.assign(new Error("Google Sign-In cancelled by user"), { code: "USER_CANCELLED" })
    );
    const onCredential = vi.fn();
    render(<GoogleSignInButton onCredential={onCredential} />);
    const button = screen.getByRole("button", { name: "Continuar con Google" });
    await userEvent.click(button);
    await vi.waitFor(() => expect((button as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(onCredential).not.toHaveBeenCalled();
  });

  it("si Google falla lo dice y deja reintentar", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", CLIENT_ID);
    socialLogin.login.mockRejectedValueOnce(new Error("Google Sign-In failed: No credentials available"));
    render(<GoogleSignInButton onCredential={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Continuar con Google" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/No se pudo abrir Google/);
    expect((screen.getByRole("button", { name: "Continuar con Google" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("si Google no devuelve token lo dice", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", CLIENT_ID);
    socialLogin.login.mockResolvedValue(googleResult(null));
    const onCredential = vi.fn();
    render(<GoogleSignInButton onCredential={onCredential} />);
    await userEvent.click(screen.getByRole("button", { name: "Continuar con Google" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/No se pudo abrir Google/);
    expect(onCredential).not.toHaveBeenCalled();
  });

  it("en el login de la app entra con Google y va al inicio", async () => {
    vi.stubEnv("VITE_GOOGLE_WEB_CLIENT_ID", CLIENT_ID);
    socialLogin.login.mockResolvedValue(googleResult("id-token"));
    apiClient.mockImplementation(async (url: string, init?: { method?: string; body?: string }) => {
      if (url === "/api/auth/google" && init?.method === "POST") {
        expect(JSON.parse(init.body!)).toEqual({ idToken: "id-token" });
        return {
          token: "tok",
          user: { _id: "u1", username: "Ana", email: "ana@gmail.com", role: "user" },
          created: false,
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
    await userEvent.click(screen.getByRole("button", { name: "Continuar con Google" }));
    expect(await screen.findByText("Página /home")).toBeTruthy();
  });
});
