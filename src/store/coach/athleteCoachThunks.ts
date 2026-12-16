// Thunks del lado del atleta: buscar coach, solicitarlo, ver asignaciones y dejarlo.
import { createAsyncThunk } from "@reduxjs/toolkit";
import type { IUser } from "../../models/Users";
import type { CoachCodePreview, MyCoachOverview } from "../../types/coach";
import { apiClient } from "../../utils/apiClient";
import type { RootState } from "../index";
import type { ThunkError } from "../thunkError";
import { clearUserCoachLink } from "../userSlice";
import { toCoachThunkError } from "./coachShared";

let overviewInFlight = false;

/** Sin `force` solo carga si aún no hay resumen; con `force` lo renueva (p. ej. al abrir "Mi coach"). */
export const fetchMyCoachOverview = createAsyncThunk<
  MyCoachOverview,
  { force?: boolean } | void,
  { rejectValue: ThunkError; state: RootState }
>(
  "coach/fetchMyCoachOverview",
  async (_, { rejectWithValue }) => {
    overviewInFlight = true;
    try {
      return await apiClient<MyCoachOverview>("/api/coaches/my-coach", { method: "GET" });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar tu coach"));
    } finally {
      overviewInFlight = false;
    }
  },
  {
    condition: (arg, { getState }) => {
      if (overviewInFlight) return false;
      if (arg?.force) return true;
      const { loading, myCoachOverview } = getState().coach;
      return !loading && myCoachOverview == null;
    },
  }
);

export const fetchCoachByCode = createAsyncThunk<CoachCodePreview, string, { rejectValue: ThunkError }>(
  "coach/fetchCoachByCode",
  async (code, { rejectWithValue }) => {
    try {
      return await apiClient<CoachCodePreview>(`/api/coaches/code/${encodeURIComponent(code)}`, {
        method: "GET",
        auth: false,
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Coach no encontrado"));
    }
  }
);

export const requestCoachByCode = createAsyncThunk<void, string, { rejectValue: ThunkError }>(
  "coach/requestCoachByCode",
  async (code, { rejectWithValue }) => {
    try {
      await apiClient<unknown>("/api/coaches/join", {
        method: "POST",
        body: JSON.stringify({ code }),
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al enviar solicitud"));
    }
  }
);

export type LeaveCoachResult = {
  action: "left" | "cancelled_pending";
  clientId?: string;
  coachId?: string;
};

export const leaveCoach = createAsyncThunk<LeaveCoachResult, void, { rejectValue: ThunkError }>(
  "coach/leaveCoach",
  async (_, { rejectWithValue, dispatch }) => {
    try {
      const data = await apiClient<LeaveCoachResult>("/api/coaches/leave", { method: "POST" });
      if (data.action === "left") {
        dispatch(clearUserCoachLink());
      }
      return data;
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al dejar al coach"));
    }
  }
);

export const markAssignmentSeen = createAsyncThunk<string, string, { rejectValue: ThunkError }>(
  "coach/markAssignmentSeen",
  async (routineId, { rejectWithValue }) => {
    try {
      const data = await apiClient<{ routineId: string }>(`/api/coaches/assignments/${routineId}/seen`, {
        method: "POST",
      });
      return data.routineId;
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al marcar asignación"));
    }
  }
);

export const fetchCoaches = createAsyncThunk<IUser[], void, { rejectValue: ThunkError }>(
  "coach/fetchCoaches",
  async (_, { rejectWithValue }) => {
    try {
      return await apiClient<IUser[]>("/api/coaches", {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al cargar los coaches"));
    }
  }
);

export const requestCoach = createAsyncThunk<void, string, { rejectValue: ThunkError }>(
  "coach/requestCoach",
  async (coachId, { rejectWithValue }) => {
    try {
      await apiClient<unknown>(`/api/coaches/requests`, {
        method: "POST",
        body: JSON.stringify({ id: coachId }),
      });
    } catch (error) {
      return rejectWithValue(toCoachThunkError(error, "Error al solicitar el coach"));
    }
  }
);
