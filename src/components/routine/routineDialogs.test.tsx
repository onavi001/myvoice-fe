import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const { default: GenerateExerciseModal } = await import("./GenerateExerciseModal");
const { default: RegenerateVideosConfirmModal } = await import("./RegenerateVideosConfirmModal");

const alternatives = [
  { name: "Prensa", sets: 3, reps: 12, muscleGroup: ["Cuádriceps"] },
  { name: "Zancadas", sets: 3, reps: 10, muscleGroup: ["Glúteos"] },
];

afterEach(() => {
  cleanup();
});

describe("GenerateExerciseModal", () => {
  it("does not show the last failure or expanded items when it opens again", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn().mockRejectedValue(new Error("No se pudo guardar"));
    const props = { onClose: vi.fn(), exercises: alternatives, onSelect };
    const { rerender } = render(<GenerateExerciseModal isOpen {...props} />);

    await user.click(screen.getByRole("button", { name: /Prensa - 3x12/ }));
    await user.click(screen.getByRole("button", { name: "Usar Prensa" }));
    expect((await screen.findByRole("alert")).textContent).toBe("No se pudo guardar");

    rerender(<GenerateExerciseModal isOpen={false} {...props} />);
    rerender(<GenerateExerciseModal isOpen {...props} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: /Prensa - 3x12/ }).getAttribute("aria-expanded")).toBe("false");
  });

  it("cannot be closed while an alternative is being applied", async () => {
    const user = userEvent.setup();
    let fail: (reason: Error) => void = () => {};
    const onSelect = vi.fn(() => new Promise<void>((_, reject) => (fail = reject)));
    const onClose = vi.fn();
    render(<GenerateExerciseModal isOpen onClose={onClose} exercises={alternatives} onSelect={onSelect} />);

    await user.click(screen.getByRole("button", { name: "Usar Prensa" }));
    fireEvent.keyDown(document, { key: "Escape" });
    await user.click(screen.getByRole("button", { name: "Cerrar modal" }));
    expect(onClose).not.toHaveBeenCalled();

    fail(new Error("Sin conexión"));
    expect((await screen.findByRole("alert")).textContent).toBe("Sin conexión");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("RegenerateVideosConfirmModal", () => {
  it("is a dialog named by its title", () => {
    render(<RegenerateVideosConfirmModal isOpen exerciseName="Sentadilla" onClose={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Buscar videos" })).toBeTruthy();
  });
});
