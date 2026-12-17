import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import RoutineAIImportSection, { type RoutineImportPayload } from "./RoutineAIImportSection";

const txt = (name: string, content: string, type = "text/plain") => new File([content], name, { type });

function renderSection() {
  const onImport = vi.fn<(payload: RoutineImportPayload) => Promise<void>>(async () => {});
  render(<RoutineAIImportSection onImport={onImport} />);
  const user = userEvent.setup({ applyAccept: false });
  const input = screen.getByLabelText("Seleccionar archivos de rutina") as HTMLInputElement;
  return { onImport, user, input };
}

const listedFiles = () =>
  screen.queryAllByRole("button", { name: /^Quitar / }).map((b) => b.getAttribute("aria-label"));

describe("RoutineAIImportSection", () => {
  afterEach(cleanup);

  it("el nombre y las notas no pasan del máximo que acepta el servidor", () => {
    renderSection();
    expect(screen.getByLabelText("Nombre (opcional)").getAttribute("maxlength")).toBe("120");
    expect(screen.getByLabelText("Notas para la IA (opcional)").getAttribute("maxlength")).toBe("1000");
  });

  it("acepta un .TXT en mayúsculas aunque el sistema no diga su tipo", async () => {
    const { onImport, user, input } = renderSection();
    await user.upload(input, txt("RUTINA.TXT", "Lunes: sentadilla 4x8", ""));
    await user.click(screen.getByRole("button", { name: "Importar rutina con IA" }));

    await vi.waitFor(() => expect(onImport).toHaveBeenCalledTimes(1));
    expect(onImport.mock.calls[0][0]).toMatchObject({
      name: "Rutina importada",
      extractedText: "--- RUTINA.TXT ---\nLunes: sentadilla 4x8",
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("rechaza al elegirlo un archivo que no es PDF ni TXT", async () => {
    const { user, input } = renderSection();
    await user.upload(input, [txt("plan.docx", "x", "application/msword"), txt("plan.txt", "Lunes")]);

    expect(screen.getByRole("alert").textContent).toBe('"plan.docx" no es compatible. Usa PDF o TXT.');
    expect(listedFiles()).toEqual(["Quitar plan.txt"]);
  });

  it("avisa de los archivos que no entran (máximo 4) y no repite uno ya elegido", async () => {
    const { user, input } = renderSection();
    await user.upload(input, [txt("a.txt", "a"), txt("b.txt", "b"), txt("c.txt", "c")]);
    await user.upload(input, [txt("a.txt", "a"), txt("d.txt", "d"), txt("e.txt", "e")]);

    expect(listedFiles()).toEqual(["Quitar a.txt", "Quitar b.txt", "Quitar c.txt", "Quitar d.txt"]);
    expect(screen.getByRole("alert").textContent).toBe("Máximo 4 archivos por importación. No se agregó: e.txt.");
  });

  it("un archivo sin texto muestra el aviso con acentos", async () => {
    const { onImport, user, input } = renderSection();
    await user.upload(input, txt("vacio.txt", "   "));
    await user.click(screen.getByRole("button", { name: "Importar rutina con IA" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "No se detectó contenido útil. Prueba otro PDF o un documento con texto."
    );
    expect(onImport).not.toHaveBeenCalled();
  });

  it("el botón de archivos se nombra con su etiqueta", () => {
    renderSection();
    expect(screen.getByRole("button", { name: /Elegir archivos/ })).toBeTruthy();
  });
});
