import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { fetchProgress } from "../store/progressSlice";
import {
  selectPersonalRoutines,
  selectProgressEntries,
  selectRoutineExerciseOptions,
  selectRoutineMuscleOptions,
} from "../store/selectors";

/** Lee rutinas/progreso ya cargados por useAppDataBootstrap; solo pide el progreso de nuevo al reintentar. */
export function useProgressBootstrap() {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();
  const progress = useSelector(selectProgressEntries);
  const routines = useSelector(selectPersonalRoutines);
  const exerciseOptions = useSelector(selectRoutineExerciseOptions);
  const muscleOptions = useSelector(selectRoutineMuscleOptions);
  const {
    loading: progressLoading,
    status: progressStatus,
    loadError: progressLoadError,
  } = useSelector((state: RootState) => state.progress);
  const { loading: routineLoading, status: routineStatus } = useSelector((state: RootState) => state.routine);
  const { token, loading: userLoading } = useSelector((state: RootState) => state.user);
  const retryProgressLoad = useCallback(() => {
    void dispatch(fetchProgress({ force: true }));
  }, [dispatch]);

  return {
    progress,
    progressLoading,
    routines,
    exerciseOptions,
    muscleOptions,
    routineLoading,
    userLoading,
    navigate,
    progressStatus,
    progressLoadError,
    retryProgressLoad,
    routineStatus,
    token,
  };
}
