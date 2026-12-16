import { useEffect, useState, useCallback, useRef, FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { updateRoutine, deleteRoutine, fetchRoutineById } from "../store/routineSlice";
import { RoutineData } from "../models/Routine";
import {
  saveErrorMessage,
  toRoutineApiDays,
  validateRoutineForm,
  type RoutineFormErrors,
} from "../utils/routineFormData";
import { useRoutineDaysEditor } from "./useRoutineDaysEditor";

export type { DayFormData } from "../utils/routineFormData";

export function useRoutineEditController() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { routineId } = useParams<{ routineId: string }>();
  const { routines, loading: routinesLoading, error: routinesError } = useSelector((state: RootState) => state.routine);
  const { token, loading: userLoading, user } = useSelector((state: RootState) => state.user);

  const initialRoutine = routines.find((r) => r._id === routineId);
  const [routineName, setRoutineName] = useState("");
  const [savingRoutine, setSavingRoutine] = useState(false);
  const [deletingRoutine, setDeletingRoutine] = useState(false);
  const [errors, setErrors] = useState<RoutineFormErrors>({});
  const [fetchingRoutine, setFetchingRoutine] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  /** La rutina no se pudo pedir (red o servidor): se avisa y se puede reintentar en vez de salir. */
  const [loadFailed, setLoadFailed] = useState(false);
  const deleteInFlightRef = useRef(false);
  const isDeletingRef = useRef(false);

  const isCoachRestricted: boolean = Boolean(
    initialRoutine?.couchId && user?._id && String(initialRoutine.userId) === String(user._id) && user.role !== "coach"
  );

  const editor = useRoutineDaysEditor({ locked: isCoachRestricted });
  const { days, setDays } = editor;

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    if (
      !initialRoutine &&
      routineId &&
      !routinesLoading &&
      !fetchingRoutine &&
      !hasFetched &&
      !loadFailed &&
      !isDeletingRef.current
    ) {
      setFetchingRoutine(true);
      dispatch(fetchRoutineById(routineId))
        .unwrap()
        .then(() => setHasFetched(true))
        .catch((err: { status?: number }) => {
          // Una rutina borrada o ajena lleva a la lista; un fallo de red o del servidor, no.
          if (err?.status === 400 || err?.status === 403 || err?.status === 404) setHasFetched(true);
          else setLoadFailed(true);
        })
        .finally(() => setFetchingRoutine(false));
    }

    if (initialRoutine) {
      setRoutineName(initialRoutine.name);
      setDays(
        initialRoutine.days.map((day) => ({
          ...day,
          isOpen: false,
          exercises: day.exercises.map((exercise) => ({
            ...exercise,
            isOpen: false,
            circuitId: exercise.circuitId || "",
          })),
        }))
      );
    }
  }, [
    token,
    initialRoutine,
    routineId,
    routinesLoading,
    fetchingRoutine,
    hasFetched,
    loadFailed,
    dispatch,
    navigate,
    setDays,
  ]);

  const retryLoad = useCallback(() => setLoadFailed(false), []);

  useEffect(() => {
    if (!initialRoutine && !routinesLoading && !fetchingRoutine && hasFetched) {
      navigate(user?.role === "coach" ? "/coach" : "/routine", { replace: true });
    }
  }, [initialRoutine, routinesLoading, fetchingRoutine, hasFetched, navigate, user?.role]);

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (isCoachRestricted) return;
      const validationErrors = validateRoutineForm(routineName, days);
      if (validationErrors) {
        setErrors(validationErrors);
        return;
      }

      setSavingRoutine(true);
      setErrors({});
      const cleanedDays = toRoutineApiDays(days);

      try {
        await dispatch(
          updateRoutine({ name: routineName.trim(), _id: routineId, days: cleanedDays } as RoutineData)
        ).unwrap();
        navigate("/routine");
      } catch (err) {
        const error = err as { message: string; status?: number };
        if (error.message === "Unauthorized" && error.status === 401) {
          navigate("/login");
        } else {
          setErrors({ routineName: saveErrorMessage("No se pudo guardar la rutina", error) });
        }
      } finally {
        setSavingRoutine(false);
      }
    },
    [isCoachRestricted, routineName, days, dispatch, routineId, navigate]
  );

  const handleDelete = useCallback(async () => {
    if (isCoachRestricted || deleteInFlightRef.current) return;
    // Borra también sus días y ejercicios: un toque por error no debe bastar.
    const name = initialRoutine?.name || routineName || "sin nombre";
    if (!window.confirm(`¿Eliminar la rutina «${name}»? Se borrarán sus días y ejercicios. No se puede deshacer.`)) {
      return;
    }
    deleteInFlightRef.current = true;
    isDeletingRef.current = true;
    setHasFetched(true);
    setDeletingRoutine(true);
    setErrors({});
    try {
      await dispatch(deleteRoutine(routineId!)).unwrap();
      navigate("/routine");
    } catch (err) {
      isDeletingRef.current = false;
      const error = err as { message: string; status?: number };
      if (error.message === "Unauthorized" && error.status === 401) {
        navigate("/login");
      } else {
        setErrors({ routineName: saveErrorMessage("No se pudo eliminar la rutina", error) });
      }
    } finally {
      setDeletingRoutine(false);
      deleteInFlightRef.current = false;
    }
  }, [isCoachRestricted, initialRoutine?.name, routineName, dispatch, routineId, navigate]);

  return {
    ...editor,
    routineId,
    routineName,
    setRoutineName,
    savingRoutine,
    deletingRoutine,
    errors,
    fetchingRoutine,
    hasFetched,
    loadFailed,
    retryLoad,
    initialRoutine,
    routinesLoading,
    routinesError,
    userLoading,
    isCoachRestricted,
    handleSubmit,
    handleDelete,
    navigate,
  };
}
