// "Hoy te toca": compacto, para que los ejercicios se vean sin bajar.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

vi.mock("../mascot/HappyCoach", () => ({ default: () => null }));
const { default: TodayWorkoutBanner } = await import("./TodayWorkoutBanner");

const exercise = (id: string, completed = false) => ({ _id: id, name: id, sets: 3, reps: 10, completed });

const routine = (firstDone = false) =>
  ({
    _id: "r1",
    name: "Fuerza",
    days: [
      { _id: "d1", dayName: "Día 1", exercises: [exercise("a", firstDone), exercise("b", firstDone)] },
      { _id: "d2", dayName: "Día 2", exercises: [exercise("c"), exercise("d"), exercise("e")] },
    ],
  }) as unknown as RoutineData;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 28, 10)); // lunes: ningún día se llama así, toca el siguiente del plan
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TodayWorkoutBanner", () => {
  it("dice el día y cuántos ejercicios, con un solo botón para empezar", async () => {
    const onSelect = vi.fn();
    const onStart = vi.fn();
    render(
      <TodayWorkoutBanner
        routine={routine()}
        selectedDayId="d1"
        onSelectSuggestedDay={onSelect}
        onStartWorkout={onStart}
      />
    );
    const banner = screen.getByRole("region", { name: "Entreno de hoy" });
    expect(banner.textContent).toContain("Hoy te toca");
    expect(banner.textContent).toContain("Día 1");
    expect(banner.textContent).toContain("2 ejercicios");
    expect(banner.textContent).not.toMatch(/racha/i);
    // Ya está viendo ese día: no hace falta "Ir a".
    expect(screen.queryByRole("button", { name: /^Ver Día/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Empezar entrenamiento" }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ _id: "d1" }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("si está viendo otro día, ofrece ir al que toca", async () => {
    const onSelect = vi.fn();
    render(
      <TodayWorkoutBanner
        routine={routine()}
        selectedDayId="d2"
        onSelectSuggestedDay={onSelect}
        onStartWorkout={vi.fn()}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Ver Día 1" }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ _id: "d1" }));
  });

  it("con el día ya hecho propone el siguiente", () => {
    render(
      <TodayWorkoutBanner
        routine={routine(true)}
        selectedDayId="d1"
        onSelectSuggestedDay={vi.fn()}
        onStartWorkout={vi.fn()}
      />
    );
    const banner = screen.getByRole("region", { name: "Entreno de hoy" });
    expect(banner.textContent).toContain("Día 2");
    expect(banner.textContent).toContain("3 ejercicios");
  });
});
