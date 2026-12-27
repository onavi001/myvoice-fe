// Thunks de contenido de una rutina: días, ejercicios y sus videos.
import { createAsyncThunk } from "@reduxjs/toolkit";
import type { IDay } from "../../models/Day";
import { apiClient } from "../../utils/apiClient";
import {
  dropQueuedCompletion,
  dropQueuedExerciseFields,
  enqueueCompletion,
  enqueueExerciseUpdate,
  isNetworkError,
} from "../../utils/offlineQueue";
import { refreshOfflinePending } from "../offlineSlice";
import type { RootState } from "../index";
import type { ThunkError } from "../thunkError";
import { toId, toRoutineThunkError, type RoutineDay, type RoutineExercise } from "./routineShared";

// Crear un día en una rutina
export const createDay = createAsyncThunk<
  { routineId: string; day: RoutineDay },
  { routineId: string; dayData: Partial<IDay> },
  { rejectValue: ThunkError }
>("routine/createDay", async ({ routineId, dayData }, { rejectWithValue }) => {
  try {
    const data = await apiClient<RoutineDay>(`/api/routines/${routineId}/days`, {
      method: "POST",
      body: JSON.stringify(dayData),
    });
    return { routineId, day: data };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al crear día"));
  }
});

// Actualizar un día
export const updateDay = createAsyncThunk<
  { routineId: string; dayId: string; dayName: string },
  { routineId: string; dayId: string; dayName: string },
  { rejectValue: ThunkError }
>("routine/updateDay", async ({ routineId, dayId, dayName }, { rejectWithValue }) => {
  try {
    const data = await apiClient<{ dayName: string }>(`/api/days/${dayId}`, {
      method: "PUT",
      body: JSON.stringify({ dayName }),
    });
    return { routineId, dayId, dayName: data.dayName };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al actualizar día"));
  }
});

// Eliminar un día
export const deleteDay = createAsyncThunk<
  { routineId: string; dayId: string },
  { routineId: string; dayId: string },
  { rejectValue: ThunkError }
>("routine/deleteDay", async ({ routineId, dayId }, { rejectWithValue }) => {
  try {
    await apiClient<unknown>(`/api/days/${dayId}`, {
      method: "DELETE",
    });
    return { routineId, dayId };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al eliminar día"));
  }
});

// Crear un ejercicio en un día
export const createExercise = createAsyncThunk<
  { routineId: string; dayId: string; exercise: RoutineExercise },
  { routineId: string; dayId: string; exerciseData: { name: string; sets: number; reps: number } },
  { rejectValue: ThunkError }
>("routine/createExercise", async ({ routineId, dayId, exerciseData }, { rejectWithValue }) => {
  try {
    const data = await apiClient<RoutineExercise>(`/api/days/${dayId}/exercises`, {
      method: "POST",
      body: JSON.stringify(exerciseData),
    });
    return { routineId, dayId, exercise: data };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al crear ejercicio"));
  }
});

// Actualizar un ejercicio
export const updateExercise = createAsyncThunk<
  { routineId: string; dayId: string; exerciseId: string; exercise: RoutineExercise },
  {
    routineId: string;
    dayId: string;
    exerciseId: string;
    exerciseData: Partial<RoutineExercise>;
  },
  { rejectValue: ThunkError; state: RootState }
>(
  "routine/updateExercise",
  async ({ routineId, dayId, exerciseId, exerciseData }, { dispatch, getState, rejectWithValue }) => {
    try {
      const data = await apiClient<RoutineExercise>(`/api/exercises/${exerciseId}`, {
        method: "PUT",
        body: JSON.stringify(exerciseData),
      });
      dropQueuedExerciseFields(exerciseId, Object.keys(exerciseData));
      dispatch(refreshOfflinePending());
      return { routineId, dayId, exerciseId, exercise: data };
    } catch (error) {
      // Sin conexión (p. ej. al cambiar el peso en el gimnasio) se guarda en el teléfono y se sube al volver la red.
      const current = getState()
        .routine.routines.find((r) => toId(r._id) === toId(routineId))
        ?.days.find((d) => toId(d._id) === toId(dayId))
        ?.exercises.find((e) => toId(e._id) === toId(exerciseId));
      if (isNetworkError(error) && current) {
        enqueueExerciseUpdate({ routineId, dayId, exerciseId, data: exerciseData });
        dispatch(refreshOfflinePending());
        return { routineId, dayId, exerciseId, exercise: { ...current, ...exerciseData } as RoutineExercise };
      }
      return rejectWithValue(toRoutineThunkError(error, "Error al actualizar ejercicio"));
    }
  }
);

// Eliminar un ejercicio
export const deleteExercise = createAsyncThunk<
  { routineId: string; dayId: string; exerciseId: string },
  { routineId: string; dayId: string; exerciseId: string },
  { rejectValue: ThunkError }
>("routine/deleteExercise", async ({ routineId, dayId, exerciseId }, { rejectWithValue }) => {
  try {
    await apiClient<unknown>(`/api/exercises/${exerciseId}`, {
      method: "DELETE",
    });
    return { routineId, dayId, exerciseId };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al eliminar ejercicio"));
  }
});

// Actualizar el estado de completado de un ejercicio
export const updateExerciseCompleted = createAsyncThunk<
  { routineId: string; dayId: string; exerciseId: string; completed: boolean },
  { routineId: string; dayId: string; exerciseId: string; completed: boolean },
  { rejectValue: ThunkError }
