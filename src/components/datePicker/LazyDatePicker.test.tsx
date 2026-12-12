import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LazyDatePicker from "./LazyDatePicker";

function Labeled() {
  return (
    <>
      <label htmlFor="fecha">Fecha</label>
      <LazyDatePicker
        id="fecha"
        selected={new Date(2026, 11, 12)}
        onChange={vi.fn()}
        dateFormat="yyyy-MM-dd"
        className="campo"
      />
    </>
  );
}

describe("LazyDatePicker", () => {
  it("queda asociado a su etiqueta mientras carga y una vez cargado", async () => {
    render(<Labeled />);

    const placeholder = screen.getByLabelText("Fecha") as HTMLInputElement;
    expect(placeholder.disabled).toBe(true);
    expect(placeholder.className).toBe("campo");

    // La importación dinámica puede tardar más de 1 s con toda la suite en paralelo.
    await waitFor(() => expect((screen.getByLabelText("Fecha") as HTMLInputElement).disabled).toBe(false), {
      timeout: 10_000,
    });
    const real = screen.getByLabelText("Fecha") as HTMLInputElement;
    expect(real.value).toBe("2026-12-12");
    expect(real.className).toContain("campo");
  });
});
