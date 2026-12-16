// Thunks del lado del coach: clientes, sus rutinas y progreso, perfil y solicitudes.
import { createAsyncThunk } from "@reduxjs/toolkit";
import type { IUser } from "../../models/Users";
import type { RoutineData } from "../../models/Routine";
import type { ProgressData } from "../../models/Progress";
import type { CoachClientSummary, CoachProfile } from "../../types/coach";
import { apiClient } from "../../utils/apiClient";
import type { ThunkError } from "../thunkError";
import { toCoachThunkError, type ICoachRequest } from "./coachShared";

export const fetchClients = createAsyncThunk<CoachClientSummary[], void, { rejectValue: ThunkError }>(
  "coach/fetchClients",
  async (_, { rejectWithValue }) => {
    try {
      // El servidor está en UTC: con el desfase cuenta los días de entreno y "Entrenó hoy" en los días del coach.
      return await apiClient<IUser[]>(`/api/clients?timezoneOffset=${new Date().getTimezoneOffset()}`, {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar tus clientes"));
    }
  }
);

export const fetchClientProfile = createAsyncThunk<IUser, string, { rejectValue: ThunkError }>(
  "coach/fetchClientProfile",
  async (clientId, { rejectWithValue }) => {
    try {
      return await apiClient<IUser>(`/api/clients/${clientId}`, {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar el cliente"));
    }
  }
);

export const fetchClientRoutines = createAsyncThunk<RoutineData[], string, { rejectValue: ThunkError }>(
  "coach/fetchClientRoutines",
  async (clientId, { rejectWithValue }) => {
    try {
      return await apiClient<RoutineData[]>(`/api/clients/${clientId}/routines`, {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar las rutinas del cliente"));
    }
  }
);

export const fetchClientProgress = createAsyncThunk<ProgressData[], string, { rejectValue: ThunkError }>(
  "coach/fetchClientProgress",
  async (clientId, { rejectWithValue }) => {
    try {
      return await apiClient<ProgressData[]>(`/api/clients/${clientId}/progress`, {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar el progreso del cliente"));
    }
  }
);

export const assignRoutine = createAsyncThunk<
  RoutineData,
  { clientId: string; routineId: string; name: string; message?: string },
  { rejectValue: ThunkError }
>("coach/assignRoutine", async ({ clientId, routineId, name, message }, { rejectWithValue }) => {
  try {
    return await apiClient<RoutineData>(`/api/clients/${clientId}/routines`, {
      method: "POST",
      body: JSON.stringify({ routineId, name, message }),
    });
  } catch (error) {
    return rejectWithValue(toCoachThunkError(error, "Error al asignar la rutina"));
  }
});

export const fetchCoachProfile = createAsyncThunk<CoachProfile, void, { rejectValue: ThunkError }>(
  "coach/fetchCoachProfile",
  async (_, { rejectWithValue }) => {
    try {
      return await apiClient<CoachProfile>("/api/coaches/profile", { method: "GET" });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar perfil de coach"));
    }
  }
);

export const removeClient = createAsyncThunk<
  { clientId: string; coachId: string },
  string,
  { rejectValue: ThunkError }
>("coach/removeClient", async (clientId, { rejectWithValue }) => {
  try {
    return await apiClient<{ clientId: string; coachId: string }>(`/api/clients/${clientId}`, {
      method: "DELETE",
    });
  } catch (error) {
    return rejectWithValue(toCoachThunkError(error, "Error al eliminar cliente"));
  }
});

export const updateClientData = createAsyncThunk<
  IUser,
  { clientId: string; goals?: string; notes?: string; coachNotes?: string },
  { rejectValue: ThunkError }
>("coach/updateClientData", async ({ clientId, goals, notes, coachNotes }, { rejectWithValue }) => {
  try {
    // Los campos sin valor no se envían: guardar las notas privadas no toca objetivos ni notas.
    return await apiClient<IUser>(`/api/clients/${clientId}`, {
      method: "PUT",
      body: JSON.stringify({ goals, notes, coachNotes }),
    });
  } catch (error) {
    return rejectWithValue(toCoachThunkError(error, "Error al actualizar el cliente"));
  }
});

export const fetchCoachRequests = createAsyncThunk<ICoachRequest[], void, { rejectValue: ThunkError }>(
  "coach/fetchCoachRequests",
  async (_, { rejectWithValue }) => {
    try {
      return await apiClient<ICoachRequest[]>("/api/coaches/requests", {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar las solicitudes"));
    }
  }
);

export const acceptCoachRequest = createAsyncThunk<IUser, string, { rejectValue: ThunkError }>(
  "coach/acceptCoachRequest",
  async (userId, { rejectWithValue }) => {
    try {
      return await apiClient<IUser>(`/api/coaches/accept`, {
        method: "POST",
        body: JSON.stringify({ id: userId }),
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al aceptar la solicitud"));
    }
  }
);

export const rejectCoachRequest = createAsyncThunk<ICoachRequest, string, { rejectValue: ThunkError }>(
  "coach/rejectCoachRequest",
  async (userId, { rejectWithValue }) => {
    try {
      return await apiClient<ICoachRequest>(`/api/coaches/reject`, {
        method: "POST",
        body: JSON.stringify({ id: userId }),
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al rechazar la solicitud"));
    }
  }
);
