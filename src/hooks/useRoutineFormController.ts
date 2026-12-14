import { useCallback, useState, type FormEvent } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import type { AppDispatch } from "../store";
import { createRoutine, type ThunkError } from "../store/routineSlice";
import type { IRoutine } from "../models/Routine";
import {
  createEmptyDay,
  toRoutineApiDays,
  validateRoutineForm,
  type RoutineFormErrors,
  saveErrorMessage,
} from "../utils/routineFormData";
import { useRoutineDaysEditor } from "./useRoutineDaysEditor";

/** Estado y acciones de la pantalla "Crear Nueva Rutina". */
export function useRoutineFormController() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [routineName, setRoutineName] = useState("");
  const [creatingRoutine, setCreatingRoutine] = useState(false);
  const [errors, setErrors] = useState<RoutineFormErrors>({});
  const editor = useRoutineDaysEditor({ initialDays: [createEmptyDay(1)] });
  const { days } = editor;

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const validationErrors = validateRoutineForm(routineName, days);
      if (validationErrors) {
        setErrors(validationErrors);
        return;
      }

      setCreatingRoutine(true);
      setErrors({});
      try {
        await dispatch(createRoutine({ name: routineName.trim(), days: toRoutineApiDays(days) } as IRoutine)).unwrap();
        navigate("/routine");
      } catch (err) {
        const error = err as ThunkError;
        if (error.message === "Unauthorized" && error.status === 401) {
          navigate("/login");
        } else {
          setErrors({ routineName: saveErrorMessage("No se pudo crear la rutina", error) });
        }
      } finally {
        setCreatingRoutine(false);
      }
    },
    [dispatch, navigate, routineName, days]
  );

  return {
    ...editor,
    routineName,
    setRoutineName,
    creatingRoutine,
    errors,
    handleSubmit,
    navigate,
  };
}
