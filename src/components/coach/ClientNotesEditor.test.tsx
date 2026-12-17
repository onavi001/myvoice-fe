import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IUser } from "../../models/Users";
import ClientNotesEditor from "./ClientNotesEditor";

const client = { _id: "c1", username: "Ana", goals: ["Fuerza"], notes: "Rodilla sensible" } as unknown as IUser;

afterEach(cleanup);

describe("ClientNotesEditor", () => {
  it("deja claro que el cliente ve y edita los objetivos y notas", async () => {
    render(<ClientNotesEditor client={client} onSave={vi.fn(async () => {})} />);
    expect(screen.getByText("Ana también los ve y puede editarlos desde su perfil.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Editar" }));
    const notes = screen.getByRole("textbox", { name: "Notas" });
    expect(notes.getAttribute("aria-describedby")).toBeTruthy();
    expect(document.getElementById(notes.getAttribute("aria-describedby")!)?.textContent).toBe(
      "Ana también los ve y puede editarlos desde su perfil."
    );
    expect(screen.queryByText("Notas del coach")).toBeNull();
  });

  it("objetivos y notas no pasan del máximo que acepta el servidor", async () => {
    render(<ClientNotesEditor client={client} onSave={vi.fn(async () => {})} />);
    await userEvent.click(screen.getByRole("button", { name: "Editar" }));
    expect(screen.getByRole("textbox", { name: "Objetivos" }).getAttribute("maxlength")).toBe("2000");
    expect(screen.getByRole("textbox", { name: "Notas" }).getAttribute("maxlength")).toBe("4000");
  });

  it("el botón de cancelar tiene nombre y descarta los cambios", async () => {
    render(<ClientNotesEditor client={client} onSave={vi.fn(async () => {})} />);
    await userEvent.click(screen.getByRole("button", { name: "Editar" }));
    await userEvent.clear(screen.getByRole("textbox", { name: "Notas" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText("Rodilla sensible")).toBeTruthy();
  });

  it("guarda objetivos y notas y avisa si falla", async () => {
    const onSave = vi.fn(async () => {
      throw new Error("500");
    });
    render(<ClientNotesEditor client={client} onSave={onSave} />);
    await userEvent.click(screen.getByRole("button", { name: "Editar" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Objetivos" }), ", cardio");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(onSave).toHaveBeenCalledWith({ goals: "Fuerza, cardio", notes: "Rodilla sensible" });
    expect((await screen.findByRole("alert")).textContent).toBe("No se pudo guardar");
  });
});
