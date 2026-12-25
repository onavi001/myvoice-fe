import { describe, expect, it } from "vitest";
import type { ProgressData } from "../models/Progress";
import { countPersonalRecords, detectPersonalRecord, exerciseSessions, suggestProgression } from "./exerciseHistory";

const NOW = new Date(2026, 11, 25, 18, 0, 0);
let nextId = 0;

function entry(daysAgo: number, values: Partial<ProgressData> = {}): ProgressData {
  const date = new Date(NOW);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(10, 0, 0, 0);
  nextId += 1;
  return {
    _id: `p${nextId}`,
    userId: "u1",
    routineId: "r1",
    routineName: "Rutina",
    dayId: "d1",
    dayName: "Día 1",
    exerciseId: "e1",
    exerciseName: "Press banca",
    sets: 4,
    reps: 10,
    repsUnit: "count",
    weightUnit: "kg",
    weight: 40,
    notes: "",
    date: date.toISOString(),
    completed: true,
    ...values,
  };
}

const exercise = (values: Record<string, unknown> = {}) => ({
  name: "Press banca",
  sets: 4,
  reps: 10,
  repsUnit: "count" as const,
  weight: 40,
  weightUnit: "kg" as const,
  completed: false,
  ...values,
});

describe("exerciseSessions", () => {
  it("matches the exercise by name across routines, ignoring accents and case, one session per day", () => {
    const progress = [
      entry(7, { exerciseName: "press banca", routineId: "old" }),
      entry(3, { exerciseName: "Press Banca", weight: 40 }),
      entry(3, { weight: 42.5 }),
      entry(2, { exerciseName: "Sentadilla" }),
    ];
    const sessions = exerciseSessions(progress, "Press bánca");
    expect(sessions.map((s) => s.weight)).toEqual([42.5, 40]);
  });
});

describe("suggestProgression", () => {
  it("has no suggestion without sets or reps", () => {
    expect(suggestProgression(exercise({ sets: 0 }), [], NOW)).toBeNull();
  });

  it("gives first-time guidance when there is no history", () => {
    const s = suggestProgression(exercise(), [], NOW);
    expect(s?.kind).toBe("first");
    expect(s?.target).toBeUndefined();
  });

  it("adds one rep over the last session", () => {
    const s = suggestProgression(exercise(), [entry(3, { reps: 10, weight: 40 })], NOW);
    expect(s?.kind).toBe("reps");
    expect(s?.last).toBe("La última vez (hace 3 días): 4×10 · 40 kg");
    expect(s?.target).toEqual({ sets: 4, reps: 11, weight: 40 });
    expect(s?.summary).toBe("Meta de hoy: 4×11 · 40 kg");
  });

  it("raises the weight and drops reps once the top of the range is reached", () => {
    const s = suggestProgression(exercise({ reps: 12 }), [entry(2, { reps: 12, weight: 40 })], NOW);
    expect(s?.kind).toBe("weight");
    expect(s?.target).toEqual({ sets: 4, reps: 8, weight: 42.5 });
    expect(s?.summary).toBe("Meta de hoy: 4×8 · 42,5 kg");
  });

  it("uses small jumps for light weights and pounds", () => {
    expect(suggestProgression(exercise(), [entry(1, { reps: 12, weight: 8 })], NOW)?.target?.weight).toBe(9);
    expect(
      suggestProgression(exercise({ weightUnit: "lb" }), [entry(1, { reps: 12, weight: 50, weightUnit: "lb" })], NOW)
        ?.target?.weight
    ).toBe(55);
  });

  it("notices three identical sessions and encourages moving up", () => {
    const progress = [entry(9), entry(5), entry(2)];
    const s = suggestProgression(exercise(), progress, NOW);
    expect(s?.kind).toBe("stall");
    expect(s?.reason).toContain("3 sesiones");
    expect(s?.target).toEqual({ sets: 4, reps: 11, weight: 40 });
  });

  it("suggests repeating the last session after a long break", () => {
    const s = suggestProgression(exercise(), [entry(30, { reps: 10, weight: 40 })], NOW);
    expect(s?.kind).toBe("resume");
    expect(s?.target).toEqual({ sets: 4, reps: 10, weight: 40 });
  });

  it("progresses bodyweight reps and then sets", () => {
    const bw = exercise({ weight: 0 });
    expect(suggestProgression(bw, [entry(2, { weight: 0, reps: 10 })], NOW)?.target).toEqual({
      sets: 4,
      reps: 11,
      weight: 0,
    });
    expect(suggestProgression(bw, [entry(2, { weight: 0, reps: 15, sets: 3 })], NOW)?.target).toEqual({
      sets: 4,
      reps: 15,
      weight: 0,
    });
  });

  it("progresses timed exercises by seconds", () => {
    const plank = exercise({ name: "Plancha", repsUnit: "seconds", weight: 0, reps: 30, sets: 3 });
    const s = suggestProgression(
      plank,
      [entry(2, { exerciseName: "Plancha", repsUnit: "seconds", weight: 0, reps: 30, sets: 3 })],
      NOW
    );
    expect(s?.target).toEqual({ sets: 3, reps: 35, weight: 0 });
    expect(s?.summary).toBe("Meta de hoy: 3×35 s");
  });

  it("ignores today's entries until the exercise is done, then plans the next session", () => {
    const progress = [entry(3, { reps: 10 }), entry(0, { reps: 11 })];
    expect(suggestProgression(exercise(), progress, NOW)?.target?.reps).toBe(11);

    const done = suggestProgression(exercise({ completed: true }), progress, NOW);
    expect(done?.last).toBe("Hoy: 4×11 · 40 kg");
    expect(done?.summary).toBe("Próxima vez: 4×12 · 40 kg");
  });
});

