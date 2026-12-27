import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { ProgressData } from "../models/Progress";
import { setAsyncFailed, setAsyncLoading, setAsyncSucceeded } from "./asyncState";
import { apiClient } from "../utils/apiClient";
import { toThunkError } from "../utils/apiErrors";
import {
  enqueueProgress,
  isNetworkError,
  isOfflineId,
  pendingProgressEntries,
  removeAllQueuedProgress,
  removeQueuedProgress,
  updateQueuedProgress,
} from "../utils/offlineQueue";
import { offlineProgressSynced, refreshOfflinePending, setStale } from "./offlineSlice";
import { readProgressCache, saveProgressCache } from "../utils/offlineCache";
import { isTransientError } from "../utils/networkError";

interface ThunkError {
  message: string;
  status?: number;
}

interface ProgressState {
  progress: ProgressData[];
  loading: boolean;
  status: "idle" | "loading" | "succeeded" | "failed";
  error: string | null;
  /** Motivo por el que falló la carga de la lista: `error` y `status` también los cambian añadir, editar o borrar. */
  loadError: string | null;
}

const normalizeProgressDate = (date: string | Date | undefined): string => {
  if (!date) return new Date().toISOString();
  if (date instanceof Date) return date.toISOString();
  return new Date(date).toISOString();
};

const normalizeProgressEntry = (entry: ProgressData): ProgressData => ({
  ...entry,
  date: normalizeProgressDate(entry.date),
});

const initialState: ProgressState = {
  progress: [],
  loading: false,
  status: "idle",
  error: null,
  loadError: null,
};

let fetchProgressInFlight: Promise<ProgressData[]> | null = null;

// Agregar una entrada de progreso
export const addProgress = createAsyncThunk<
  ProgressData,
  Omit<ProgressData, "_id" | "userId">,
  { rejectValue: ThunkError }
>("progress/addProgress", async (progressData, { dispatch, rejectWithValue }) => {
  try {
    const data = await apiClient<ProgressData>("/api/progress", {
      method: "POST",
      body: JSON.stringify({ ...progressData, date: normalizeProgressDate(progressData.date) }),
    });
    return normalizeProgressEntry(data);
  } catch (error) {
    // Sin conexión (p. ej. en el gimnasio) se guarda en el teléfono y se sube al volver la red.
    if (isNetworkError(error)) {
      const local = enqueueProgress(progressData);
      dispatch(refreshOfflinePending());
      return local;
    }
    return rejectWithValue(toThunkError(error, "Error al agregar progreso"));
  }
});

// Obtener el progreso del usuario
/** `silent`: recarga en segundo plano (al volver la red) sin cargador ni aviso de error. */
export const fetchProgress = createAsyncThunk<
  ProgressData[],
  { force?: boolean; silent?: boolean } | void,
  { rejectValue: ThunkError; state: import("./index").RootState }
>(
  "progress/fetchProgress",
  async (_, { dispatch, rejectWithValue }) => {
    if (!fetchProgressInFlight) {
      fetchProgressInFlight = apiClient<ProgressData[]>("/api/progress", { method: "GET" }).finally(() => {
        fetchProgressInFlight = null;
      });
    }
    try {
      const data = await fetchProgressInFlight;
      const entries = (Array.isArray(data) ? data : []).map(normalizeProgressEntry);
      saveProgressCache(entries);
      dispatch(setStale({ progress: false }));
      // Lo guardado sin conexión aún no está en el servidor.
      return [...entries, ...pendingProgressEntries()];
    } catch (error) {
      // Sin conexión se muestra el progreso guardado en el teléfono; useOfflineSync lo vuelve a pedir con red.
      const cached = isTransientError(error) ? readProgressCache() : null;
      if (cached) {
        dispatch(setStale({ progress: true }));
        return [...cached, ...pendingProgressEntries()];
      }
      return rejectWithValue(toThunkError(error, "Error al obtener progreso"));
    }
  },
  {
    condition: (arg, { getState }) => {
      if (arg?.force) return !fetchProgressInFlight;
      const { status, loading } = getState().progress;
      if (loading || fetchProgressInFlight) return false;
      return status === "idle";
    },
  }
);

// Editar una entrada de progreso
export const editProgress = createAsyncThunk<
  ProgressData,
  { progressId: string; updatedEntry: Partial<ProgressData> },
  { rejectValue: ThunkError }
