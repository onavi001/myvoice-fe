import { describe, expect, it } from "vitest";
import type { ProgressData } from "../models/Progress";
import { challengeMessage, challengeStatus, type Challenge } from "./challenge";

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h, 0, 0);
const challenge = (start: Date): Challenge => ({ startedAt: start.toISOString(), days: 30, goal: 12 });

let seq = 0;
const done = (date: Date, completed = true, routineId = "r1") =>
  ({
    _id: `p${++seq}`,
    routineId,
    dayId: "d1",
    exerciseId: `e${seq}`,
    date: date.toISOString(),
    completed,
  }) as ProgressData;

describe("challengeStatus", () => {
  it("el día en que te apuntas es el día 1, con 30 casillas desde esa fecha", () => {
    const status = challengeStatus(challenge(at(2027, 1, 1, 9)), [], at(2027, 1, 1, 20));

    expect(status).toMatchObject({ dayNumber: 1, trainedCount: 0, completed: false, ended: false, reachable: true });
    expect(status.calendar).toHaveLength(30);
    expect(status.calendar[0]).toMatchObject({ dayNumber: 1, today: true, future: false, trained: false });
    expect(status.calendar[29]).toMatchObject({ dayNumber: 30, future: true });
  });

  it("cuenta días distintos con algún ejercicio hecho, de cualquier rutina, solo dentro de los 30 días", () => {
    const progress = [
      done(at(2026, 12, 31)), // antes de apuntarse
      done(at(2027, 1, 1, 7)), // el mismo día, antes de apuntarse: cuenta
      done(at(2027, 1, 1, 20)),
      done(at(2027, 1, 3), true, "otra"),
      done(at(2027, 1, 4), false), // desmarcado
      done(at(2027, 1, 30)),
      done(at(2027, 1, 31)), // día 31: fuera
    ];

    const status = challengeStatus(challenge(at(2027, 1, 1, 9)), progress, at(2027, 2, 5));

    expect(status.trainedCount).toBe(3);
    expect(status.calendar.filter((d) => d.trained).map((d) => d.dayNumber)).toEqual([1, 3, 30]);
    expect(status).toMatchObject({ ended: true, completed: false, dayNumber: 36 });
  });

  it("completa al llegar a 12 días, aunque aún queden días", () => {
    const progress = Array.from({ length: 12 }, (_, i) => done(at(2027, 1, 1 + i * 2)));

    const status = challengeStatus(challenge(at(2027, 1, 1)), progress, at(2027, 1, 24));

    expect(status).toMatchObject({ trainedCount: 12, completed: true, ended: false });
  });

  it("dice si la meta ya no es alcanzable con los días que quedan", () => {
    const progress = [done(at(2027, 1, 2))];

    // Día 21: quedan 10 días (con hoy) y faltan 11.
    expect(challengeStatus(challenge(at(2027, 1, 1)), progress, at(2027, 1, 21)).reachable).toBe(false);
    // Día 20: quedan 11 y faltan 11.
    expect(challengeStatus(challenge(at(2027, 1, 1)), progress, at(2027, 1, 20)).reachable).toBe(true);
  });

  it("hoy ya entrenado no cuenta como día por delante", () => {
    const progress = [done(at(2027, 1, 20))];

    // Día 20 entrenado: quedan 10 días por delante y faltan 11.
    const status = challengeStatus(challenge(at(2027, 1, 1)), progress, at(2027, 1, 20, 22));
    expect(status).toMatchObject({ trainedToday: true, reachable: false });
  });
});

describe("challengeMessage", () => {
  const status = (count: number, nowDay: number, start = at(2027, 1, 1)) =>
    challengeStatus(
      challenge(start),
      Array.from({ length: count }, (_, i) => done(at(2027, 1, 1 + i))),
      at(2027, 1, nowDay)
    );

  it("anima según cuánto llevas", () => {
    expect(challengeMessage(status(0, 1))).toBe("Tu primer entreno del reto puede ser hoy.");
    expect(challengeMessage(status(2, 3))).toBe("Vas 2 de 12. Unas 3 veces por semana y llegas.");
    expect(challengeMessage(status(6, 7))).toBe("¡Ya pasaste la mitad! Vas 6 de 12.");
    expect(challengeMessage(status(10, 11))).toBe("¡Solo te faltan 2!");
    expect(challengeMessage(status(12, 13))).toBe("¡Reto completado! Entrenaste 12 días en 30: eso ya es un hábito.");
  });

  it("cuando ya no llega o terminó sin completar, lo dice con cariño", () => {
    expect(challengeMessage(status(1, 25))).toBe(
      "Esta vez no llegas a 12, pero cada entreno suma. Sigue o empieza de nuevo cuando quieras."
    );
    expect(challengeMessage(status(5, 31))).toBe("Tu reto terminó con 5 de 12 días. Cada uno contó: ¿vamos por otro?");
  });
});
