import { createAction, createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ProgressData } from "../models/Progress";
import { apiClient } from "../utils/apiClient";
import { isNetworkError, readQueue, removeQueuedOp, type QueuedOp } from "../utils/offlineQueue";

interface OfflineState {
  /** Cambios guardados en el teléfono que faltan por subir. */
  pending: number;
  syncing: boolean;
  /** Se mostró lo guardado en el teléfono porque no se pudo cargar del servidor: hay que volver a pedirlo. */
  stale: { routines: boolean; progress: boolean };
}

const initialState: OfflineState = { pending: 0, syncing: false, stale: { routines: false, progress: false } };

/** La entrada local ya existe en el servidor: se cambia por la del servidor (con su _id). */
export const offlineProgressSynced = createAction<{ localId: string; entry: ProgressData | null }>(
  "offline/progressSynced"
);

/** Para que la UI se entere de lo que cambió en la cola (utils/offlineQueue). */
export const refreshOfflinePending = () => setPending(readQueue().length);

/** Un error que se arregla solo (sin red, servidor caído, sesión, límite): se reintenta más tarde. */
function isRetryable(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return (
    isNetworkError(error) || status === undefined || status === 401 || status === 408 || status === 429 || status >= 500
  );
}

async function send(op: QueuedOp): Promise<ProgressData | null> {
  if (op.kind !== "progress") {
    await apiClient<unknown>(`/api/exercises/${op.exerciseId}`, {
      method: "PUT",
      body: JSON.stringify(op.kind === "completion" ? { completed: op.completed } : op.data),
    });
    return null;
  }
  // El _id y el userId son locales: el servidor asigna los suyos.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _id, userId, ...entry } = op.entry;
  return apiClient<ProgressData>("/api/progress", { method: "POST", body: JSON.stringify(entry) });
}

/** Sube en orden lo guardado sin conexión. Para en el primer error que pueda arreglarse solo. */
export const syncOfflineQueue = createAsyncThunk<{ remaining: number }, void, { state: { offline: OfflineState } }>(
  "offline/sync",
  async (_, { dispatch }) => {
    for (const op of readQueue()) {
      try {
        const saved = await send(op);
        removeQueuedOp(op);
        if (op.kind === "progress") dispatch(offlineProgressSynced({ localId: op.entry._id, entry: saved }));
      } catch (error) {
        if (isRetryable(error)) break;
        // El servidor no lo acepta (p. ej. el ejercicio ya no existe): reintentarlo no lo arreglaría.
        removeQueuedOp(op);
        if (op.kind === "progress") dispatch(offlineProgressSynced({ localId: op.entry._id, entry: null }));
      }
      dispatch(refreshOfflinePending());
    }
    return { remaining: readQueue().length };
  },
  { condition: (_, { getState }) => !getState().offline.syncing }
);

const offlineSlice = createSlice({
  name: "offline",
  initialState,
  reducers: {
    setPending(state, action: PayloadAction<number>) {
      state.pending = action.payload;
    },
    setStale(state, action: PayloadAction<Partial<OfflineState["stale"]>>) {
      state.stale = { ...state.stale, ...action.payload };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(syncOfflineQueue.pending, (state) => {
        state.syncing = true;
      })
      .addCase(syncOfflineQueue.fulfilled, (state, action) => {
        state.syncing = false;
        state.pending = action.payload.remaining;
      })
      .addCase(syncOfflineQueue.rejected, (state) => {
        state.syncing = false;
      });
  },
});

export const { setPending, setStale } = offlineSlice.actions;
export default offlineSlice.reducer;
