/**
 * Hook personalizado para manejar acciones sobre ejercicios:
 * - Guardar cambios
 * - Marcar ejercicios como completados
 * - Obtener videos relacionados
 *
 * Devuelve funciones para manipular ejercicios y estado de carga.
 */
import { useDispatch, useSelector, useStore } from "react-redux";
import { AppDispatch, RootState } from "../store";
import { updateExercise, setExerciseVideos, updateExerciseCompleted, setRoutineError } from "../store/routineSlice";
import { addProgress } from "../store/progressSlice";
import { ThunkError } from "../store/routineSlice";
import { IExercise } from "../models/Exercise";
import { fetchVideos } from "../utils/fetchVideos";
import { apiClient, ApiError } from "../utils/apiClient";
import { normalizeApiErrorMessage } from "../utils/apiErrors";
import { calculateDayProgress, isDayFullyComplete } from "../utils/calculateProgress";
import { usePersonalRecordNotify, useRoutineDayCompleteNotify } from "../contexts/RoutineDayCompleteContext";
import { detectPersonalRecord, type ProgressionTarget } from "../utils/exerciseHistory";
import { SESSION_COMPLETE_THRESHOLD, updatePlanStreakOnSessionComplete } from "../utils/planStreak";
import { AI_QUOTA_EXCEEDED, canUseFeature, markFeatureExhausted, recordFeatureUsage } from "../utils/freemium";
import { useState } from "react";
import { parseRestSeconds } from "../utils/exerciseFields";
import { useNavigate } from "react-router-dom";

/** Cambios de un ejercicio en edición: los campos numéricos llevan el texto tal como se escribe. */
export type ExerciseEditData = Omit<Partial<IExercise>, "sets" | "reps" | "weight"> & {
  sets?: number | string;
  reps?: number | string;
  weight?: number | string;
};

const isBlank = (value: unknown) => typeof value === "string" && value.trim() === "";

