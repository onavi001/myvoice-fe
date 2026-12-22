// Bienvenida de la primera apertura en la app: dos caminos claros.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

const { default: Welcome } = await import("./Welcome");

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

function renderWelcome() {
  render(
    <MemoryRouter initialEntries={["/bienvenida"]}>
      <Routes>
        <Route path="/bienvenida" element={<Welcome />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("bienvenida", () => {
  afterEach(cleanup);

  it("lleva a crear la rutina sin registrarse", async () => {
    renderWelcome();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/1 minuto/);
    await userEvent.click(screen.getByRole("link", { name: "Crear mi rutina gratis" }));
    expect(screen.getByText("Página /empezar")).toBeTruthy();
  });

  it("quien ya tiene cuenta va al login", async () => {
    renderWelcome();
    await userEvent.click(screen.getByRole("link", { name: "Ya tengo cuenta" }));
    expect(screen.getByText("Página /login")).toBeTruthy();
  });
});
