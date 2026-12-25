import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProgressionHint from "./ProgressionHint";
import PersonalRecordToast from "./PersonalRecordToast";
import type { ProgressionSuggestion } from "../../utils/exerciseHistory";

const suggestion: ProgressionSuggestion = {
  kind: "reps",
  summary: "Meta de hoy: 4×11 · 40 kg",
  last: "La última vez (hace 3 días): 4×10 · 40 kg",
  reason: "Suma 1 rep por serie; al llegar a 12, sube el peso.",
  target: { sets: 4, reps: 11, weight: 40 },
};
const current = { sets: 4, reps: 10, weight: 40 };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("ProgressionHint", () => {
  it("shows the last session, the goal and applies it", async () => {
    const onApply = vi.fn().mockResolvedValue(undefined);
    render(<ProgressionHint suggestion={suggestion} current={current} onApply={onApply} />);
    expect(screen.getByText("La última vez (hace 3 días): 4×10 · 40 kg")).toBeTruthy();
    expect(screen.getByText("Meta de hoy: 4×11 · 40 kg")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Usar esta meta" })));
    expect(onApply).toHaveBeenCalledWith({ sets: 4, reps: 11, weight: 40 });
  });

  it("hides the button when the goal is already set or the routine is not editable", () => {
    const { rerender } = render(
      <ProgressionHint suggestion={suggestion} current={{ sets: 4, reps: 11, weight: 40 }} onApply={vi.fn()} />
    );
    expect(screen.queryByRole("button", { name: "Usar esta meta" })).toBeNull();
    rerender(<ProgressionHint suggestion={suggestion} current={current} />);
    expect(screen.queryByRole("button", { name: "Usar esta meta" })).toBeNull();
  });

  it("shows the error when applying fails", async () => {
    const onApply = vi.fn().mockRejectedValue({ message: "Sin conexión" });
    render(<ProgressionHint suggestion={suggestion} current={current} onApply={onApply} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Usar esta meta" })));
    expect(screen.getByRole("alert").textContent).toBe("Sin conexión");
    expect((screen.getByRole("button", { name: "Usar esta meta" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("PersonalRecordToast", () => {
  it("announces the record and closes by itself", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(
      <PersonalRecordToast
        record={{ kind: "weight", exerciseName: "Press banca", value: "42,5 kg × 10", previous: "40 kg" }}
        onDismiss={onDismiss}
      />
    );
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("¡Nuevo récord de peso!");
    expect(status.textContent).toContain("42,5 kg × 10");
    expect(status.textContent).toContain("Antes: 40 kg");
    act(() => vi.advanceTimersByTime(6000));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
