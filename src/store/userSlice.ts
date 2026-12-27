import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { IUser } from "../models/Users";
import { apiClient, ApiError } from "../utils/apiClient";
import { normalizeApiErrorMessage, toThunkError } from "../utils/apiErrors";
import { readAuthToken } from "../utils/tokenStorage";
import { isTransientError } from "../utils/networkError";
import { readOfflineUser, saveOfflineUser } from "../utils/offlineCache";
import type { RootState } from "./index";

const USER_CACHE_KEY = "mv_user_session";
export const VERIFY_RATE_LIMIT = "RATE_LIMIT";
/** No se pudo verificar (sin red, servidor lento o caído): se sigue con la sesión y el usuario guardados. */
export const VERIFY_UNAVAILABLE = "UNAVAILABLE";

export const readCachedUser = (): IUser | null => {
  try {
    const raw = sessionStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as IUser) : null;
  } catch {
    return null;
  }
};

export const persistUserCache = (user: IUser | null) => {
  // Copia reducida en localStorage: la de sesión se pierde al cerrar la app y sin red no se puede volver a pedir.
  saveOfflineUser(user);
  if (!user) {
    sessionStorage.removeItem(USER_CACHE_KEY);
    return;
  }
  sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
};

/** `token` solo viene cuando el backend renovó la sesión (por expirar o token legacy). */
type VerifyResult = { user: IUser; token?: string };

let verifyInFlight: Promise<VerifyResult> | null = null;
let lastVerifyStartedAt = 0;
const VERIFY_DEBOUNCE_MS = 15_000;

export interface ProfileUpdateData {
  username: string;
  email: string;
  password?: string;
  oldPassword?: string;
  bio?: string;
  goals?: string;
  notes?: string;
}
interface UserState {
  user: IUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;
}

interface ThunkError {
  message: string;
  status?: number;
}

const initialState: UserState = {
  user: readCachedUser(),
  token: readAuthToken(),
  loading: false,
  error: null,
};

export const registerUser = createAsyncThunk<
  unknown,
  { username: string; email: string; password: string },
  { rejectValue: string }
>(
  "user/registerUser",
  async ({ username, email, password }: { username: string; email: string; password: string }, { rejectWithValue }) => {
    try {
      return await apiClient<unknown>("/api/users", {
        method: "POST",
        body: JSON.stringify({ username, email, password }),
      });
    } catch (error) {
      return rejectWithValue(normalizeApiErrorMessage(error, "Error al registrar usuario"));
    }
  }
);

export const loginUser = createAsyncThunk<
  { user: IUser; token: string },
  { email: string; password: string },
  { rejectValue: string }