>("progress/editProgress", async ({ progressId, updatedEntry }, { rejectWithValue }) => {
  if (isOfflineId(progressId)) {
    const date = updatedEntry.date ? normalizeProgressDate(updatedEntry.date) : undefined;
    const updated = updateQueuedProgress(progressId, date ? { ...updatedEntry, date } : updatedEntry);
    return updated ?? rejectWithValue({ message: "Esta entrada ya se subió. Recarga tu progreso." });
  }
  try {
    const serializedEntry = {
      ...updatedEntry,
      date: updatedEntry.date ? normalizeProgressDate(updatedEntry.date) : undefined,
    };
    const data = await apiClient<ProgressData>(`/api/progress/${progressId}`, {
      method: "PUT",
      body: JSON.stringify(serializedEntry),
    });
    return normalizeProgressEntry(data);
  } catch (error) {
    return rejectWithValue(toThunkError(error, "Error al editar progreso"));
  }
});

// Eliminar una entrada de progreso
export const deleteProgress = createAsyncThunk<string, string, { rejectValue: ThunkError }>(
  "progress/deleteProgress",
  async (progressId, { dispatch, rejectWithValue }) => {
    if (isOfflineId(progressId)) {
      removeQueuedProgress(progressId);
      dispatch(refreshOfflinePending());
      return progressId;
    }
    try {
      await apiClient<unknown>(`/api/progress/${progressId}`, {
        method: "DELETE",
      });
      return progressId;
    } catch (error) {
      return rejectWithValue(toThunkError(error, "Error al eliminar progreso"));
    }
  }
);

// Limpiar todo el progreso del usuario
export const clearProgress = createAsyncThunk<boolean, void, { rejectValue: ThunkError }>(
  "progress/clearProgress",
  async (_, { dispatch, rejectWithValue }) => {
    try {
      await apiClient<unknown>("/api/progress", {
        method: "DELETE",
      });
      removeAllQueuedProgress();
      dispatch(refreshOfflinePending());
      return true;
    } catch (error) {
      return rejectWithValue(toThunkError(error, "Error al limpiar progreso"));
    }
  }
);

const progressSlice = createSlice({
  name: "progress",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(addProgress.pending, (state) => {
        setAsyncLoading(state);
      })
      .addCase(addProgress.fulfilled, (state, action: PayloadAction<ProgressData>) => {
        setAsyncSucceeded(state);
        state.progress.push(action.payload);
      })
      .addCase(addProgress.rejected, (state, action) => {
        setAsyncFailed(state, (action.payload as ThunkError | undefined)?.message ?? "Error desconocido");
      })
      .addCase(fetchProgress.pending, (state, action) => {
        // `loadError` se mantiene durante el reintento: el aviso sigue visible hasta que llegue el progreso.
        if (!action.meta?.arg?.silent) setAsyncLoading(state);
      })
      .addCase(fetchProgress.fulfilled, (state, action: PayloadAction<ProgressData[]>) => {
        setAsyncSucceeded(state);
        state.progress = action.payload;
        state.loadError = null;
      })
      .addCase(fetchProgress.rejected, (state, action) => {
        // Una recarga en segundo plano que falla deja lo que ya se ve.
        if (action.meta?.arg?.silent) return;
        const message = (action.payload as ThunkError | undefined)?.message ?? "Error desconocido";
        setAsyncFailed(state, message);
        state.loadError = message;
      })
      .addCase(editProgress.pending, (state) => {
        setAsyncLoading(state);
      })
      .addCase(editProgress.fulfilled, (state, action: PayloadAction<ProgressData>) => {
        setAsyncSucceeded(state);
        const index = state.progress.findIndex((entry) => entry._id === action.payload._id);
        if (index !== -1) state.progress[index] = action.payload;
      })
      .addCase(editProgress.rejected, (state, action) => {
        setAsyncFailed(state, (action.payload as ThunkError | undefined)?.message ?? "Error desconocido");
      })
      .addCase(deleteProgress.pending, (state) => {
        setAsyncLoading(state);
      })
      .addCase(deleteProgress.fulfilled, (state, action: PayloadAction<string>) => {
        setAsyncSucceeded(state);
        state.progress = state.progress.filter((entry) => entry._id !== action.payload);
      })
      .addCase(deleteProgress.rejected, (state, action) => {
        setAsyncFailed(state, (action.payload as ThunkError | undefined)?.message ?? "Error desconocido");
      })
      .addCase(offlineProgressSynced, (state, action) => {
        const { localId, entry } = action.payload;
        const index = state.progress.findIndex((p) => p._id === localId);
        if (index === -1) return;
        if (entry) state.progress[index] = normalizeProgressEntry(entry);
        else state.progress.splice(index, 1);
      })
      .addCase(clearProgress.pending, (state) => {
        setAsyncLoading(state);
      })
      .addCase(clearProgress.fulfilled, (state) => {
        setAsyncSucceeded(state);
        state.progress = [];
      })
      .addCase(clearProgress.rejected, (state, action) => {
        setAsyncFailed(state, (action.payload as ThunkError | undefined)?.message ?? "Error desconocido");
      });
  },
});

export default progressSlice.reducer;
