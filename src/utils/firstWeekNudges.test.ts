import { describe, expect, it } from "vitest";
import { NUDGE_IDS, planFirstWeekNudges } from "./firstWeekNudges";

// Fechas en hora local del teléfono, como las programa la app.
const at = (day: number, hour = 10) => new Date(2027, 0, day, hour, 0, 0, 0);
const firstDay = { dayName: "Día 1", exerciseCount: 4 };

describe("avisos de la primera semana", () => {
  it("sin rutina no programa nada ni cancela el aviso de «Hoy no»", () => {
    const plan = planFirstWeekNudges({ now: at(1), accountCreatedAt: at(1, 9), workoutDates: [], firstDay: null });
    expect(plan.schedule).toEqual([]);
    expect(plan.cancel).not.toContain(NUDGE_IDS.tomorrow);
  });

  it("con rutina y sin entrenar: al día siguiente y al tercer día a las 18:00", () => {
    const plan = planFirstWeekNudges({ now: at(1), accountCreatedAt: at(1, 9), workoutDates: [], firstDay });
    expect(plan.schedule.map((n) => [n.id, n.at])).toEqual([
      [NUDGE_IDS.tomorrow, at(2, 18)],
      [NUDGE_IDS.dayThree, at(4, 18)],
    ]);
    expect(plan.schedule[0].body).toMatch(/Día 1/);
    expect(plan.schedule[1].body).toMatch(/4 ejercicios/);
  });

  it("no programa avisos que ya pasaron y no repite el de mañana cada vez que se abre la app", () => {
    const plan = planFirstWeekNudges({ now: at(3), accountCreatedAt: at(1, 9), workoutDates: [], firstDay });
    expect(plan.schedule.map((n) => [n.id, n.at])).toEqual([[NUDGE_IDS.dayThree, at(4, 18)]]);
    // El de mañana ya pasó: no se cancela por si quedó uno de «Hoy no» programado.
    expect(plan.cancel).not.toContain(NUDGE_IDS.tomorrow);
  });

  it("al entrenar cancela los avisos de empezar y programa el de racha 3 días después", () => {
    const plan = planFirstWeekNudges({
      now: at(2, 20),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(2, 19)],
      firstDay,
    });
    expect(plan.cancel).toEqual(expect.arrayContaining([NUDGE_IDS.tomorrow, NUDGE_IDS.dayThree]));
    expect(plan.schedule.map((n) => [n.id, n.at])).toEqual([[NUDGE_IDS.streak, at(5, 18)]]);
    expect(plan.schedule[0].body).toMatch(/3 días/);
  });

  it("el aviso de racha se mueve con el último entreno", () => {
    const plan = planFirstWeekNudges({
      now: at(6),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(2, 19), at(5, 8)],
      firstDay,
    });
    expect(plan.schedule.map((n) => [n.id, n.at])).toEqual([[NUDGE_IDS.streak, at(8, 18)]]);
  });

  it("pasadas las dos primeras semanas no programa nada y cancela los suyos", () => {
    const plan = planFirstWeekNudges({
      now: at(14),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(13, 19)],
      firstDay,
    });
    expect(plan.schedule).toEqual([]);
    expect(plan.cancel).toEqual(expect.arrayContaining([NUDGE_IDS.dayThree, NUDGE_IDS.streak]));
  });

  it("una cuenta antigua sin entrenos no recibe avisos de primera semana", () => {
    const plan = planFirstWeekNudges({ now: at(20), accountCreatedAt: at(1, 9), workoutDates: [], firstDay });
    expect(plan.schedule).toEqual([]);
  });

  it("sin fecha de alta válida no hace nada", () => {
    const plan = planFirstWeekNudges({
      now: at(1),
      accountCreatedAt: new Date("no es fecha"),
      workoutDates: [],
      firstDay,
    });
    expect(plan.schedule).toEqual([]);
  });
});
