import { createSlice, createAsyncThunk, createSelector } from "@reduxjs/toolkit";
import { IUser } from "../models/Users";
import { RootState } from ".";
import { apiClient } from "../utils/apiClient";
import { toThunkError } from "../utils/apiErrors";

export interface ThunkError {
  message: string;
  status?: number;
}

interface IAdminCoachRequest {
  _id: string;
  /** null si la cuenta se borró después de enviar la solicitud. */
  userId: IUser | null;
  message: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

interface UserManagementState {
  users: IUser[];
  requests: IAdminCoachRequest[];
  userCoachRequest: IAdminCoachRequest | null;
  loading: boolean;
  error: string | null;
}

const initialState: UserManagementState = {
  users: [],
  requests: [],
  userCoachRequest: null,
  loading: false,
  error: null,
};

export const fetchUsers = createAsyncThunk<IUser[], void, { rejectValue: ThunkError }>(
  "userManagement/fetchUsers",
  async (_, { rejectWithValue }) => {
    try {
      return await apiClient<IUser[]>("/api/admin/users", {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toThunkError(error, "Error al cargar los usuarios"));
    }
  }
);

export const updateUser = createAsyncThunk<
  IUser,
  { userId: string; updatedUser: { name: string; email: string; role: IUser["role"] } },
  { rejectValue: ThunkError }
>("userManagement/updateUser", async ({ userId, updatedUser }, { rejectWithValue }) => {
  try {
    return await apiClient<IUser>(`/api/admin/users/${userId}`, {
      method: "PUT",
      body: JSON.stringify(updatedUser),
    });
  } catch (error) {
    return rejectWithValue(toThunkError(error, "Error al actualizar el usuario"));
  }
});

export const fetchCoachRequests = createAsyncThunk<IAdminCoachRequest[], void, { rejectValue: ThunkError }>(
  "userManagement/fetchCoachRequests",
  async (_, { rejectWithValue }) => {
    try {
      return await apiClient<IAdminCoachRequest[]>("/api/admin/coach-requests", {
        method: "GET",
      });
    } catch (error) {
      return rejectWithValue(toThunkError(error, "Error al cargar las solicitudes"));
    }
  }
);

export const fetchUserCoachRequest = createAsyncThunk<IAdminCoachRequest | null, void, { rejectValue: ThunkError }>(
  "userManagement/fetchUserCoachRequest",
  async (_, { rejectWithValue }) => {
    try {
      const data = await apiClient<IAdminCoachRequest | null>("/api/admin/user", {
        method: "GET",
      });
      return data || null;
    } catch (error) {
      return rejectWithValue(toThunkError(error, "No se pudo cargar tu solicitud de coach."));
    }
  }
);

export const createCoachRequest = createAsyncThunk<
  IAdminCoachRequest,
  { message: string },
  { rejectValue: ThunkError }
>("userManagement/createCoachRequest", async ({ message }, { rejectWithValue }) => {
  try {
    return await apiClient<IAdminCoachRequest>("/api/admin/coach-requests", {
      method: "POST",
      body: JSON.stringify({ message }),
    });
  } catch (error) {
    return rejectWithValue(toThunkError(error, "No se pudo enviar la solicitud."));
  }
});

export const approveCoachRequest = createAsyncThunk<IAdminCoachRequest, string, { rejectValue: ThunkError }>(
  "userManagement/approveCoachRequest",
  async (requestId, { rejectWithValue }) => {
    try {
      return await apiClient<IAdminCoachRequest>(`/api/admin/coach-requests/${requestId}/approve`, {
        method: "POST",
      });
    } catch (error) {
      return rejectWithValue(toThunkError(error, "Error al aprobar la solicitud"));
    }
  }
);

export const rejectCoachRequest = createAsyncThunk<IAdminCoachRequest, string, { rejectValue: ThunkError }>(
  "userManagement/rejectCoachRequest",
  async (requestId, { rejectWithValue }) => {
    try {
      return await apiClient<IAdminCoachRequest>(`/api/admin/coach-requests/${requestId}/reject`, {
        method: "POST",
      });
    } catch (error) {
      return rejectWithValue(toThunkError(error, "Error al rechazar la solicitud"));
    }
  }
);

const selectUserManagementState = (state: RootState) => state.userManagement;

export const selectUsers = createSelector([selectUserManagementState], (userManagement) => userManagement.users);

export const selectCoachRequests = createSelector(
  [selectUserManagementState],
  (userManagement) => userManagement.requests
);

export const selectUserCoachRequest = createSelector(
  [selectUserManagementState],
  (userManagement) => userManagement.userCoachRequest
);

const userManagementSlice = createSlice({
  name: "userManagement",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.users = action.payload;
        state.loading = false;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "Error al cargar los usuarios";
      })
      .addCase(updateUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateUser.fulfilled, (state, action) => {
        state.users = state.users.map((user) => (user._id === action.payload._id ? action.payload : user));
        state.loading = false;
      })
      .addCase(updateUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "Error al actualizar el usuario";
      })
      .addCase(fetchCoachRequests.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCoachRequests.fulfilled, (state, action) => {
        state.requests = action.payload;
        state.loading = false;
      })
      .addCase(fetchCoachRequests.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "Error al cargar las solicitudes";
      })
      .addCase(fetchUserCoachRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchUserCoachRequest.fulfilled, (state, action) => {
        state.userCoachRequest = action.payload;
        state.loading = false;
      })
      .addCase(fetchUserCoachRequest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "No se pudo cargar tu solicitud de coach.";
      })
      .addCase(createCoachRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createCoachRequest.fulfilled, (state, action) => {
        state.userCoachRequest = action.payload;
        state.loading = false;
      })
      .addCase(createCoachRequest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "No se pudo enviar la solicitud.";
      })
      .addCase(approveCoachRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(approveCoachRequest.fulfilled, (state, action) => {
        state.requests = state.requests.map((req) => (req._id === action.payload._id ? action.payload : req));
        state.users = state.users.map((user) =>
          user._id === action.payload.userId?._id ? { ...user, role: "coach" } : user
        );
        if (state.userCoachRequest?._id === action.payload._id) {
          state.userCoachRequest = action.payload;
        }
        state.loading = false;
      })
      .addCase(approveCoachRequest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "Error al aprobar la solicitud";
      })
      .addCase(rejectCoachRequest.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(rejectCoachRequest.fulfilled, (state, action) => {
        state.requests = state.requests.filter((req) => req._id !== action.payload._id);
        if (state.userCoachRequest?._id === action.payload._id) {
          state.userCoachRequest = action.payload;
        }
        state.loading = false;
      })
      .addCase(rejectCoachRequest.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || "Error al rechazar la solicitud";
      });
  },
});

export const { clearError } = userManagementSlice.actions;
export default userManagementSlice.reducer;
