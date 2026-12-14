import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const { default: CoachRequestProfileSheet } = await import("./CoachRequestProfileSheet");
const { emptyCoachRequestProfileForm } = await import("../../utils/coachRequestProfile");

const initial = emptyCoachRequestProfileForm();

afterEach(() => {
  cleanup();
});

describe("CoachRequestProfileSheet", () => {
  it("announces field errors before sending", async () => {
    const onSubmit = vi.fn();
    render(
      <CoachRequestProfileSheet
        open
        onClose={vi.fn()}
        coachName="Ana"
        initial={{ ...initial, trainingProfile: { ...initial.trainingProfile, heightCm: 100, sessionDurationMin: 10 } }}
        submitting={false}
        onSubmit={onSubmit}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));

    const alerts = screen.getAllByRole("alert").map((a) => a.textContent);
    expect(alerts).toContain("Indica al menos un objetivo para tu coach");
    expect(alerts).toContain("La altura debe estar entre 120 y 230 cm");
    expect(alerts).toContain("Selecciona una duración válida");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("cannot be closed while the request is being sent", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <CoachRequestProfileSheet open onClose={onClose} initial={initial} submitting onSubmit={vi.fn()} />
    );
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(onClose).not.toHaveBeenCalled();

    rerender(
      <CoachRequestProfileSheet open onClose={onClose} initial={initial} submitting={false} onSubmit={vi.fn()} />
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
