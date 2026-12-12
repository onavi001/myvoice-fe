import { describe, expect, it } from "vitest";
import type { RoutineData } from "../models/Routine";
import { buildRoutinePdfBlob, buildRoutinePlainText } from "./routineExport";

type Exercise = RoutineData["days"][number]["exercises"][number];

const exercise = (overrides: Partial<Exercise>): Exercise => ({
  _id: "e",
  name: "Sentadilla",
  muscleGroup: ["Piernas"],
  sets: 4,
  reps: 8,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 60,
  rest: "90",
  tips: ["Espalda neutra"],
  completed: false,
  videos: [],
  ...overrides,
});

const routine: RoutineData = {
  _id: "r1",
  userId: "u1",
  name: "Fuerza Ñandú",
  days: [
    {
      _id: "d1",
      dayName: "Pierna",
      musclesWorked: ["Piernas", "Glúteos"],
      warmupOptions: ["Movilidad de cadera"],
      explanation: "Día pesado.",
      exercises: [
        exercise({}),
        exercise({
          name: "Plancha",
          sets: 1,
          reps: 75,
          repsUnit: "seconds",
          weight: 0,
          rest: "",
          tips: [],
          circuitId: "C1",
          notes: "Pasos: apoya antebrazos -> alinea cadera -> aguanta. Respira lento.",
        }),
      ],
    },
  ],
  createdAt: "",
  updatedAt: "",
};

describe("buildRoutinePlainText", () => {
  it("mantiene el formato de exportación", () => {
    const text = buildRoutinePlainText(routine);
    expect(text).toMatch(/^Generado: .+$/m);
    expect(text.replace(/^Generado: .+$/m, "Generado: <fecha>")).toMatchSnapshot();
  });
});

describe("buildRoutinePdfBlob", () => {
  it("genera un PDF con el nombre de la rutina y sus días", async () => {
    const blob = await buildRoutinePdfBlob(routine);
    const content = await blob.text();
    expect(blob.type).toBe("application/pdf");
    expect(content.startsWith("%PDF")).toBe(true);
    expect(content).toContain("Pierna");
    expect(content).toContain("Sentadilla");
  });
});
