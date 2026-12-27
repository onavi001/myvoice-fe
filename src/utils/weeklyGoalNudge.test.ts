import { describe, expect, it } from "vitest";
import { planWeeklyGoalNudge, WEEKLY_GOAL_NUDGE_ID } from "./weeklyGoalNudge";

// Lunes 28 de diciembre de 2026, 10:00 (hora local).
const monday = new Date(2026, 11, 28, 10, 0);
const at = (day: number, hour = 18, minute = 0) => new Date(2026, 11, day, hour, minute);

describe("planWeeklyGoalNudge", () => {
  it("si falta 1, avisa el domingo a la hora de los recordatorios", () => {
    const plan = planWeeklyGoalNudge({ now: monday, done: 2, goal: 3 });
    expect(plan.schedule).toEqual([
      { id: WEEKLY_GOAL_NUDGE_ID, at: new Date(2027, 0, 3, 18, 0), body: expect.any(String) },
    ]);
    expect(plan.schedule[0].body).toContain("Te falta 1 entreno");
    expect(plan.cancel).toEqual([]);
  });

  it("si faltan 2, avisa el sábado: hoy y mañana", () => {
    const plan = planWeeklyGoalNudge({ now: monday, done: 1, goal: 3, time: { hour: 7, minute: 30 } });
    expect(plan.schedule[0].at).toEqual(new Date(2027, 0, 2, 7, 30));
    expect(plan.schedule[0].body).toContain("Te faltan 2 entrenos");
    expect(plan.schedule[0].body).toContain("hoy y mañana");
  });

  it("si falta 3 o más, avisa cuando quedan justo esos días", () => {
    const plan = planWeeklyGoalNudge({ now: monday, done: 0, goal: 4 });
    expect(plan.schedule[0].at).toEqual(at(31));
    expect(plan.schedule[0].body).toContain("4 entrenos");
  });

  it("no avisa si ya se cumplió, si no hay meta o si ya no se llega", () => {
    expect(planWeeklyGoalNudge({ now: monday, done: 3, goal: 3 }).schedule).toEqual([]);
    expect(planWeeklyGoalNudge({ now: monday, done: 0, goal: 0 }).schedule).toEqual([]);
    // Sábado por la noche y faltan 2: solo queda el domingo.
    const plan = planWeeklyGoalNudge({ now: new Date(2027, 0, 2, 20, 0), done: 1, goal: 3 });
    expect(plan).toEqual({ schedule: [], cancel: [WEEKLY_GOAL_NUDGE_ID] });
  });

  it("el mismo día del aviso, si ya pasó la hora, no lo programa", () => {
    expect(planWeeklyGoalNudge({ now: new Date(2027, 0, 3, 19, 0), done: 2, goal: 3 }).schedule).toEqual([]);
    expect(planWeeklyGoalNudge({ now: new Date(2027, 0, 3, 9, 0), done: 2, goal: 3 }).schedule).toHaveLength(1);
  });

  it("no sale un día que ya tiene otro aviso", () => {
    const plan = planWeeklyGoalNudge({ now: monday, done: 2, goal: 3, busyDays: [new Date(2027, 0, 3, 9, 0)] });
    expect(plan.schedule).toEqual([]);
  });

  it("la semana va de lunes a domingo aunque sea domingo", () => {
    // Domingo 3 de enero, 8:00: es el último día de la semana.
    const plan = planWeeklyGoalNudge({ now: new Date(2027, 0, 3, 8, 0), done: 0, goal: 1 });
    expect(plan.schedule[0].at).toEqual(new Date(2027, 0, 3, 18, 0));
  });
});
