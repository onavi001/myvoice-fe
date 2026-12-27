import { beforeEach, describe, expect, it } from "vitest";
import type { RoutineData } from "../models/Routine";
import {
  applyQueuedExerciseChanges,
  dropQueuedExerciseFields,
  enqueueExerciseUpdate,
  dropQueuedCompletion,
  enqueueCompletion,
  enqueueProgress,
  isOfflineId,
  pendingProgressEntries,
  readQueue,
  removeQueuedProgress,
  updateQueuedProgress,
} from "./offlineQueue";
import { clearAccountLocalData } from "./accountStorage";

const entry = {
  routineId: "r1",
  routineName: "Rutina",
  dayId: "d1",
  dayName: "Día 1",
  exerciseId: "e1",
  exerciseName: "Sentadilla",
  sets: 3,
  reps: 10,
  repsUnit: "count" as const,
  weightUnit: "kg" as const,
  weight: 20,
  notes: "",
  date: "2026-12-27T10:00:00.000Z",
  completed: true,
};

describe("offlineQueue", () => {
  beforeEach(() => localStorage.clear());

  it("guarda la última marca de cada ejercicio, en orden", () => {
    enqueueCompletion({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true });
    enqueueCompletion({ routineId: "r1", dayId: "d1", exerciseId: "e2", completed: true });
    enqueueCompletion({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: false });
    const queue = readQueue();
    expect(queue.map((op) => op.kind === "completion" && [op.exerciseId, op.completed])).toEqual([
      ["e2", true],
      ["e1", false],
    ]);
    dropQueuedCompletion("e2");
    expect(readQueue()).toHaveLength(1);
  });

  it("las entradas de progreso pendientes llevan un id local y se pueden editar o quitar", () => {
    const local = enqueueProgress(entry);
    expect(isOfflineId(local._id)).toBe(true);
    expect(pendingProgressEntries()).toEqual([local]);

    updateQueuedProgress(local._id, { weight: 25 });
    expect(pendingProgressEntries()[0].weight).toBe(25);

    removeQueuedProgress(local._id);
    expect(readQueue()).toEqual([]);
  });

  it("aplica las marcas pendientes a las rutinas que llegan del servidor", () => {
    enqueueCompletion({ routineId: "r1", dayId: "d1", exerciseId: "e1", completed: true });
    const routines = [
      {
        _id: "r1",
        days: [
          {
            _id: "d1",
            exercises: [
              { _id: "e1", completed: false },
              { _id: "e2", completed: false },
            ],
          },
        ],
      },
    ] as unknown as RoutineData[];
    enqueueExerciseUpdate({ routineId: "r1", dayId: "d1", exerciseId: "e2", data: { weight: 30 } });
    const result = applyQueuedExerciseChanges(routines);
    expect(result[0].days[0].exercises.map((e) => e.completed)).toEqual([true, false]);
    expect(result[0].days[0].exercises[1]).toMatchObject({ weight: 30 });
    expect(routines[0].days[0].exercises[0].completed).toBe(false);
  });

  it("junta los cambios pendientes de un mismo ejercicio y quita los que ya se guardaron con red", () => {
    enqueueExerciseUpdate({ routineId: "r1", dayId: "d1", exerciseId: "e1", data: { weight: 20, reps: 8 } });
    enqueueCompletion({ routineId: "r1", dayId: "d1", exerciseId: "e2", completed: true });
    enqueueExerciseUpdate({ routineId: "r1", dayId: "d1", exerciseId: "e1", data: { weight: 22.5 } });
    const queue = readQueue();
    expect(queue).toHaveLength(2);
    expect(queue[1]).toMatchObject({ kind: "exercise", exerciseId: "e1", data: { weight: 22.5, reps: 8 } });

    dropQueuedExerciseFields("e1", ["weight"]);
    expect(readQueue()[1]).toMatchObject({ data: { reps: 8 } });
    dropQueuedExerciseFields("e1", ["reps"]);
    expect(readQueue()).toHaveLength(1);
  });

  it("se borra al cerrar sesión, como el resto de datos de la cuenta", () => {
    enqueueProgress(entry);
    clearAccountLocalData();
    expect(readQueue()).toEqual([]);
  });

  it("ignora una cola ilegible", () => {
    localStorage.setItem("mv_offline_queue", "{roto");
    expect(readQueue()).toEqual([]);
  });
});
