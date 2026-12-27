// Thunks a nivel de rutina: listado, CRUD, selección y reinicio de progreso.
import { createAsyncThunk } from "@reduxjs/toolkit";
import type { IRoutine, RoutineData } from "../../models/Routine";
import { apiClient, type ApiError } from "../../utils/apiClient";
import { applyQueuedExerciseChanges } from "../../utils/offlineQueue";
import { readRoutinesCache, saveRoutinesCache } from "../../utils/offlineCache";
import { isTransientError } from "../../utils/networkError";
import { setStale } from "../offlineSlice";
import { starterLevelUpDays, type StarterNextStage } from "../../utils/starterProgression";
import type { RootState } from "../index";
import type { ThunkError } from "../thunkError";
import { toId, toRoutineThunkError } from "./routineShared";

// Comparte la petición en curso para que varios componentes no pidan la lista a la vez.
let fetchRoutinesInFlight: Promise<RoutineData[]> | null = null;

/** `silent`: recarga en segundo plano (al volver la red) sin cargador ni aviso de error. */
export const fetchRoutines = createAsyncThunk<
  RoutineData[],
  { force?: boolean; silent?: boolean } | void,
  { rejectValue: ThunkError; state: RootState }
>(
  "routine/fetchRoutines",
  async (_, { dispatch, rejectWithValue }) => {
    if (!fetchRoutinesInFlight) {
      fetchRoutinesInFlight = apiClient<RoutineData[]>("/api/routines", { method: "GET" }).finally(() => {
        fetchRoutinesInFlight = null;
      });
    }
    try {
      const routines = await fetchRoutinesInFlight;
      saveRoutinesCache(routines);
      dispatch(setStale({ routines: false }));
      // Las marcas hechas sin conexión aún no están en el servidor.
      return applyQueuedExerciseChanges(routines);
    } catch (error) {
      // Sin conexión se abren las rutinas guardadas en el teléfono; useOfflineSync las vuelve a pedir con red.
      const cached = isTransientError(error) ? readRoutinesCache() : null;
      if (cached) {
        dispatch(setStale({ routines: true }));
        return applyQueuedExerciseChanges(cached);
      }
      return rejectWithValue(toRoutineThunkError(error, "Error al obtener rutinas"));
    }
  },
  {
    condition: (arg, { getState }) => {
      if (arg?.force) return !fetchRoutinesInFlight;
      const { status, loading } = getState().routine;
      if (loading || fetchRoutinesInFlight) return false;
      return status === "idle";
    },
  }
);

export const fetchRoutineById = createAsyncThunk<RoutineData, string, { rejectValue: ThunkError }>(
  "routine/fetchRoutineById",
  async (routineId, { rejectWithValue }) => {
    try {
      return await apiClient<RoutineData>(`/api/routines/${routineId}`, {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toRoutineThunkError(error, "Error al obtener rutina"));
    }
  }
);

// Crear una nueva rutina
export const createRoutine = createAsyncThunk<RoutineData, IRoutine, { rejectValue: ThunkError }>(
  "routine/createRoutine",
  async (routineData, { rejectWithValue }) => {
    try {
      return await apiClient<RoutineData>("/api/routines", {
        method: "POST",
        body: JSON.stringify(routineData),
      });
    } catch (error) {
      return rejectWithValue(toRoutineThunkError(error, "Error al crear rutina"));
    }
  }
);

// Actualizar una rutina
export const updateRoutine = createAsyncThunk<RoutineData, RoutineData, { rejectValue: ThunkError }>(
  "routine/updateRoutine",
  async (routineData, { rejectWithValue }) => {
    try {
      return await apiClient<RoutineData>(`/api/routines/${routineData._id}`, {
        method: "PUT",
        body: JSON.stringify({ routineData }),
      });
    } catch (error) {
      return rejectWithValue(toRoutineThunkError(error, "Error al actualizar rutina"));
    }
  }
);

/** Sube el plan de inicio a la etapa siguiente: guarda la etapa y las series y repeticiones nuevas. */
export const levelUpStarterPlan = createAsyncThunk<
  RoutineData,
  { routine: RoutineData; stage: StarterNextStage },
  { rejectValue: ThunkError }
>("routine/levelUpStarterPlan", async ({ routine, stage }, { rejectWithValue }) => {
  try {
    return await apiClient<RoutineData>(`/api/routines/${routine._id}`, {
      method: "PUT",
      body: JSON.stringify({ routineData: { starterStage: stage, days: starterLevelUpDays(routine, stage) } }),
    });
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "No pudimos subir de nivel tu plan"));
  }
});

export type GraduationMode = "standard" | "ai";

/**
 * Cierra el plan de inicio. «standard» devuelve el plan intermedio ya guardado; «ai» solo deja constancia (el
 * usuario sigue en Crear con IA) y devuelve null. El plan de inicio no se borra.
 */
export const graduateStarterPlan = createAsyncThunk<
  RoutineData | null,
  { routineId: string; mode: GraduationMode },
  { rejectValue: ThunkError }
>("routine/graduateStarterPlan", async ({ routineId, mode }, { rejectWithValue }) => {
  try {
    const { routine } = await apiClient<{ routine: RoutineData | null }>(`/api/routines/${routineId}/graduate`, {
      method: "POST",
      body: JSON.stringify({ mode }),
    });
    return routine;
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "No pudimos crear tu siguiente plan"));
  }
});

// Eliminar una rutina
export const deleteRoutine = createAsyncThunk<string, string, { rejectValue: ThunkError }>(
  "routine/deleteRoutine",
  async (routineId, { rejectWithValue }) => {
    try {
      await apiClient<unknown>(`/api/routines/${routineId}`, {
        method: "DELETE",
      });
      return routineId;
    } catch (error) {
      const apiError = error as ApiError;
      if (apiError?.status === 404) return routineId;
      return rejectWithValue(toRoutineThunkError(error, "Error al eliminar rutina"));
    }
  }
);

// Seleccionar una rutina
export const selectRoutine = createAsyncThunk<string, string, { rejectValue: ThunkError; state: RootState }>(
  "routine/selectRoutine",
  async (routineId, { getState, rejectWithValue }) => {
    if (getState().routine.routines.some((r) => toId(r._id) === toId(routineId))) {
      localStorage.setItem("routineId", routineId);
      return routineId;
    }
    return rejectWithValue({ message: "ID de rutina inválido" });
  }
);

//Reset de progreso de un dia
export const resetDayProgress = createAsyncThunk<
  { routineId: string; dayId: string },
  { routineId: string; dayId: string },
  { rejectValue: ThunkError }
>("routine/resetDayProgress", async ({ routineId, dayId }, { rejectWithValue }) => {
  try {
    await apiClient<unknown>(`/api/days/${dayId}/reset`, {
      method: "PUT",
    });
    return { routineId, dayId };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al resetear progreso del día"));
  }
});

//Reset de progreso de una rutina
export const resetRoutineProgress = createAsyncThunk<
  { routineId: string },
  { routineId: string },
  { rejectValue: ThunkError }
>("routine/resetRoutineProgress", async ({ routineId }, { rejectWithValue }) => {
  try {
    await apiClient<unknown>(`/api/routines/${routineId}/reset`, {
      method: "PUT",
    });
    return { routineId };
  } catch (error) {
    return rejectWithValue(toRoutineThunkError(error, "Error al resetear progreso de la rutina"));
  }
});
