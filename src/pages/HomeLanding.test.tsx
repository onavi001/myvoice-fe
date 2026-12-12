// Inicio (con sesión) y página pública de presentación.
import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const { default: userReducer } = await import("../store/userSlice");
const { default: Home } = await import("./Home");
const { default: Landing } = await import("./Landing");

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

function renderAt(path: string, user: Record<string, unknown> | null) {
  const store = configureStore({ reducer: { user: userReducer } });
  if (user) store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", ...user }, token: "t" } });
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/home" element={<Home />} />
          <Route path="/" element={<Landing />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
}

describe("inicio", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("sin sesión lleva al login sin navegar durante el render", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    renderAt("/home", null);
    expect(await screen.findByText("Página /login")).toBeTruthy();
    expect([...warn.mock.calls, ...error.mock.calls].flat().join(" ")).not.toMatch(/navigate\(\)|while rendering/);
  });

  it("saluda al usuario y lleva a rutinas, progreso, nueva rutina y tu opinión", async () => {
    for (const [name, path] of [
      ["Ir a Rutinas", "/routine"],
      ["Ver Progreso", "/progress"],
      ["Nueva Rutina", "/routine-form"],
      ["Cuéntanos en Tu opinión", "/tu-opinion"],
    ]) {
      renderAt("/home", { username: "Ana", role: "user" });
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("¡Bienvenido, Ana!");
      await userEvent.click(screen.getByRole("button", { name }));
      expect(screen.getByText(`Página ${path}`)).toBeTruthy();
      cleanup();
    }
  });

  it.each([
    [{ role: "user" }, "Mi Entrenador", "Buscar coach", "/my-coach"],
    [{ role: "user", coachId: "c1" }, "Mi Entrenador", "Mi coach", "/my-coach"],
    [{ role: "coach" }, "Mis Clientes", "Ver clientes", "/coach"],
    [{ role: "admin" }, "Administración", "Ir al panel", "/admin"],
  ])("la tarjeta de coach se adapta al rol %o", async (user, heading, button, path) => {
    renderAt("/home", { username: "Ana", ...user });
    expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: button }));
    expect(screen.getByText(`Página ${path}`)).toBeTruthy();
  });
});

describe("presentación", () => {
  afterEach(cleanup);

  it("enlaza a Google Play en una pestaña nueva segura y al login", () => {
    renderAt("/", null);
    const store = "https://play.google.com/store/apps/details?id=com.onavi001.myvoicefit";
    for (const name of [/Descargar gratis/, /Ver en Google Play/]) {
      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe(store);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
      expect(link.textContent).toContain("se abre en una pestaña nueva");
    }
    expect(screen.getByRole("link", { name: "Entrar" }).getAttribute("href")).toBe("/login");
    expect(screen.getByRole("link", { name: "Ya tengo cuenta" }).getAttribute("href")).toBe("/login");
  });

  it("el menú principal apunta a secciones que existen", () => {
    renderAt("/", null);
    const nav = screen.getByRole("navigation", { name: "Principal" });
    for (const link of within(nav).getAllByRole("link")) {
      const href = link.getAttribute("href")!;
      if (href.startsWith("#")) expect(document.getElementById(href.slice(1))).toBeTruthy();
    }
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Tu gym, organizado");
    expect(screen.getAllByRole("article")).toHaveLength(4);
  });
});
