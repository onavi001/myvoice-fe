import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createEmptyDay, createEmptyExercise, type DayFormData } from "../utils/routineFormData";
import { useRoutineDaysEditor } from "./useRoutineDaysEditor";
import { ROUTINE_LIMITS } from "../utils/textLimits";

const initialDays = (): DayFormData[] => [{ ...createEmptyDay(1), _id: "d1", isOpen: false }];

describe("useRoutineDaysEditor", () => {
  it("no pasa de 60 días ni de 50 ejercicios por día (lo que acepta el servidor)", () => {
    const days = Array.from({ length: 59 }, (_, i) => ({ ...createEmptyDay(i + 1), _id: `d${i}` }));
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: days }));

    act(() => result.current.handleAddDay());
    act(() => result.current.handleAddDay());
    expect(result.current.days).toHaveLength(ROUTINE_LIMITS.days);

    for (let i = 0; i < 51; i += 1) act(() => result.current.handleAddExercise(0));
    expect(result.current.days[0].exercises).toHaveLength(ROUTINE_LIMITS.exercisesPerDay);
  });

  it("no muta el estado anterior al editar", () => {
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: initialDays() }));
    const before = result.current.days;
    const beforeDay = before[0];

    act(() => result.current.handleAddExercise(0));
    act(() => result.current.handleDayChange(0, "musclesWorked", "pecho, espalda"));

    expect(beforeDay.exercises).toHaveLength(0);
    expect(beforeDay.musclesWorked).toEqual([]);
    expect(result.current.days[0].exercises).toHaveLength(1);
    expect(result.current.days[0].musclesWorked).toEqual(["pecho", "espalda"]);
    expect(result.current.days[0]).not.toBe(beforeDay);
  });

  it("edita ejercicios y parsea listas", () => {
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: initialDays() }));
    act(() => result.current.handleAddExercise(0));
    const id = result.current.days[0].exercises[0]._id;

    act(() => result.current.handleExerciseChange(0, id, "name", "Remo"));
    act(() => result.current.handleExerciseChange(0, id, "tips", "espalda recta, sin tirones"));
    act(() => result.current.handleExerciseChange(0, id, "sets", 4));

    expect(result.current.days[0].exercises[0]).toMatchObject({
      name: "Remo",
      tips: ["espalda recta", "sin tirones"],
      sets: 4,
    });

    act(() => result.current.handleDeleteExercise(0, id));
    expect(result.current.days[0].exercises).toHaveLength(0);
  });

  it("mueve un ejercicio arriba o abajo dentro de su grupo, sin saltar a un circuito", () => {
    const exercise = (id: string, circuitId?: string) => ({ ...createEmptyExercise(), _id: id, name: id, circuitId });
    const days: DayFormData[] = [
      {
        ...createEmptyDay(1),
        _id: "d1",
        exercises: [exercise("a"), exercise("c1", "A"), exercise("b"), exercise("c2", "A"), exercise("c")],
      },
    ];
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: days }));
    const order = () => result.current.days[0].exercises.map((ex) => ex._id);

    act(() => result.current.handleMoveExercise(0, "a", 1));
    expect(order()).toEqual(["b", "c1", "a", "c2", "c"]);

    act(() => result.current.handleMoveExercise(0, "c2", -1));
    expect(order()).toEqual(["b", "c2", "a", "c1", "c"]);

    // En el borde de su grupo no hace nada.
    act(() => result.current.handleMoveExercise(0, "c", 1));
    act(() => result.current.handleMoveExercise(0, "b", -1));
    expect(order()).toEqual(["b", "c2", "a", "c1", "c"]);
    expect(days[0].exercises.map((ex) => ex._id)).toEqual(["a", "c1", "b", "c2", "c"]);
  });

  it("no reordena una rutina bloqueada", () => {
    const days: DayFormData[] = [
      {
        ...createEmptyDay(1),
        _id: "d1",
        exercises: [
          { ...createEmptyExercise(), _id: "a" },
          { ...createEmptyExercise(), _id: "b" },
        ],
      },
    ];
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: days, locked: true }));
    act(() => result.current.handleMoveExercise(0, "a", 1));
    expect(result.current.days[0].exercises.map((ex) => ex._id)).toEqual(["a", "b"]);
  });

  it("agrega y elimina días numerados", () => {
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: initialDays() }));
    act(() => result.current.handleAddDay());
    expect(result.current.days.map((d) => d.dayName)).toEqual(["Día 1", "Día 2"]);
    act(() => result.current.handleDeleteDay(0));
    expect(result.current.days.map((d) => d.dayName)).toEqual(["Día 2"]);
  });

  it("bloqueado (rutina de coach) ignora cambios pero permite abrir/cerrar", () => {
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: initialDays(), locked: true }));
    act(() => result.current.handleAddExercise(0));
    act(() => result.current.handleAddDay());
    act(() => result.current.handleDayChange(0, "dayName", "Otro"));
    act(() => result.current.handleDeleteDay(0));
    expect(result.current.days).toHaveLength(1);
    expect(result.current.days[0]).toMatchObject({ dayName: "Día 1", exercises: [] });

    act(() => result.current.toggleDay(0));
    expect(result.current.days[0].isOpen).toBe(true);
  });

  it("toggleAll abre y cierra todos los días y ejercicios", () => {
    const { result } = renderHook(() => useRoutineDaysEditor({ initialDays: initialDays() }));
    act(() => result.current.handleAddExercise(0));
    act(() => result.current.toggleAll());
    expect(result.current.allExpanded).toBe(true);
    expect(result.current.days[0].isOpen).toBe(true);
    act(() => result.current.toggleAll());
    expect(result.current.days[0].isOpen).toBe(false);
    expect(result.current.days[0].exercises[0].isOpen).toBe(false);
  });
});
