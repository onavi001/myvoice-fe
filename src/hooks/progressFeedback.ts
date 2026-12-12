import type { NavigateFunction } from "react-router-dom";
import { ThunkError } from "../store/routineSlice";

export type ProgressToast = { message: string; variant: "success" | "error" } | null;
export type SetProgressToast = (toast: ProgressToast) => void;

/** 401 lleva a login; cualquier otro error muestra `message` en el toast. */
export function reportProgressError(
  err: unknown,
  message: string,
  navigate: NavigateFunction,
  setToast: SetProgressToast
) {
  const error = err as ThunkError;
  if (error.message === "Unauthorized" && error.status === 401) navigate("/login");
  else setToast({ message, variant: "error" });
}