describe("detectPersonalRecord", () => {
  const candidate = (values: Partial<ProgressData>) => entry(0, values);

  it("is a weight record when beating the heaviest earlier weight", () => {
    const pr = detectPersonalRecord(
      [entry(5, { weight: 40 }), entry(2, { weight: 37.5 })],
      candidate({ weight: 42.5 })
    );
    expect(pr).toEqual({ kind: "weight", exerciseName: "Press banca", value: "42,5 kg × 10", previous: "40 kg" });
  });

  it("compares weights across units", () => {
    expect(detectPersonalRecord([entry(5, { weight: 100, weightUnit: "lb" })], candidate({ weight: 45 }))).toBeNull();
    expect(detectPersonalRecord([entry(5, { weight: 100, weightUnit: "lb" })], candidate({ weight: 46 }))?.kind).toBe(
      "weight"
    );
  });

  it("is a reps record with more reps at the best weight", () => {
    const pr = detectPersonalRecord([entry(5, { weight: 40, reps: 8 })], candidate({ weight: 40, reps: 9 }));
    expect(pr?.kind).toBe("reps");
    expect(pr?.value).toBe("40 kg × 9");
  });

  it("handles bodyweight reps and time", () => {
    expect(detectPersonalRecord([entry(5, { weight: 0, reps: 12 })], candidate({ weight: 0, reps: 13 }))?.kind).toBe(
      "reps"
    );
    expect(
      detectPersonalRecord(
        [entry(5, { repsUnit: "seconds", weight: 0, reps: 45 })],
        candidate({ repsUnit: "seconds", weight: 0, reps: 50 })
      )
    ).toMatchObject({ kind: "time", value: "50 s", previous: "45 s" });
  });

  it("is not a record the first time, when equal, or against entries from the same day", () => {
    expect(detectPersonalRecord([], candidate({ weight: 50 }))).toBeNull();
    expect(detectPersonalRecord([entry(4, { weight: 40 })], candidate({ weight: 40 }))).toBeNull();
    expect(detectPersonalRecord([entry(0, { weight: 30 })], candidate({ weight: 50 }))).toBeNull();
  });
});

describe("countPersonalRecords", () => {
  it("counts the days that beat an exercise's earlier best", () => {
    const progress = [
      entry(20, { weight: 40 }),
      entry(15, { weight: 42.5 }),
      entry(15, { weight: 42.5 }),
      entry(10, { weight: 42.5 }),
      entry(5, { weight: 42.5, reps: 11 }),
      entry(12, { exerciseName: "Plancha", repsUnit: "seconds", weight: 0, reps: 30 }),
      entry(4, { exerciseName: "Plancha", repsUnit: "seconds", weight: 0, reps: 40 }),
    ];
    expect(countPersonalRecords(progress)).toBe(3);
  });
});