export default function useExerciseActions() {
  const notifyDayComplete = useRoutineDayCompleteNotify();
  const notifyPersonalRecord = usePersonalRecordNotify();
  const dispatch = useDispatch<AppDispatch>();
  const store = useStore<RootState>();
  const navigate = useNavigate();
  const { routines, selectedRoutineId } = useSelector((state: RootState) => state.routine);
  const { user, token } = useSelector((state: RootState) => state.user);

  const [loadingVideos, setLoadingVideos] = useState(false);

  const handleSave = async (routineId: string, dayId: string, exerciseId: string, editData: ExerciseEditData) => {
    if (!user || !selectedRoutineId) return;
    const routine = routines.find((r) => r._id === routineId);
    if (!routine) return;
    const day = routine.days.find((d) => d._id === dayId);
    if (!day) return;
    const currentExercise = day.exercises.find((e) => e._id === exerciseId);
    if (!currentExercise) return;

    // Los campos llegan como texto o número según el formulario; el servidor exige series y reps enteras, peso
    // numérico y descanso en texto. Antes el peso o el descanso de la tarjeta se mandaban con el tipo equivocado
    // y el servidor rechazaba el cambio.
    if (isBlank(editData.sets)) throw new Error("Indica cuántas series haces");
    if (isBlank(editData.reps)) throw new Error("Indica cuántas repeticiones haces");
    const sets = Number(editData.sets ?? currentExercise.sets);
    const reps = Number(editData.reps ?? currentExercise.reps);
    const weight = isBlank(editData.weight) ? 0 : Number(editData.weight ?? currentExercise.weight ?? 0);

    // El descanso se guarda en segundos ("90"). Solo se valida si se editó: un descanso antiguo como
    // "1-2 min" no debe impedir guardar el peso.
    let rest = String(currentExercise.rest ?? "");
    if (editData.rest !== undefined) {
      const restSeconds = parseRestSeconds(editData.rest);
      if (!isBlank(editData.rest) && restSeconds === null) {
        throw new Error("El descanso debe ser en segundos o minutos (por ejemplo 90 o 1:30)");
      }
      rest = restSeconds === null ? "" : String(restSeconds);
    }

    if (!Number.isFinite(sets) || sets < 0) throw new Error("Las series no pueden ser negativas");
    if (!Number.isInteger(sets)) throw new Error("Las series deben ser un número entero");
    if (!Number.isFinite(reps) || reps < 0) throw new Error("Las repeticiones no pueden ser negativas");
    if (!Number.isInteger(reps)) throw new Error("Las repeticiones deben ser un número entero");
    if (!Number.isFinite(weight) || weight < 0) throw new Error("El peso no puede ser negativo");

    try {
      await dispatch(
        updateExercise({
          routineId,
          dayId,
          exerciseId,
          exerciseData: {
            sets,
            reps,
            repsUnit: editData.repsUnit ?? currentExercise.repsUnit,
            rest,
            weightUnit: editData.weightUnit ?? currentExercise.weightUnit,
            weight,
            notes: editData.notes ?? currentExercise.notes,
          },
        })
      ).unwrap();

      const validProgress = Object.keys(editData).filter((key) => key !== "rest");
      if (validProgress.length > 0) {
        const progressResult = await dispatch(
          addProgress({
            sets,
            reps,
            repsUnit: editData.repsUnit ?? currentExercise.repsUnit,
            weightUnit: editData.weightUnit ?? currentExercise.weightUnit,
            weight,
            notes: editData.notes ?? currentExercise.notes ?? "",
            date: new Date(),
            completed: true,
            routineId: routineId,
            dayId: day._id,
            exerciseId: currentExercise._id,
            routineName: routine.name,
            dayName: day.dayName,
            exerciseName: currentExercise.name,
          })
        );
        if (addProgress.rejected.match(progressResult)) {
          // Los cambios ya están guardados; solo falta la entrada del historial. Volver a guardar la crea.
          const status = progressResult.payload?.status;
          if (status === 401) navigate("/login");
          const message = "Se guardaron los cambios, pero no se pudo registrar el progreso. Vuelve a guardar.";
          dispatch(setRoutineError(message));
          throw { message, status } satisfies ThunkError;
        }
      }
    } catch (err) {
      const error = err as ThunkError;
      if (error.message === "Unauthorized" && error.status === 401) navigate("/login");
      throw err;
    }
  };

  const handleToggleCompleted = async (routineId: string, dayId: string, exerciseId: string) => {
    if (!selectedRoutineId) return;
    const routine = routines.find((r) => r._id === routineId);
    if (!routine) return;
    const day = routine.days.find((d) => d._id === dayId);
    if (!day) return;
    const currentExercise = day.exercises.find((e) => e._id === exerciseId);
    if (!currentExercise) return;

    const markingComplete = !currentExercise.completed;
    const totalExercises = day.exercises.length;
    const completedBefore = day.exercises.filter((e) => e.completed).length;

    try {
      await dispatch(
        updateExerciseCompleted({ routineId, dayId, exerciseId, completed: !currentExercise.completed })
      ).unwrap();

      if (markingComplete) {
        const entry = {
          sets: currentExercise.sets,
          reps: currentExercise.reps,
          repsUnit: currentExercise.repsUnit,
          weightUnit: currentExercise.weightUnit,
          weight: currentExercise.weight,
          completed: true,
          notes: currentExercise.notes || "",
          routineId: routineId,
          routineName: routine.name,
          dayId: day._id,
          dayName: day.dayName,
          exerciseId: currentExercise._id,
          exerciseName: currentExercise.name,
          date: new Date(),
        };
        // Se compara con el historial anterior a esta entrada.
        const record = detectPersonalRecord(store.getState().progress.progress, entry);
        const progressResult = await dispatch(addProgress(entry));
        if (addProgress.rejected.match(progressResult)) {
          // Sin la entrada de progreso, el ejercicio marcado no contaría en el historial y volver a tocarlo lo
          // desmarcaría. Se deshace la marca para que el usuario pueda reintentar.
          await dispatch(updateExerciseCompleted({ routineId, dayId, exerciseId, completed: false }));
          const status = progressResult.payload?.status;
          if (status === 401) navigate("/login");
          const message = "No se pudo guardar tu progreso. Vuelve a marcar el ejercicio como hecho.";
          // La página de rutina y el modo entrenamiento muestran este aviso.
          dispatch(setRoutineError(message));
          throw { message, status } satisfies ThunkError;
        }

        if (record) notifyPersonalRecord?.(record);

        const freshRoutine = store.getState().routine.routines.find((r) => r._id.toString() === routineId);
        const freshDay = freshRoutine?.days.find((d) => d._id.toString() === dayId);
        if (freshDay && isDayFullyComplete(freshDay) && completedBefore === totalExercises - 1) {
          notifyDayComplete?.({
            dayName: freshDay.dayName,
            exerciseCount: totalExercises,
          });
        }
        if (freshRoutine && freshDay && calculateDayProgress(freshDay) >= SESSION_COMPLETE_THRESHOLD) {
          updatePlanStreakOnSessionComplete(freshRoutine, dayId);
        }
      }
    } catch (err) {
      const error = err as ThunkError;
      if (error.message === "Unauthorized" && error.status === 401) navigate("/login");
      throw err;
    }
  };

  /** Aplica la meta sugerida al ejercicio. No crea una entrada de progreso: aún no se ha entrenado. */
  const handleApplyProgression = async (
    routineId: string,
    dayId: string,
    exerciseId: string,
    target: ProgressionTarget
  ) => {
    try {
      await dispatch(
        updateExercise({
          routineId,
          dayId,
          exerciseId,
          exerciseData: { sets: target.sets, reps: target.reps, weight: target.weight },
        })
      ).unwrap();
    } catch (err) {
      const error = err as ThunkError;
      if (error.status === 401) navigate("/login");
      throw err;
    }
  };

  const handleNewExercise = async (routineId: string, dayId: string, exerciseId: string) => {
    if (!user || !selectedRoutineId) return null;
    const routine = routines.find((r) => r._id === routineId);
    if (!routine) return null;
    const day = routine.days.find((d) => d._id === dayId);
    if (!day) return null;
    const exercise = day.exercises.find((e) => e._id === exerciseId);
    if (!exercise) return null;

    if (!canUseFeature("aiRegenerateExercise")) {
      throw {
        message: "Límite mensual de regeneración con IA alcanzado.",
        status: 402,
      } satisfies ThunkError;
    }

    try {
      const result = await apiClient<Partial<IExercise>[]>("/api/exercises/generate", {
        method: "POST",
        body: JSON.stringify({
          exerciseToChangeId: exerciseId,
          dayExercises: day.exercises.map((ex) => ({
            _id: ex._id,
            name: ex.name,
            muscleGroup: ex.muscleGroup,
            sets: ex.sets,
            reps: ex.reps,
          })),
        }),
        timeoutMs: 60_000,
      });
      recordFeatureUsage("aiRegenerateExercise");
      return result;
    } catch (err) {
      const error = err as ApiError;
      if (error.status === 401) navigate("/login");
      if (error.code === AI_QUOTA_EXCEEDED) markFeatureExhausted("aiRegenerateExercise");
      throw {
        message: normalizeApiErrorMessage(err, "Error al generar alternativas", { aiLongRunning: true }),
        status: error.status,
      } satisfies ThunkError;
    }
  };

  const handleSelectExercise = async (
    routineId: string,
    dayId: string,
    exerciseIdToReplace: string,
    selectedExercise: Partial<IExercise & { videoUrl?: string }>
  ) => {
    if (!user || !selectedRoutineId) return;
    const routine = routines.find((r) => r._id === routineId);
    if (!routine) return;
    const day = routine.days.find((d) => d._id === dayId);
    if (!day) return;
    const exercise = day.exercises.find((e) => e._id === exerciseIdToReplace);
    if (!exercise) return;

    try {
      await dispatch(
        updateExercise({
          routineId,
          dayId,
          exerciseId: exerciseIdToReplace,
          exerciseData: {
            name: selectedExercise.name ?? exercise.name,
            sets: selectedExercise.sets ?? exercise.sets,
            reps: selectedExercise.reps ?? exercise.reps,
            repsUnit: selectedExercise.repsUnit ?? exercise.repsUnit,
            weightUnit: selectedExercise.weightUnit ?? exercise.weightUnit,
            weight: selectedExercise.weight ?? exercise.weight,
            rest: selectedExercise.rest ?? exercise.rest,
            tips: selectedExercise.tips ?? exercise.tips,
            muscleGroup: selectedExercise.muscleGroup ?? exercise.muscleGroup,
            // Es otro ejercicio: las notas y la marca de hecho eran del anterior.
            notes: "",
            completed: false,
            videos: [],
          },
        })
      ).unwrap();
    } catch (err) {
      const error = err as ThunkError;
      if (error.message === "Unauthorized" && error.status === 401) navigate("/login");
      throw err;
    }
  };

  const handleFetchVideos = async (exerciseName: string, routineId: string, dayId: string, exerciseId: string) => {
    const routine = routines.find((r) => r._id === routineId);
    if (!routine) return;
    const day = routine.days.find((d) => d._id === dayId);
    if (!day) return;
    const exercise = day.exercises.find((e) => e._id === exerciseId);
    if (!exercise || exercise.videos?.length > 0) return;

    setLoadingVideos(true);
    try {
      if (!token) {
        navigate("/login");
        return;
      }
      const videos = await fetchVideos(exerciseName);
      // Sin resultados no hay nada que guardar: se volverá a buscar la próxima vez que se abra el ejercicio.
      if (videos.length === 0) return;
      await dispatch(
        setExerciseVideos({
          routineId,
          dayId,
          exerciseId,
          videos,
        })
      ).unwrap();
    } catch (err) {
      const error = err as ThunkError;
      console.error("Error fetching videos:", error);
      if (error.message === "Unauthorized" && error.status === 401) {
        navigate("/login");
      }
      throw err;
    } finally {
      setLoadingVideos(false);
    }
  };

  const handleRegenerateVideos = async (searchQuery: string, routineId: string, dayId: string, exerciseId: string) => {
    if (!token) {
      navigate("/login");
      return;
    }

    const query = searchQuery.trim();
    if (!query) {
      throw { message: "Escribe un término de búsqueda.", status: undefined } as ThunkError;
    }

    const videos = await fetchVideos(query);
    if (videos.length === 0) {
      throw {
        message: `No se encontraron videos para "${query}". Prueba otro nombre o más específico.`,
        status: undefined,
      } as ThunkError;
    }

    await dispatch(
      setExerciseVideos({
        routineId,
        dayId,
        exerciseId,
        videos: videos.map((v) => ({ url: v.url, isCurrent: v.isCurrent })),
      })
    ).unwrap();
  };

  return {
    loadingVideos,
    handleSave,
    handleToggleCompleted,
    handleApplyProgression,
    handleNewExercise,
    handleSelectExercise,
    handleFetchVideos,
    handleRegenerateVideos,
  };
}
