import { describe, expect, it } from "vitest";
import type { RoutineData } from "../models/Routine";
import reducer, {
  clearCoachRoutineMarkers,
  createDay,
  createExercise,
  createRoutine,
  deleteDay,
  deleteExercise,
  deleteRoutine,
  fetchRoutineById,
  fetchRoutines,
  generateRoutine,
  resetDayProgress,
  resetRoutineProgress,
  selectRoutine,
  setExerciseVideos,
  updateDay,
  updateExercise,
  updateExerciseCompleted,
  updateRoutine,
} from "./routineSlice";
import { markAssignmentSeen } from "./coachSlice";

type Exercise = RoutineData["days"][number]["exercises"][number];

const exercise = (id: string, completed = false): Exercise => ({
  _id: id,
  name: `Ejercicio ${id}`,
  muscleGroup: [],
  sets: 3,
  reps: 10,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 0,
  rest: "60",
  tips: [],
  completed,
  videos: [],
});

const routine = (id: string, extra: Partial<RoutineData> = {}): RoutineData => ({
  _id: id,
  userId: "u1",
  name: `Rutina ${id}`,
  days: [
    {
      _id: "d1",
      dayName: "Día 1",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e1", true), exercise("e2", true)],
    },
  ],
  createdAt: "",
  updatedAt: "",
  ...extra,
});

const init = () => reducer(undefined, { type: "@@init" });
const loaded = (...routines: RoutineData[]) => reducer(init(), fetchRoutines.fulfilled(routines, "r", undefined));
const err = { message: "falló" };

