import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchMyChallenge, leaveMyChallenge, startMyChallenge } from "../services/challengeApi";
import { toThunkError as mapThunkError } from "../utils/apiErrors";
import type { Challenge } from "../utils/challenge";
import type { ThunkError } from "./thunkError";

type ChallengeState = {
  challenge: Challenge | null;
  loaded: boolean;
  loading: boolean;
  saving: boolean;
  /** Error al cargar (la tarjeta no se muestra: el reto es opcional). */
  error: string | null;
  /** Error al empezar o dejar el reto: se muestra en la tarjeta. */
  actionError: string | null;
};

const initialState: ChallengeState = {
  challenge: null,
  loaded: false,
  loading: false,
  saving: false,
  error: null,
  actionError: null,
};

export const fetchChallenge = createAsyncThunk<
  Challenge | null,
  void,
  { rejectValue: ThunkError; state: import("./index").RootState }
>(
  "challenge/fetch",
  async (_, { rejectWithValue }) => {
    try {
      return await fetchMyChallenge();
    } catch (error) {
      return rejectWithValue(mapThunkError(error, "No se pudo cargar el reto"));
    }
  },
  {
    condition: (_, { getState }) => {
      const { loaded, loading } = getState().challenge;
      return !loaded && !loading;
    },
  }
);

export const startChallenge = createAsyncThunk<Challenge, void, { rejectValue: ThunkError }>(
  "challenge/start",
  async (_, { rejectWithValue }) => {
    try {
      return await startMyChallenge();
    } catch (error) {
      return rejectWithValue(mapThunkError(error, "No se pudo empezar el reto"));
    }
  }
);

export const leaveChallenge = createAsyncThunk<void, void, { rejectValue: ThunkError }>(
  "challenge/leave",
  async (_, { rejectWithValue }) => {
    try {
      await leaveMyChallenge();
    } catch (error) {
      return rejectWithValue(mapThunkError(error, "No se pudo dejar el reto"));
    }
  }
);

const challengeSlice = createSlice({
  name: "challenge",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchChallenge.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchChallenge.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.challenge = action.payload;
      })
      .addCase(fetchChallenge.rejected, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.error = action.payload?.message ?? "No se pudo cargar el reto";
      })
      .addCase(startChallenge.pending, (state) => {
        state.saving = true;
        state.actionError = null;
      })
      .addCase(startChallenge.fulfilled, (state, action) => {
        state.saving = false;
        state.challenge = action.payload;
      })
      .addCase(startChallenge.rejected, (state, action) => {
        state.saving = false;
        state.actionError = action.payload?.message ?? "No se pudo empezar el reto";
      })
      .addCase(leaveChallenge.pending, (state) => {
        state.saving = true;
        state.actionError = null;
      })
      .addCase(leaveChallenge.fulfilled, (state) => {
        state.saving = false;
        state.challenge = null;
      })
      .addCase(leaveChallenge.rejected, (state, action) => {
        state.saving = false;
        state.actionError = action.payload?.message ?? "No se pudo dejar el reto";
      });
  },
});

export default challengeSlice.reducer;
