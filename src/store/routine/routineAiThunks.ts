// Generación de rutinas con IA. Devuelven un borrador: no se guarda hasta que el usuario lo confirma.
import { createAsyncThunk } from "@reduxjs/toolkit";
import type { RoutineData } from "../../models/Routine";
import { apiClient } from "../../utils/apiClient";
import type { ThunkError } from "../thunkError";
import { AI_REQUEST_TIMEOUT_MS, toRoutineThunkError } from "./routineShared";

export interface RoutineInput {
  biologicalSex: "masculino" | "femenino";
  heightCm: number;
  weightKg: number;
  sessionDurationMin: number;
  level: "principiante" | "intermedio" | "avanzado";
  goal: "fuerza" | "hipertrofia" | "resistencia";
  days: number;
  equipment: "gym" | "casa" | "pesas";
  focus?: "equilibrado" | "pierna_gluteo" | "tren_superior";
  name?: string;
  notes?: string;
}

// Generar una rutina
export const generateRoutine = createAsyncThunk<RoutineData, RoutineInput, { rejectValue: ThunkError }>(
  "routine/generateRoutine",
  async (input, { rejectWithValue }) => {
    try {
      return await apiClient<RoutineData>("/api/routines/generate", {
        method: "POST",
        body: JSON.stringify(input),
        timeoutMs: AI_REQUEST_TIMEOUT_MS,
      });
    } catch (error) {
      return rejectWithValue(toRoutineThunkError(error, "Error al generar rutina", true));
    }
  }
);

export type RoutineImportInput = {
  name?: string;
  notes?: string;
  extractedText?: string;
  images?: string[];
};

export const generateRoutineFromImport = createAsyncThunk<RoutineData, RoutineImportInput, { rejectValue: ThunkError }>(
  "routine/generateRoutineFromImport",
  async (input, { rejectWithValue }) => {
    try {
      return await apiClient<RoutineData>("/api/routines/generate-from-import", {
        method: "POST",
        body: JSON.stringify(input),
        timeoutMs: AI_REQUEST_TIMEOUT_MS,
      });
    } catch (error) {
      return rejectWithValue(toRoutineThunkError(error, "Error al importar rutina", true));
    }
  }
);