describe("routine reducer", () => {
  it("fetchRoutines carga la lista y selecciona la primera", () => {
    let state = reducer(init(), fetchRoutines.pending("r", undefined));
    expect(state).toMatchObject({ loading: true, status: "loading" });
    state = reducer(state, fetchRoutines.fulfilled([routine("a"), routine("b")], "r", undefined));
    expect(state).toMatchObject({ loading: false, status: "succeeded", selectedRoutineId: "a" });
    state = reducer(state, fetchRoutines.rejected(null, "r", undefined, err));
    expect(state).toMatchObject({ loading: false, status: "failed", error: "falló" });
  });

  it("una carga que termina después de crear una rutina no la borra y la deja seleccionada", () => {
    // Al iniciar sesión la app carga las rutinas mientras se guarda la rutina de prueba.
    let state = reducer(init(), fetchRoutines.pending("r", undefined));
    state = reducer(state, createRoutine.fulfilled(routine("nueva"), "c", {} as never));
    state = reducer(state, fetchRoutines.fulfilled([routine("vieja")], "r", undefined));
    expect(state.routines.map((r) => r._id)).toEqual(["vieja", "nueva"]);
    expect(state.selectedRoutineId).toBe("nueva");
    // La siguiente carga ya trae la lista del servidor tal cual.
    state = reducer(state, fetchRoutines.pending("r2", undefined));
    state = reducer(state, fetchRoutines.fulfilled([routine("vieja")], "r2", undefined));
    expect(state.routines.map((r) => r._id)).toEqual(["vieja"]);
  });

  it("fetchRoutineById reemplaza o agrega sin marcar la lista como fallida al fallar", () => {
    let state = reducer(init(), fetchRoutineById.fulfilled(routine("a"), "r", "a"));
    expect(state.routines).toHaveLength(1);
    expect(state.selectedRoutineId).toBe("a");
    state = reducer(state, fetchRoutineById.fulfilled(routine("a", { name: "Nueva" }), "r", "a"));
    expect(state.routines.map((r) => r.name)).toEqual(["Nueva"]);
    state = reducer(state, fetchRoutineById.rejected(null, "r", "a", err));
    expect(state.status).toBe("succeeded");
    expect(state.error).toBe("falló");
  });

  it("create, update, select y delete de rutinas", () => {
    let state = loaded(routine("a"));
    state = reducer(state, createRoutine.fulfilled(routine("b"), "r", {} as never));
    expect(state.selectedRoutineId).toBe("b");
    state = reducer(state, updateRoutine.fulfilled(routine("b", { name: "B2" }), "r", routine("b")));
    expect(state.routines[1].name).toBe("B2");
    state = reducer(state, selectRoutine.fulfilled("a", "r", "a"));
    expect(state.selectedRoutineId).toBe("a");
    state = reducer(state, deleteRoutine.fulfilled("a", "r", "a"));
    expect(state.routines.map((r) => r._id)).toEqual(["b"]);
    expect(state.selectedRoutineId).toBe("b");
    state = reducer(state, deleteRoutine.rejected(null, "r", "b", err));
    expect(state).toMatchObject({ status: "failed", error: "falló" });
  });

  it("días: crear, renombrar y borrar", () => {
    let state = loaded(routine("a"));
    const day = { ...routine("x").days[0], _id: "d2" };
    state = reducer(state, createDay.fulfilled({ routineId: "a", day }, "r", { routineId: "a", dayData: {} }));
    expect(state.routines[0].days).toHaveLength(2);
    const rename = { routineId: "a", dayId: "d2", dayName: "Pierna" };
    state = reducer(state, updateDay.fulfilled(rename, "r", rename));
    expect(state.routines[0].days[1].dayName).toBe("Pierna");
    const del = { routineId: "a", dayId: "d1" };
    state = reducer(state, deleteDay.fulfilled(del, "r", del));
    expect(state.routines[0].days.map((d) => d._id)).toEqual(["d2"]);
  });

  it("ejercicios: crear, actualizar, completar y borrar", () => {
    let state = loaded(routine("a"));
    const ids = { routineId: "a", dayId: "d1" };
    state = reducer(
      state,
      createExercise.fulfilled({ ...ids, exercise: exercise("e3") }, "r", {
        ...ids,
        exerciseData: { name: "", sets: 1, reps: 1 },
      })
    );
    expect(state.routines[0].days[0].exercises).toHaveLength(3);

    const upd = { ...ids, exerciseId: "e3", exerciseData: {} };
    state = reducer(state, updateExercise.pending("r", upd));
    expect(state.loading).toBe(true);
    state = reducer(
      state,
      updateExercise.fulfilled({ ...ids, exerciseId: "e3", exercise: { ...exercise("e3"), sets: 5 } }, "r", upd)
    );
    expect(state.loading).toBe(false);
    expect(state.routines[0].days[0].exercises[2].sets).toBe(5);

    const done = { ...ids, exerciseId: "e3", completed: true };
    state = reducer(state, updateExerciseCompleted.fulfilled(done, "r", done));
    expect(state.routines[0].days[0].exercises[2].completed).toBe(true);

    const del = { ...ids, exerciseId: "e1" };
    state = reducer(state, deleteExercise.fulfilled(del, "r", del));
    expect(state.routines[0].days[0].exercises.map((e) => e._id)).toEqual(["e2", "e3"]);
  });

  it("los errores de operaciones con loading lo apagan", () => {
    const ids = { routineId: "a", dayId: "d1" };
    for (const [pending, rejected] of [
      [resetDayProgress.pending("r", ids), resetDayProgress.rejected(null, "r", ids, err)],
      [resetRoutineProgress.pending("r", ids), resetRoutineProgress.rejected(null, "r", ids, err)],
      [
        updateExercise.pending("r", { ...ids, exerciseId: "e1", exerciseData: {} }),
        updateExercise.rejected(null, "r", { ...ids, exerciseId: "e1", exerciseData: {} }, err),
      ],
    ] as const) {
      const state = reducer(reducer(loaded(routine("a")), pending), rejected);
      expect(state).toMatchObject({ loading: false, error: "falló" });
    }
  });

  it("reset de progreso por día y por rutina", () => {
    let state = loaded(routine("a"));
    state = reducer(
      state,
      resetDayProgress.fulfilled({ routineId: "a", dayId: "d1" }, "r", { routineId: "a", dayId: "d1" })
    );
    expect(state.routines[0].days[0].exercises.every((e) => !e.completed)).toBe(true);
    state = loaded(routine("a"));
    state = reducer(state, resetRoutineProgress.fulfilled({ routineId: "a" }, "r", { routineId: "a" }));
    expect(state.routines[0].days[0].exercises.every((e) => !e.completed)).toBe(true);
  });

  it("videos: marca carga por ejercicio y guarda los videos", () => {
    const arg = { routineId: "a", dayId: "d1", exerciseId: "e1", videos: [{ url: "u", isCurrent: true }] };
    let state = reducer(loaded(routine("a")), setExerciseVideos.pending("r", arg));
    expect(state.loadingVideos["a-d1-e1"]).toBe(true);
    const videos = [{ _id: "v1", url: "u", isCurrent: true }];
    state = reducer(state, setExerciseVideos.fulfilled({ ...arg, videos }, "r", arg));
    expect(state.loadingVideos["a-d1-e1"]).toBe(false);
    expect(state.routines[0].days[0].exercises[0].videos).toEqual(videos);
    state = reducer(state, setExerciseVideos.rejected(null, "r", arg, err));
    expect(state).toMatchObject({ error: "falló", loadingVideos: { "a-d1-e1": false } });
  });

  it("generateRoutine no agrega el borrador a la lista", () => {
    const state = reducer(loaded(routine("a")), generateRoutine.fulfilled(routine("ia"), "r", {} as never));
    expect(state.routines).toHaveLength(1);
    expect(state.status).toBe("succeeded");
  });

  it("marcadores de coach: asignación vista y limpieza al dejar al coach", () => {
    let state = loaded(routine("a", { couchId: "c1", coachMessage: "hola" }), routine("b", { couchId: "c2" }));
    state = reducer(state, markAssignmentSeen.fulfilled("a", "r", "a"));
    expect(state.routines[0].assignmentSeenAt).toEqual(expect.any(String));
    state = reducer(state, clearCoachRoutineMarkers({ coachId: "c1" }));
    expect(state.routines[0]).toMatchObject({
      couchId: undefined,
      coachMessage: undefined,
      assignmentSeenAt: undefined,
    });
    expect(state.routines[1].couchId).toBe("c2");
  });
});
