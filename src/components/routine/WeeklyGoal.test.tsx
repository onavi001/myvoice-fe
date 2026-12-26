// Meta de la semana: en vez de una racha diaria que se rompe, cuántos entrenos van de los de tu plan.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { weeklyGoalCopy } from "../../utils/weeklyGoal";
import WeeklyGoal from "./WeeklyGoal";

afterEach(cleanup);

describe("weeklyGoalCopy", () => {
  it("sin entrenos dice que cualquier día cuenta", () => {
    expect(weeklyGoalCopy(0, 3)).toEqual({
      title: "Meta de la semana: 0 de 3 entrenos",
      detail: "Cualquier día de la semana cuenta.",
      met: false,
    });
  });

  it("a medias dice cuánto falta sin culpa", () => {
    expect(weeklyGoalCopy(2, 3)).toEqual({
      title: "Meta de la semana: 2 de 3 entrenos",
      detail: "Te falta 1. Si un día no puedes, no pasa nada: la semana sigue.",
      met: false,
    });
    expect(weeklyGoalCopy(1, 4).detail).toMatch(/^Te faltan 3\./);
  });

  it("cumplida, lo celebra y lo de más es extra", () => {
    expect(weeklyGoalCopy(3, 3)).toEqual({
      title: "¡Meta de la semana cumplida! 3 de 3",
      detail: "Lo que entrenes de más esta semana es extra.",
      met: true,
    });
    expect(weeklyGoalCopy(4, 3).title).toBe("¡Meta de la semana cumplida! 3 de 3");
  });

  it("un entreno a la semana se dice en singular", () => {
    expect(weeklyGoalCopy(0, 1).title).toBe("Meta de la semana: 0 de 1 entreno");
  });
});

describe("WeeklyGoal", () => {
  it("muestra la meta, un punto por entreno y las semanas seguidas", () => {
    const { container } = render(<WeeklyGoal done={2} goal={3} weekStreak={4} />);
    expect(screen.getByText("Meta de la semana: 2 de 3 entrenos")).toBeTruthy();
    expect(screen.getByText("4 semanas seguidas")).toBeTruthy();
    const dots = container.querySelectorAll("[data-goal-dot]");
    expect(dots).toHaveLength(3);
    expect(container.querySelectorAll('[data-goal-dot="done"]')).toHaveLength(2);
  });

  it("sin semanas seguidas no las menciona", () => {
    render(<WeeklyGoal done={0} goal={3} weekStreak={0} />);
    expect(screen.queryByText(/semanas? seguidas?/)).toBeNull();
  });
});