>("user/loginUser", async ({ email, password }: { email: string; password: string }, { rejectWithValue }) => {
  try {
    const data = await apiClient<{ token: string; user: IUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    return { user: data.user, token: data.token };
  } catch (error) {
    return rejectWithValue(normalizeApiErrorMessage(error, "Error al iniciar sesión"));
  }
});

/** Entrar o registrarse con Google: el backend verifica el ID token y crea la cuenta si no existe. */
export const loginWithGoogle = createAsyncThunk<
  { user: IUser; token: string; created: boolean },
  { idToken: string },
  { rejectValue: string }
>("user/loginWithGoogle", async ({ idToken }, { rejectWithValue }) => {
  try {
    return await apiClient<{ token: string; user: IUser; created: boolean }>("/api/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    });
  } catch (error) {
    return rejectWithValue(normalizeApiErrorMessage(error, "No se pudo entrar con Google"));
  }
});

export const verifyUser = createAsyncThunk<VerifyResult, void, { rejectValue: string; state: RootState }>(
  "user/verifyUser",
  async (_, { rejectWithValue, dispatch, getState }) => {
    const token = readAuthToken();
    if (!token) return rejectWithValue("No token found");

    const runVerify = () =>
      apiClient<VerifyResult>("/api/auth/verify", {
        method: "GET",
      });

    lastVerifyStartedAt = Date.now();

    if (!verifyInFlight) {
      verifyInFlight = runVerify().finally(() => {
        verifyInFlight = null;
      });
    }

    try {
      const result = await verifyInFlight;
      return result;
    } catch (error) {
      const apiError = error as ApiError;
      if (isTransientError(error)) {
        // Sin poder verificar, mantenemos la sesión con el usuario cacheado: cerrarla obligaría a entrar de nuevo
        // con red y borraría lo guardado sin conexión.
        const cached = readCachedUser() ?? readOfflineUser();
        if (cached && !getState().user.user) dispatch(userSlice.actions.restoreUser(cached));
        return rejectWithValue(apiError.status === 429 ? VERIFY_RATE_LIMIT : VERIFY_UNAVAILABLE);
      }
      return rejectWithValue(apiError?.message || "Error al verificar sesión");
    }
  },
  {
    condition: (_, { getState }) => {
      if (!readAuthToken()) return false;
      if (verifyInFlight) return false;
      if (Date.now() - lastVerifyStartedAt < VERIFY_DEBOUNCE_MS) return false;
      if (getState().user.loading) return false;
      return true;
    },
  }
);

/** Al cambiar la contraseña el servidor cierra las demás sesiones y devuelve un token nuevo para esta. */
export type ProfileUpdateResult = { user: IUser; token?: string };

export const updateProfile = createAsyncThunk<ProfileUpdateResult, ProfileUpdateData, { rejectValue: ThunkError }>(
  "user/updateProfile",
  async (userData, { rejectWithValue }) => {
    try {
      const { token, ...user } = await apiClient<IUser & { token?: string }>(`/api/profile`, {
        method: "PUT",
        body: JSON.stringify(userData),
      });
      return { user: user as IUser, token };
    } catch (error) {
      return rejectWithValue(toThunkError(error, "Error al actualizar perfil"));
    }
  }
);

/**
 * Borra la cuenta en el servidor (pide la contraseña actual). Al terminar, quien llama cierra la sesión con
 * `logout`, que limpia el token y los datos de la cuenta guardados en el dispositivo.
 */
/** Confirmar el borrado: la contraseña, o un ID token de Google (cuentas creadas con Google). */
export type DeleteAccountConfirmation = { password: string } | { googleIdToken: string };

export const deleteAccount = createAsyncThunk<void, DeleteAccountConfirmation, { rejectValue: ThunkError }>(
  "user/deleteAccount",
  async (confirmation, { rejectWithValue }) => {
    try {
      await apiClient("/api/profile", { method: "DELETE", body: JSON.stringify(confirmation) });
    } catch (error) {
      return rejectWithValue(toThunkError(error, "No se pudo eliminar la cuenta"));
    }
  }
);

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<{ user: IUser; token: string } | null>) {
      if (action.payload) {
        state.user = action.payload.user;
        state.token = action.payload.token;
      } else {
        state.user = null;
        state.token = null;
      }
    },
    logout(state) {
      state.user = null;
      state.token = null;
    },
    restoreUser(state, action: PayloadAction<IUser>) {
      state.user = action.payload;
    },
    clearUserCoachLink(state) {
      if (!state.user) return;
      state.user = { ...state.user, coachId: undefined };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(updateProfile.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.loading = false;
        state.user = { ...state.user, ...action.payload.user } as IUser;
        if (action.payload.token) state.token = action.payload.token;
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as ThunkError | undefined)?.message || "Error al actualizar el perfil";
      })
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action: PayloadAction<{ user: IUser; token: string }>) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(loginWithGoogle.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginWithGoogle.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
      })
      .addCase(loginWithGoogle.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? "No se pudo entrar con Google";
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(verifyUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(verifyUser.fulfilled, (state, action: PayloadAction<VerifyResult>) => {
        state.loading = false;
        state.user = action.payload.user;
        if (action.payload.token) state.token = action.payload.token;
      })
      .addCase(verifyUser.rejected, (state, action) => {
        state.loading = false;
        if (action.payload === VERIFY_RATE_LIMIT || action.payload === VERIFY_UNAVAILABLE) {
          state.error = null;
          return;
        }
        if (action.payload === "No token found") {
          state.user = null;
          state.token = null;
          return;
        }
        state.user = null;
        state.token = null;
        state.error = action.payload as string;
      });
  },
});

export const { setUser, logout, clearUserCoachLink } = userSlice.actions;
export default userSlice.reducer;
