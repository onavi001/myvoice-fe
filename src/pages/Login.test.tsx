import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { Provider, useSelector } from "react-redux";
import { MemoryRouter, Navigate, Route, Routes, useLocation, type InitialEntry } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Init = { method?: string; body?: string };
const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));
vi.mock("../components/InstallPrompt", () => ({ default: () => null }));

const { default: userReducer } = await import("../store/userSlice");
const { default: Login } = await import("./Login");

const user = { _id: "u1", username: "Ana", email: "ana@example.com", role: "user" };

/** Igual que la ruta protegida de App: sin token manda a /login recordando de dónde venía. */
function Protected({ children }: { children: ReactNode }) {
  const token = useSelector((state: { user: { token: string | null } }) => state.user.token);
  const location = useLocation();
  if (!token) return <Navigate to="/login" state={{ from: location }} replace />;
  return <>{children}</>;
}

function Where() {
  const location = useLocation();
  return <p>{`Página ${location.pathname}${location.search}`}</p>;
}

function renderLogin(initialEntries: InitialEntry[] = ["/login"]) {
  const store = configureStore({ reducer: { user: userReducer } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="*"
            element={
              <Protected>
                <Where />
              </Protected>
            }
          />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const type = (placeholder: string, value: string) => userEvent.type(screen.getByPlaceholderText(placeholder), value);
const calls = (url: string) => apiClient.mock.calls.filter(([u]) => u === url);

describe("Login", () => {
  beforeEach(() => {
    apiClient.mockReset();
    apiClient.mockImplementation(async (url: string) => {
      if (url === "/api/auth/login") return { token: "t1", user };
      if (url === "/api/users") return { userId: "u1" };
      return {};
    });
    localStorage.clear();
  });
  afterEach(cleanup);

  it("indica al gestor de contraseñas qué es cada campo", async () => {
    renderLogin();
    const autocomplete = (placeholder: string) => screen.getByPlaceholderText(placeholder).getAttribute("autocomplete");
    expect(autocomplete("Correo electrónico")).toBe("email");
    expect(autocomplete("Contraseña")).toBe("current-password");

    await userEvent.click(screen.getByRole("button", { name: "¿No tienes cuenta? Regístrate" }));
    expect(autocomplete("Nombre de usuario")).toBe("nickname");
    expect(autocomplete("Contraseña")).toBe("new-password");
  });

  it("el nombre de usuario no pasa del máximo que acepta el servidor", async () => {
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "¿No tienes cuenta? Regístrate" }));
    expect(screen.getByPlaceholderText("Nombre de usuario").getAttribute("maxlength")).toBe("80");
  });

  it("inicia sesión y entra a /home", async () => {
    const store = renderLogin();
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "secreta");
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));

    expect(await screen.findByText("Página /home")).toBeTruthy();
    expect(JSON.parse((calls("/api/auth/login")[0][1] as Init).body!)).toEqual({
      email: "ana@example.com",
      password: "secreta",
    });
    expect(store.getState().user.token).toBe("t1");
  });

  it("vuelve a la ruta indicada como texto (enlace de invitación de coach)", async () => {
    renderLogin([{ pathname: "/login", state: { from: "/join-coach/ABC123" } }]);
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "secreta");
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
    expect(await screen.findByText("Página /join-coach/ABC123")).toBeTruthy();
  });

  it("tras caducar la sesión, vuelve a la página protegida que se intentaba abrir", async () => {
    renderLogin(["/routine?day=2"]);
    expect(await screen.findByPlaceholderText("Correo electrónico")).toBeTruthy();
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "secreta");
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
    expect(await screen.findByText("Página /routine?day=2")).toBeTruthy();
  });

  it("ignora destinos externos", async () => {
    renderLogin([{ pathname: "/login", state: { from: "//evil.example.com" } }]);
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "secreta");
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
    expect(await screen.findByText("Página /home")).toBeTruthy();
  });

  it("muestra el motivo del error que da el servidor", async () => {
    apiClient.mockRejectedValueOnce({ message: "Correo o contraseña incorrectos", status: 401 });
    renderLogin();
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "mala");
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
    expect(await screen.findByText("Correo o contraseña incorrectos")).toBeTruthy();
  });

  it("si el servidor no da motivo, muestra el mensaje genérico", async () => {
    apiClient.mockRejectedValueOnce({});
    renderLogin();
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "mala");
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
    expect(await screen.findByText("Error al iniciar sesión")).toBeTruthy();
  });

  it("al registrarse crea la cuenta, inicia sesión y entra a /home", async () => {
    const store = renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "¿No tienes cuenta? Regístrate" }));
    await type("Nombre de usuario", "Ana");
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "mi clave");
    await userEvent.click(screen.getByRole("button", { name: "Registrarse" }));

    expect(await screen.findByText("Página /home")).toBeTruthy();
    expect(JSON.parse((calls("/api/users")[0][1] as Init).body!)).toEqual({
      username: "Ana",
      email: "ana@example.com",
      password: "mi clave",
    });
    expect(calls("/api/auth/login")).toHaveLength(1);
    expect(store.getState().user.token).toBe("t1");
  });

  it("al registrarse exige al menos 8 caracteres de cualquier tipo, pero para entrar vale cualquiera", async () => {
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "¿No tienes cuenta? Regístrate" }));
    expect(screen.getByText("Mínimo 8 caracteres.")).toBeTruthy();
    await type("Nombre de usuario", "Ana");
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "corta1");
    await userEvent.click(screen.getByRole("button", { name: "Registrarse" }));
    expect(screen.getByText("La contraseña debe tener al menos 8 caracteres")).toBeTruthy();
    expect(apiClient).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: /Inicia sesión/ }));
    expect(screen.queryByText("Mínimo 8 caracteres.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Iniciar Sesión" }));
    expect(await screen.findByText("Página /home")).toBeTruthy();
    expect(calls("/api/auth/login")).toHaveLength(1);
  });

  it("si el correo ya está registrado lo dice", async () => {
    apiClient.mockRejectedValueOnce({ message: "El usuario ya existe", status: 400 });
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "¿No tienes cuenta? Regístrate" }));
    await type("Nombre de usuario", "Ana");
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "secreta-1");
    await userEvent.click(screen.getByRole("button", { name: "Registrarse" }));
    expect(await screen.findByText("El usuario ya existe")).toBeTruthy();
    expect(calls("/api/auth/login")).toHaveLength(0);
  });

  it("si la cuenta se crea pero falla el inicio de sesión, lo explica y vuelve al modo login", async () => {
    apiClient.mockImplementation(async (url: string) => {
      if (url === "/api/users") return { userId: "u1" };
      throw { message: "El servidor tardó demasiado.", status: 504 };
    });
    renderLogin();
    await userEvent.click(screen.getByRole("button", { name: "¿No tienes cuenta? Regístrate" }));
    await type("Nombre de usuario", "Ana");
    await type("Correo electrónico", "ana@example.com");
    await type("Contraseña", "secreta-1");
    await userEvent.click(screen.getByRole("button", { name: "Registrarse" }));
    expect(
      await screen.findByText(
        "Tu cuenta se creó, pero no pudimos iniciar sesión: El servidor tardó demasiado. Intenta de nuevo en un momento."
      )
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Iniciar Sesión" })).toBeTruthy();
    expect(screen.queryByPlaceholderText("Nombre de usuario")).toBeNull();
  });
});
