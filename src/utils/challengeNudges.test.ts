import { describe, expect, it } from "vitest";
import type { ProgressData } from "../models/Progress";
import type { Challenge } from "./challenge";
import { CHALLENGE_NUDGE_IDS, planChallengeNudges } from "./challengeNudges";

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h, 0, 0);
const challenge = (start: Date): Challenge => ({ startedAt: start.toISOString(), days: 30, goal: 12 });
let seq = 0;
const done = (date: Date, completed = true) =>
  ({
    _id: `p${++seq}`,
    routineId: "r1",
    dayId: "d1",
    exerciseId: `e${seq}`,
    date: date.toISOString(),
    completed,
  }) as ProgressData;
const ALL = [CHALLENGE_NUDGE_IDS.pace, CHALLENGE_NUDGE_IDS.lastDays];
const START = at(2027, 1, 1, 9);

const plan = (overrides: Partial<Parameters<typeof planChallengeNudges>[0]> = {}) =>
  planChallengeNudges({ now: at(2027, 1, 1, 12), challenge: challenge(START), progress: [], ...overrides });

describe("planChallengeNudges", () => {
  it("sin reto cancela todos los avisos del reto", () => {
    expect(plan({ challenge: null })).toEqual({ schedule: [], cancel: ALL });
  });

  it("recién apuntado y sin entrenar: aviso a los 2 días para el primer entreno, a las 18:00", () => {
    const { schedule } = plan();
    const pace = schedule.find((n) => n.id === CHALLENGE_NUDGE_IDS.pace);
    expect(pace?.at).toEqual(at(2027, 1, 3, 18));
    expect(pace?.body).toBe("Tu reto de 30 días te espera: el primer entreno es el que más cuenta. ¿Hoy?");
  });

  it("2 días después del último entreno dice cuántos lleva y cuántos días quedan, a la hora de sus recordatorios", () => {
    const progress = [
      done(at(2027, 1, 2)),
      done(at(2027, 1, 4)),
      done(at(2027, 1, 6, 20)),
      done(at(2027, 1, 7), false),
    ];

    const { schedule } = plan({ now: at(2027, 1, 7, 9), progress, time: { hour: 7, minute: 30 } });

    const pace = schedule.find((n) => n.id === CHALLENGE_NUDGE_IDS.pace);
    expect(pace?.at).toEqual(new Date(2027, 0, 8, 7, 30));
    // El 8 de enero es el día 8: quedan 23 días contando ese.
    expect(pace?.body).toBe("Llevas 3 de 12 en tu reto y quedan 23 días: hoy toca entrenar.");
  });

  it("cerca de la meta lo dice", () => {
    const progress = Array.from({ length: 10 }, (_, i) => done(at(2027, 1, 1 + i * 2)));

    const pace = plan({ now: at(2027, 1, 20), progress }).schedule.find((n) => n.id === CHALLENGE_NUDGE_IDS.pace);

    expect(pace?.at).toEqual(at(2027, 1, 21, 18));
    expect(pace?.body).toBe("¡Te faltan 2 para completar tu reto de 30 días! Quedan 10 días.");
  });

  it("3 días antes del final avisa si aún llega, y no repite el mismo día", () => {
    const progress = Array.from({ length: 9 }, (_, i) => done(at(2027, 1, 2 + i * 2)));
    // Último entreno el 18: el aviso de ritmo cae el 20; el de los últimos días, el 27 (día 27, quedan 4).
    const { schedule } = plan({ now: at(2027, 1, 19), progress });

    expect(schedule.map((n) => [n.id, n.at])).toEqual([
      [CHALLENGE_NUDGE_IDS.pace, at(2027, 1, 20, 18)],
      [CHALLENGE_NUDGE_IDS.lastDays, at(2027, 1, 27, 18)],
    ]);
    expect(schedule[1].body).toBe("Quedan 4 días de tu reto y te faltan 3: ¡todavía llegas!");
  });

  it("no avisa si la meta ya no es alcanzable en esa fecha", () => {
    // Un solo entreno y ya es el día 20: el 22 quedarían 9 días y faltarían 11.
    const result = plan({ now: at(2027, 1, 20), progress: [done(at(2027, 1, 20, 8))] });
    expect(result.schedule).toEqual([]);
    expect(result.cancel).toEqual(ALL);
  });

  it("completado o terminado: cancela", () => {
    const twelve = Array.from({ length: 12 }, (_, i) => done(at(2027, 1, 1 + i)));
    expect(plan({ now: at(2027, 1, 13), progress: twelve }).schedule).toEqual([]);
    expect(plan({ now: at(2027, 2, 5) }).cancel).toEqual(ALL);
  });

  it("no programa avisos ya pasados", () => {
    // Apuntado el 1 sin entrenar; ya es el 4: el aviso del 3 pasó (sale una vez por pausa).
    const { schedule } = plan({ now: at(2027, 1, 4) });
    expect(schedule.find((n) => n.id === CHALLENGE_NUDGE_IDS.pace)).toBeUndefined();
  });

  it("como mucho un aviso al día: salta los días que ya tienen otro aviso de la app", () => {
    const busyDays = [at(2027, 1, 3, 18)];
    const { schedule, cancel } = plan({ busyDays });
    expect(schedule.find((n) => n.id === CHALLENGE_NUDGE_IDS.pace)).toBeUndefined();
    expect(cancel).toContain(CHALLENGE_NUDGE_IDS.pace);
  });
});
