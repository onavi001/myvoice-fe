import type { IUser } from "../../models/Users";
import { normalizeApiErrorMessage } from "../../utils/apiErrors";
import type { ThunkError } from "../thunkError";

export interface ICoachRequest {
  _id: string;
  /** Null si la cuenta del solicitante se borró. */
  userId: IUser | null;
  coachId: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
}

/** Los mensajes del servidor se muestran tal cual; sin conexión o con timeout, un aviso en español. */
export const toCoachThunkError = (error: unknown, fallbackMessage: string): ThunkError => ({
  message: normalizeApiErrorMessage(error, fallbackMessage),
  status: (error as { status?: number } | null)?.status,
});
