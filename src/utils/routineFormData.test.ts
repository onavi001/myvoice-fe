import { describe, expect, it } from "vitest";
import {
  circuitIdsOf,
  createEmptyDay,
  createEmptyExercise,
  saveErrorMessage,
  groupExercisesByCircuit,
  toRoutineApiDays,
  validateRoutineForm,
  type DayFormData,
} from "./routineFormData";

const exercise = (overrides: Partial<ReturnType<typeof createEmptyExercise>> = {}) => ({
  ...createEmptyExercise(),
  name: "Press banca",
  ...overrides,
});

describe("validateRoutineForm", () => {
  it("devuelve null si todo es válido", () => {
    const day = { ...createEmptyDay(1), exercises: [exercise()] };
    expect(validateRoutineForm("Fuerza", [day])).toBeNull();
  });

  it("exige nombre de rutina, de día y de cada ejercicio", () => {
    const days: DayFormData[] = [
      { ...createEmptyDay(1), dayName: "" },
      { ...createEmptyDay(2), exercises: [exercise({ name: "" })] },
    ];
    expect(validateRoutineForm("", days)).toEqual({
      routineName: "El nombre de la rutina es obligatorio",
      days: ["El nombre del Día 1 es obligatorio", "Todos los ejercicios del Día 2 deben tener un nombre"],
    });
  });
});

describe("toRoutineApiDays", () => {
  it("quita IDs temporales y el estado de UI, conserva IDs reales y normaliza listas", () => {
    const days: DayFormData[] = [
      {
        ...createEmptyDay(1),
        musclesWorked: [" pecho ", ""],
        exercises: [exercise({ tips: [" codos ", ""] }), exercise({ _id: "507f1f77bcf86cd799439011" })],
      },
    ];
    const [apiDay] = toRoutineApiDays(days);
    expect(apiDay).not.toHaveProperty("_id");
    expect(apiDay).not.toHaveProperty("isOpen");
    expect(apiDay.musclesWorked).toEqual(["pecho"]);
    expect(apiDay.exercises[0]).not.toHaveProperty("_id");
    expect(apiDay.exercises[0]).not.toHaveProperty("isOpen");
    expect(apiDay.exercises[0].tips).toEqual(["codos"]);
    expect(apiDay.exercises[1]._id).toBe("507f1f77bcf86cd799439011");
  });
});

describe("circuitos", () => {
  const exercises = [
    exercise({ _id: "a", circuitId: "A" }),
    exercise({ _id: "b" }),
    exercise({ _id: "c", circuitId: "A" }),
    exercise({ _id: "d", circuitId: "B" }),
  ];

  it("agrupa ejercicios por circuito y deja aparte los individuales", () => {
    const { circuits, standalone } = groupExercisesByCircuit(exercises);
    expect(Object.keys(circuits)).toEqual(["A", "B"]);
    expect(circuits.A.map((e) => e._id)).toEqual(["a", "c"]);
    expect(standalone.map((e) => e._id)).toEqual(["b"]);
  });

  it("lista los circuitos de un día sin repetir", () => {
    expect(circuitIdsOf({ ...createEmptyDay(1), exercises })).toEqual(["A", "B"]);
    expect(circuitIdsOf(undefined)).toEqual([]);
  });
});

describe("saveErrorMessage", () => {
  it("adds the server's reason when there is one", () => {
    expect(saveErrorMessage("No se pudo crear la rutina", { message: "Nombre repetido" })).toBe(
      "No se pudo crear la rutina: Nombre repetido"
    );
  });

  it("asks to try again when there is no reason", () => {
    expect(saveErrorMessage("No se pudo crear la rutina", { message: "  " })).toBe(
      "No se pudo crear la rutina. Inténtalo de nuevo."
    );
    expect(saveErrorMessage("No se pudo crear la rutina", null)).toBe(
      "No se pudo crear la rutina. Inténtalo de nuevo."
    );
  });
});
