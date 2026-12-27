/**
 * Redux slice de rutinas. Los thunks viven en ./routine:
 * - routineThunks: listado, CRUD, selección y reinicio de progreso.
 * - routineContentThunks: días, ejercicios y videos.
 * - routineAiThunks: generación con IA (borradores).
 */
import { createSlice, isFulfilled, isRejected, type PayloadAction } from "@reduxjs/toolkit";
import type { RoutineData } from "../models/Routine";
import { setAsyncFailed, setAsyncLoading, setAsyncSucceeded } from "./asyncState";
import { markAssignmentSeen } from "./coach/athleteCoachThunks";
import {
  createRoutine,
  deleteRoutine,
  fetchRoutineById,
  fetchRoutines,
  graduateStarterPlan,
  levelUpStarterPlan,
  resetDayProgress,
  resetRoutineProgress,
  selectRoutine,
  updateRoutine,
} from "./routine/routineThunks";
import {
  applyDayAdjustment,
  createDay,
  createExercise,
  deleteDay,
  deleteExercise,
  generateExerciseVideos,
  restoreDayAdjustment,
  setExerciseVideos,
  updateDay,
  updateExercise,
  updateExerciseCompleted,
} from "./routine/routineContentThunks";
import { generateRoutine, generateRoutineFromImport } from "./routine/routineAiThunks";
import { toId } from "./routine/routineShared";

export * from "./routine/routineThunks";
export * from "./routine/routineContentThunks";
export * from "./routine/routineAiThunks";
export type { ThunkError } from "./thunkError";

interface RoutineState {
  routines: RoutineData[];
  selectedRoutineId: string | null;
  loading: boolean;
  status: "idle" | "loading" | "succeeded" | "failed";
  loadingVideos: Record<string, boolean>;
  error: string | null;
  /**
   * Rutinas creadas mientras se cargaba la lista (null si no hay carga en curso). Al iniciar sesión, la carga
   * inicial puede terminar después de guardar una rutina y la respuesta del servidor aún no la trae.
   */
  createdDuringFetch: string[] | null;
}

const initialState: RoutineState = {
  routines: [],
  selectedRoutineId: null,
  loading: false,
  status: "idle",
  loadingVideos: {},
  error: null,
  createdDuringFetch: null,
};

type DayRef = { routineId: string; dayId: string };
type ExerciseRef = DayRef & { exerciseId: string };

const findRoutine = (state: RoutineState, routineId: string) =>
  state.routines.find((r) => toId(r._id) === toId(routineId));

const findDay = (state: RoutineState, { routineId, dayId }: DayRef) =>
  findRoutine(state, routineId)?.days.find((d) => toId(d._id) === toId(dayId));

const findExercise = (state: RoutineState, ref: ExerciseRef) =>
  findDay(state, ref)?.exercises.find((e) => toId(e._id) === toId(ref.exerciseId));

/** Clave de `loadingVideos`; RegenerateExerciseVideosButton la construye igual. */
const videoKey = ({ routineId, dayId, exerciseId }: ExerciseRef) => `${routineId}-${dayId}-${exerciseId}`;

const upsertRoutine = (routines: RoutineData[], next: RoutineData) => {
  const index = routines.findIndex((r) => toId(r._id) === toId(next._id));
  if (index === -1) routines.push(next);
  else routines[index] = next;
};

const markAllIncomplete = (exercises: RoutineData["days"][number]["exercises"]) => {
  for (const exercise of exercises) exercise.completed = false;
};

const startLoading = (state: RoutineState) => {
  state.loading = true;
  state.error = null;
};

const stopLoading = (state: RoutineState) => {
  state.loading = false;
};