>(
  "routine/updateExerciseCompleted",
  async ({ routineId, dayId, exerciseId, completed }, { dispatch, rejectWithValue }) => {
    try {
      const updatedExercise = await apiClient<{ completed: boolean }>(`/api/exercises/${exerciseId}`, {
        method: "PUT",
        body: JSON.stringify({ completed }),
      });
      dropQueuedCompletion(exerciseId);
      dispatch(refreshOfflinePending());
      return { routineId, dayId, exerciseId, completed: updatedExercise.completed };
    } catch (error) {
      // Sin conexión la marca se guarda en el teléfono y se sube al volver la red (store/offlineSlice).
      if (isNetworkError(error)) {
        enqueueCompletion({ routineId, dayId, exerciseId, completed });
        dispatch(refreshOfflinePending());
        return { routineId, dayId, exerciseId, completed };
      }
      return rejectWithValue(toRoutineThunkError(error, "Error al actualizar ejercicio"));
    }
  }
);

/**
 * Establecer videos para un ejercicio. El ejercicio solo guarda ids de documentos Video, que se comparten
 * entre usuarios y solo un admin puede editar. Por eso un video se reutiliza solo si ya está guardado en el
 * ejercicio sin cambios (mismo id, url e isCurrent); cualquier otro (nuevo o con isCurrent cambiado) se crea.
 */
export const setExerciseVideos = createAsyncThunk<
  { routineId: string; dayId: string; exerciseId: string; videos: { _id: string; url: string; isCurrent: boolean }[] },
  { routineId: string; dayId: string; exerciseId: string; videos: { _id?: string; url: string; isCurrent: boolean }[] },
  { rejectValue: ThunkError; state: RootState }
>("routine/setExerciseVideos", async ({ routineId, dayId, exerciseId, videos }, { getState, rejectWithValue }) => {
  try {
    const stored =
      getState()
        .routine.routines.find((r) => toId(r._id) === toId(routineId))
        ?.days.find((d) => toId(d._id) === toId(dayId))
        ?.exercises.find((e) => toId(e._id) === toId(exerciseId))?.videos ?? [];
    const videoIds: string[] = [];
    for (const { _id, url, isCurrent } of videos) {
      const unchanged = stored.find(
        (v) => _id && toId(v._id) === toId(_id) && v.url === url && v.isCurrent === isCurrent
      );
      if (unchanged) {
        videoIds.push(toId(unchanged._id));
        continue;
      }
      const newVideo = await apiClient<{ _id: string }>("/api/videos", {
        method: "POST",
        body: JSON.stringify({ url, isCurrent }),
      });
      videoIds.push(newVideo._id);
    }

    const updatedExercise = await apiClient<{ videos: { _id: string; url: string; isCurrent: boolean }[] }>(
      `/api/exercises/${exerciseId}`,
      {
        method: "PUT",
        body: JSON.stringify({ videos: videoIds }),
      }
    );
    return { routineId, dayId, exerciseId, videos: updatedExercise.videos };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al actualizar videos del ejercicio"));
  }
});

// Generar videos para un ejercicio
export const generateExerciseVideos = createAsyncThunk<
  { url: string; isCurrent: boolean }[],
  { exerciseName: string },
  { rejectValue: ThunkError }
>("routine/generateExerciseVideos", async ({ exerciseName }, { rejectWithValue }) => {
  try {
    return await apiClient<{ url: string; isCurrent: boolean }[]>(
      `/api/videos?exerciseName=${encodeURIComponent(exerciseName)}`,
      {
        method: "GET",
      }
    );
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al obtener videos"));
  }
});

type AdjustedDayChange = {
  exerciseId: string;
  action: "modify" | "replace";
  after: Pick<
    RoutineExercise,
    "name" | "sets" | "reps" | "repsUnit" | "weight" | "weightUnit" | "rest" | "tips" | "muscleGroup"
  >;
};

// Aplicar el ajuste de "solo por hoy" que propuso la IA: el backend guarda cómo estaba cada ejercicio.
export const applyDayAdjustment = createAsyncThunk<
  { routineId: string; dayId: string; day: RoutineDay },
  { routineId: string; dayId: string; summary: string; expiresAt: Date; changes: AdjustedDayChange[] },
  { rejectValue: ThunkError }
>("routine/applyDayAdjustment", async ({ routineId, dayId, summary, expiresAt, changes }, { rejectWithValue }) => {
  try {
    const day = await apiClient<RoutineDay>(`/api/days/${dayId}/adjust/apply`, {
      method: "POST",
      body: JSON.stringify({ summary, expiresAt: expiresAt.toISOString(), changes }),
    });
    return { routineId, dayId, day };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "No se pudo aplicar el ajuste"));
  }
});

// Volver a la sesión original antes de que acabe el día.
export const restoreDayAdjustment = createAsyncThunk<
  { routineId: string; dayId: string; day: RoutineDay },
  { routineId: string; dayId: string },
  { rejectValue: ThunkError }
>("routine/restoreDayAdjustment", async ({ routineId, dayId }, { rejectWithValue }) => {
  try {
    const day = await apiClient<RoutineDay>(`/api/days/${dayId}/adjust/restore`, { method: "POST" });
    return { routineId, dayId, day };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "No se pudo volver a la sesión original"));
  }
});
