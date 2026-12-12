/**
 * Redux slice para coaches y clientes. Los thunks viven en ./coach:
 * - athleteCoachThunks: lado del atleta (buscar, solicitar, dejar al coach).
 * - coachClientThunks: lado del coach (clientes, solicitudes, perfil).
 */
import { createSelector, createSlice, isFulfilled, isPending, isRejected } from "@reduxjs/toolkit";
import type { IUser } from "../models/Users";
import type { RoutineData } from "../models/Routine";
import type { ProgressData } from "../models/Progress";
import type { CoachClientSummary, CoachCodePreview, CoachProfile, MyCoachOverview } from "../types/coach";
import type { RootState } from ".";
import type { ICoachRequest } from "./coach/coachShared";
import {
  fetchCoachByCode,
  fetchCoaches,
  fetchMyCoachOverview,
  leaveCoach,
  markAssignmentSeen,
  requestCoach,
} from "./coach/athleteCoachThunks";
import {
  acceptCoachRequest,
  assignRoutine,
  fetchClientProfile,
  fetchClientProgress,
  fetchClientRoutines,
  fetchClients,
  fetchCoachProfile,
  fetchCoachRequests,
  rejectCoachRequest,
  removeClient,
  updateClientData,
} from "./coach/coachClientThunks";

export * from "./coach/athleteCoachThunks";
export * from "./coach/coachClientThunks";
export type { ThunkError } from "./thunkError";

interface CoachState {
  clients: CoachClientSummary[];
  selectedClient: IUser | null;
  clientRoutines: RoutineData[];
  clientProgress: ProgressData[];
  clientProgressLoading: boolean;
  coaches: IUser[];
  requests: ICoachRequest[];
  myCoachOverview: MyCoachOverview | null;
  coachProfile: CoachProfile | null;
  coachProfileLoading: boolean;
  coachCodePreview: CoachCodePreview | null;
  loading: boolean;
  error: string | null;
}

const initialState: CoachState = {
  clients: [],
  selectedClient: null,
  clientRoutines: [],
  clientProgress: [],
  clientProgressLoading: false,
  coaches: [],
  requests: [],
  myCoachOverview: null,
  coachProfile: null,
  coachProfileLoading: false,
  coachCodePreview: null,
  loading: false,
  error: null,
};

/** Operaciones que usan el indicador `loading` general. */
const usesSharedLoading = [
  fetchClients,
  fetchClientProfile,
  fetchClientRoutines,
  assignRoutine,
  updateClientData,
  fetchMyCoachOverview,
  fetchCoachByCode,
  fetchCoaches,
  requestCoach,
  fetchCoachRequests,
  acceptCoachRequest,
  rejectCoachRequest,
  leaveCoach,
  removeClient,
] as const;

/** Todas las operaciones cuyo error se muestra en `state.error`. */
const reportsErrors = [...usesSharedLoading, fetchClientProgress, fetchCoachProfile] as const;

const clearSelectedClient = (state: CoachState) => {
  state.selectedClient = null;
  state.clientRoutines = [];
  state.clientProgress = [];
};

const selectCoachState = (state: RootState) => state.coach;

export const selectSelectedClient = createSelector([selectCoachState], (coach) => coach.selectedClient);

export const selectClientRoutines = createSelector([selectCoachState], (coach) => coach.clientRoutines);

const coachSlice = createSlice({
  name: "coach",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearClientData: (state) => {
      clearSelectedClient(state);
      state.clientProgressLoading = false;
    },
  },
  extraReducers: (builder) => {
    builder
      // Lado del coach
      .addCase(fetchClients.fulfilled, (state, action) => {
        state.clients = action.payload;
      })
      .addCase(fetchClientProfile.fulfilled, (state, action) => {
        state.selectedClient = action.payload;
      })
      .addCase(updateClientData.fulfilled, (state, action) => {
        state.selectedClient = action.payload;
      })
      .addCase(fetchClientRoutines.fulfilled, (state, action) => {
        state.clientRoutines = action.payload;
      })
      .addCase(assignRoutine.fulfilled, (state, action) => {
        state.clientRoutines.push(action.payload);
      })
      .addCase(fetchClientProgress.pending, (state) => {
        state.clientProgressLoading = true;
      })
      .addCase(fetchClientProgress.fulfilled, (state, action) => {
        state.clientProgress = action.payload;
        state.clientProgressLoading = false;
      })
      .addCase(fetchClientProgress.rejected, (state) => {
        state.clientProgressLoading = false;
      })
      .addCase(fetchCoachProfile.pending, (state) => {
        state.coachProfileLoading = true;
      })
      .addCase(fetchCoachProfile.fulfilled, (state, action) => {
        state.coachProfile = action.payload;
        state.coachProfileLoading = false;
      })
      .addCase(fetchCoachProfile.rejected, (state) => {
        state.coachProfileLoading = false;
      })
      .addCase(fetchCoachRequests.fulfilled, (state, action) => {
        state.requests = action.payload;
      })
      .addCase(acceptCoachRequest.fulfilled, (state, action) => {
        state.clients.push(action.payload);
        state.requests = state.requests.filter((req) => req.userId?._id !== action.payload._id);
      })
      .addCase(rejectCoachRequest.fulfilled, (state, action) => {
        state.requests = state.requests.filter((req) => req._id !== action.payload._id);
      })
      .addCase(removeClient.fulfilled, (state, action) => {
        state.clients = state.clients.filter((c) => c._id !== action.payload.clientId);
        if (state.selectedClient?._id === action.payload.clientId) clearSelectedClient(state);
      })
      // Lado del atleta
      .addCase(fetchMyCoachOverview.fulfilled, (state, action) => {
        state.myCoachOverview = action.payload;
      })
      .addCase(fetchCoachByCode.pending, (state) => {
        state.coachCodePreview = null;
      })
      .addCase(fetchCoachByCode.fulfilled, (state, action) => {
        state.coachCodePreview = action.payload;
      })
      .addCase(fetchCoaches.fulfilled, (state, action) => {
        state.coaches = action.payload;
      })
      .addCase(leaveCoach.fulfilled, (state) => {
        state.myCoachOverview = { status: "none" };
      })
      .addCase(markAssignmentSeen.fulfilled, (state, action) => {
        if (state.myCoachOverview?.status === "assigned" && state.myCoachOverview.pendingAssignments) {
          state.myCoachOverview.pendingAssignments = state.myCoachOverview.pendingAssignments.filter(
            (item) => item.routineId !== action.payload
          );
        }
      })
      // Estado de carga y errores comunes
      .addMatcher(isPending(...reportsErrors), (state) => {
        state.error = null;
      })
      .addMatcher(isRejected(...reportsErrors), (state, action) => {
        state.error = action.payload?.message ?? action.error.message ?? "Error desconocido";
      })
      .addMatcher(isPending(...usesSharedLoading), (state) => {
        state.loading = true;
      })
      .addMatcher(isFulfilled(...usesSharedLoading), (state) => {
        state.loading = false;
      })
      .addMatcher(isRejected(...usesSharedLoading), (state) => {
        state.loading = false;
      });
  },
});

export const { clearError, clearClientData } = coachSlice.actions;
export default coachSlice.reducer;