const routineSlice = createSlice({
  name: "routine",
  initialState,
  reducers: {
    clearRoutineError(state) {
      state.error = null;
    },
    /** Aviso de una acción que no pasa por un thunk de rutinas (por ejemplo, registrar el progreso al marcar). */
    setRoutineError(state, action: PayloadAction<string>) {
      state.error = action.payload;
    },
    /** Se compartió (código) o se dejó de compartir (null) una rutina. */
    setRoutineShareCode(state, action: PayloadAction<{ routineId: string; shareCode: string | null }>) {
      const routine = state.routines.find((r) => toId(r._id) === action.payload.routineId);
      if (!routine) return;
      if (action.payload.shareCode) routine.shareCode = action.payload.shareCode;
      else delete routine.shareCode;
    },
    clearCoachRoutineMarkers(state, action: PayloadAction<{ coachId: string }>) {
      for (const routine of state.routines) {
        if (routine.couchId === action.payload.coachId) {
          routine.couchId = undefined;
          routine.coachMessage = undefined;
          routine.assignmentSeenAt = undefined;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Listado y detalle
      .addCase(fetchRoutines.pending, (state, action) => {
        if (!action.meta?.arg?.silent) setAsyncLoading(state);
        state.createdDuringFetch = [];
      })
      .addCase(fetchRoutines.fulfilled, (state, action) => {
        setAsyncSucceeded(state);
        const created = state.createdDuringFetch ?? [];
        const fromServer = new Set(action.payload.map((r) => toId(r._id)));
        const kept = state.routines.filter((r) => created.includes(toId(r._id)) && !fromServer.has(toId(r._id)));
        state.routines = [...action.payload, ...kept];
        const lastCreated = created[created.length - 1];
        // Una recarga en segundo plano no cambia la rutina que el usuario tiene abierta.
        const keepSelected =
          action.meta?.arg?.silent && state.routines.some((r) => toId(r._id) === state.selectedRoutineId);
        if (!keepSelected) {
          state.selectedRoutineId = lastCreated ?? (state.routines.length > 0 ? toId(state.routines[0]._id) : null);
        }
        state.createdDuringFetch = null;
      })
      .addCase(fetchRoutines.rejected, (state, action) => {
        state.createdDuringFetch = null;
        // Una recarga en segundo plano que falla deja lo que ya se ve.
        if (action.meta?.arg?.silent) return;
        setAsyncFailed(state, action.payload?.message ?? "Error desconocido");
        state.createdDuringFetch = null;
      })
      .addCase(fetchRoutineById.fulfilled, (state, action) => {
        state.loading = false;
        state.status = "succeeded";
        upsertRoutine(state.routines, action.payload);
        if (!state.selectedRoutineId) state.selectedRoutineId = toId(action.payload._id);
      })
      // Un fallo del detalle no marca la lista como "failed": el bootstrap volvería a pedir /api/routines en bucle.
      .addCase(fetchRoutineById.rejected, stopLoading)
      // CRUD de rutinas
      .addCase(createRoutine.fulfilled, (state, action) => {
        state.status = "succeeded";
        upsertRoutine(state.routines, action.payload);
        state.selectedRoutineId = toId(action.payload._id);
        state.createdDuringFetch?.push(toId(action.payload._id));
      })
      // Sus errores los muestra la tarjeta de subir de nivel, no el aviso general de la rutina.
      .addCase(levelUpStarterPlan.fulfilled, (state, action) => {
        const index = state.routines.findIndex((r) => toId(r._id) === toId(action.payload._id));
        if (index !== -1) state.routines[index] = action.payload;
      })
      // El plan intermedio se añade sin cambiar la rutina activa: la tarjeta deja empezarlo. Ella muestra los errores.
      .addCase(graduateStarterPlan.fulfilled, (state, action) => {
        if (action.payload) upsertRoutine(state.routines, action.payload);
      })
      .addCase(updateRoutine.fulfilled, (state, action) => {
        state.status = "succeeded";
        const index = state.routines.findIndex((r) => toId(r._id) === toId(action.payload._id));
        if (index !== -1) state.routines[index] = action.payload;
      })
      .addCase(deleteRoutine.fulfilled, (state, action) => {
        state.status = "succeeded";
        state.routines = state.routines.filter((r) => toId(r._id) !== toId(action.payload));
        state.selectedRoutineId = state.routines.length > 0 ? toId(state.routines[0]._id) : null;
      })
      .addCase(selectRoutine.fulfilled, (state, action) => {
        state.selectedRoutineId = action.payload;
      })
      // Reinicio de progreso
      .addCase(resetDayProgress.pending, startLoading)
      .addCase(resetDayProgress.fulfilled, (state, action) => {
        const day = findDay(state, action.payload);
        if (day) markAllIncomplete(day.exercises);
        stopLoading(state);
      })
      .addCase(resetDayProgress.rejected, stopLoading)
      .addCase(resetRoutineProgress.pending, startLoading)
      .addCase(resetRoutineProgress.fulfilled, (state, action) => {
        findRoutine(state, action.payload.routineId)?.days.forEach((day) => markAllIncomplete(day.exercises));
        stopLoading(state);
      })
      .addCase(resetRoutineProgress.rejected, stopLoading)
      // Días
      .addCase(createDay.fulfilled, (state, action) => {
        findRoutine(state, action.payload.routineId)?.days.push(action.payload.day);
      })
      .addCase(updateDay.fulfilled, (state, action) => {
        const day = findDay(state, action.payload);
        if (day) day.dayName = action.payload.dayName;
      })
      .addCase(deleteDay.fulfilled, (state, action) => {
        const routine = findRoutine(state, action.payload.routineId);
        if (routine) routine.days = routine.days.filter((d) => toId(d._id) !== toId(action.payload.dayId));
      })
      // Ejercicios
      .addCase(createExercise.fulfilled, (state, action) => {
        findDay(state, action.payload)?.exercises.push(action.payload.exercise);
      })
      .addCase(updateExercise.pending, startLoading)
      .addCase(updateExercise.fulfilled, (state, action) => {
        stopLoading(state);
        const day = findDay(state, action.payload);
        const index = day?.exercises.findIndex((e) => toId(e._id) === toId(action.payload.exerciseId)) ?? -1;
        if (day && index !== -1) day.exercises[index] = action.payload.exercise;
      })
      .addCase(updateExercise.rejected, stopLoading)
      .addCase(deleteExercise.fulfilled, (state, action) => {
        const day = findDay(state, action.payload);
        if (!day) return;
        day.exercises = day.exercises.filter((e) => toId(e._id) !== toId(action.payload.exerciseId));
        delete state.loadingVideos[videoKey(action.payload)];
      })
      .addCase(updateExerciseCompleted.fulfilled, (state, action) => {
        const exercise = findExercise(state, action.payload);
        if (exercise) exercise.completed = action.payload.completed;
      })
      // Videos
      .addCase(setExerciseVideos.pending, (state, action) => {
        state.loadingVideos[videoKey(action.meta.arg)] = true;
      })
      .addCase(setExerciseVideos.fulfilled, (state, action) => {
        const exercise = findExercise(state, action.payload);
        if (exercise) exercise.videos = action.payload.videos;
        state.loadingVideos[videoKey(action.payload)] = false;
      })
      .addCase(setExerciseVideos.rejected, (state, action) => {
        state.loadingVideos[videoKey(action.meta.arg)] = false;
      })
      .addCase(generateExerciseVideos.pending, startLoading)
      .addCase(generateExerciseVideos.fulfilled, stopLoading)
      .addCase(generateExerciseVideos.rejected, stopLoading)
      // IA: el resultado es un borrador que se muestra en RoutineAI y solo se guarda al tocar "Guardar rutina".
      .addCase(generateRoutine.pending, setAsyncLoading)
      .addCase(generateRoutine.fulfilled, setAsyncSucceeded)
      .addCase(generateRoutine.rejected, (state, action) => {
        setAsyncFailed(state, action.payload?.message ?? "Error desconocido");
      })
      .addCase(generateRoutineFromImport.pending, setAsyncLoading)
      .addCase(generateRoutineFromImport.fulfilled, setAsyncSucceeded)
      .addCase(generateRoutineFromImport.rejected, (state, action) => {
        setAsyncFailed(state, action.payload?.message ?? "Error al importar rutina");
      })
      // Asignaciones de coach
      .addCase(markAssignmentSeen.fulfilled, (state, action) => {
        const routine = findRoutine(state, action.payload);
        if (routine) routine.assignmentSeenAt = new Date().toISOString();
      })
      // Un CRUD fallido marca el estado como "failed"; el resto de errores solo se muestran.
      // El backend devuelve el día completo con los ejercicios ajustados o restaurados. Sus errores los muestra
      // la tarjeta del ajuste, no el aviso general de la rutina.
      .addMatcher(isFulfilled(applyDayAdjustment, restoreDayAdjustment), (state, action) => {
        const routine = findRoutine(state, action.payload.routineId);
        if (!routine) return;
        const index = routine.days.findIndex((d) => toId(d._id) === toId(action.payload.dayId));
        if (index !== -1) routine.days[index] = action.payload.day;
      })
      .addMatcher(isRejected(createRoutine, updateRoutine, deleteRoutine), (state) => {
        state.status = "failed";
      })
      .addMatcher(
        isRejected(
          fetchRoutineById,
          createRoutine,
          updateRoutine,
          deleteRoutine,
          selectRoutine,
          resetDayProgress,
          resetRoutineProgress,
          createDay,
          updateDay,
          deleteDay,
          createExercise,
          updateExercise,
          deleteExercise,
          updateExerciseCompleted,
          setExerciseVideos,
          generateExerciseVideos
        ),
        (state, action) => {
          state.error = action.payload?.message ?? "Error desconocido";
        }
      );
  },
});

export const { clearCoachRoutineMarkers, clearRoutineError, setRoutineError, setRoutineShareCode } =
  routineSlice.actions;
export default routineSlice.reducer;
