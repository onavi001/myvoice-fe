import type { IUser } from "../../models/Users";
import type { ApiError } from "../../utils/apiClient";
import type { ThunkError } from "../thunkError";

export interface ICoachRequest {
  _id: string;
  /** Null si la cuenta del solicitante se borró. */
  userId: IUser | null;
  coachId: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
}

/** Los mensajes de coach se muestran tal como los manda el servidor. */
export const toCoachThunkError = (error: unknown, fallbackMessage: string): ThunkError => {
  const apiError = error as ApiError;
  return {
    message: apiError?.message || fallbackMessage,
    status: apiError?.status,
  };
};
