import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LazyDatePicker from "./LazyDatePicker";

describe("LazyDatePicker", () => {
  it("muestra un campo provisional y luego el selector real con la fecha", async () => {
    render(
      <LazyDatePicker
        selected={new Date(2026, 11, 12)}
        onChange={vi.fn()}
        dateFormat="yyyy-MM-dd"
        className="campo"
        aria-label="Fecha"
      />
    );

    const placeholder = screen.getByLabelText("Fecha") as HTMLInputElement;
    expect(placeholder.disabled).toBe(true);
    expect(placeholder.className).toBe("campo");

    // react-datepicker no reenvía aria-label al input; se identifica por su valor.
    // La importación dinámica puede tardar más de 1 s con toda la suite en paralelo.
    const real = (await screen.findByDisplayValue("2026-12-12", {}, { timeout: 10_000 })) as HTMLInputElement;
    expect(real.disabled).toBe(false);
    expect(real.className).toContain("campo");
    expect(screen.queryByLabelText("Fecha")).toBeNull();
  });
});
