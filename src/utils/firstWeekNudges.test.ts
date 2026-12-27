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

  it("al entrenar cancela los avisos de empezar y programa volver a los 3 y a los 7 días", () => {
    const plan = planFirstWeekNudges({
      now: at(2, 20),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(2, 19)],
      firstDay,
      nextDay: { dayName: "Cuerpo completo B", exerciseCount: 5 },
    });
    expect(plan.cancel).toEqual(expect.arrayContaining([NUDGE_IDS.tomorrow, NUDGE_IDS.dayThree]));
    expect(plan.schedule.map((n) => [n.id, n.at])).toEqual([
      [NUDGE_IDS.streak, at(5, 18)],
      [NUDGE_IDS.comeback, at(9, 18)],
    ]);
    expect(plan.schedule[0].body).toBe(
      "Tu Cuerpo completo B te espera: 5 ejercicios. Unos minutos hoy y sigues avanzando."
    );
    expect(plan.schedule[1].body).toBe(
      "Retomar también cuenta. Hoy basta con medio entreno de Cuerpo completo B: lo importante es volver."
    );
  });

  it("sin día siguiente usa un texto general", () => {
    const plan = planFirstWeekNudges({
      now: at(2, 20),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(2, 19)],
      firstDay,
    });
    expect(plan.schedule[0].body).toMatch(/3 días sin entrenar/);
    expect(plan.schedule[1].body).toBe("Retomar también cuenta. Hoy basta con medio entreno: lo importante es volver.");
  });

  it("los avisos se mueven con el último entreno", () => {
    const plan = planFirstWeekNudges({
      now: at(6),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(2, 19), at(5, 8)],
      firstDay,
    });
    expect(plan.schedule.map((n) => [n.id, n.at])).toEqual([
      [NUDGE_IDS.streak, at(8, 18)],
      [NUDGE_IDS.comeback, at(12, 18)],
    ]);
  });

  it("después de las dos primeras semanas también avisa si deja de entrenar", () => {
    const plan = planFirstWeekNudges({
      now: at(20),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(19, 19)],
      firstDay,
    });
    expect(plan.schedule.map((n) => n.id)).toEqual([NUDGE_IDS.streak, NUDGE_IDS.comeback]);
    expect(plan.cancel).toEqual(expect.arrayContaining([NUDGE_IDS.tomorrow, NUDGE_IDS.dayThree]));
  });

  it("una sola vez por pausa: a los 5 días queda solo el de 7, y pasada la semana no insiste", () => {
    const five = planFirstWeekNudges({ now: at(15), accountCreatedAt: at(1, 9), workoutDates: [at(10, 19)], firstDay });
    expect(five.schedule.map((n) => n.id)).toEqual([NUDGE_IDS.comeback]);
    expect(five.cancel).toContain(NUDGE_IDS.streak);

    const month = planFirstWeekNudges({
      now: at(30),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(10, 19)],
      firstDay,
    });
    expect(month.schedule).toEqual([]);
    expect(month.cancel).toEqual(expect.arrayContaining([NUDGE_IDS.streak, NUDGE_IDS.comeback]));
  });

  it("usa la hora del recordatorio que eligió la persona", () => {
    const plan = planFirstWeekNudges({
      now: at(2, 20),
      accountCreatedAt: at(1, 9),
      workoutDates: [at(2, 19)],
      firstDay,
      time: { hour: 7, minute: 30 },
    });
    expect(plan.schedule.map((n) => n.at)).toEqual([new Date(2027, 0, 5, 7, 30), new Date(2027, 0, 9, 7, 30)]);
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
