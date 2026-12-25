import { useEffect, useId, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { EyeIcon, PlayCircleIcon } from "@heroicons/react/16/solid";
import { RootState } from "../../store";
import { IExercise } from "../../models/Exercise";
import { RoutineData } from "../../models/Routine";
import Button from "../Button";
import Input from "../Input";
import Textarea from "../Textarea";
import VideoPlayer from "./VideoPlayer";
import ModelWorkoutModal from "../ModelWorkoutModal";
import Loader, { SmallLoader } from "../Loader";
import Timer from "../Timer";
import useExerciseActions, { type ExerciseEditData } from "../../hooks/useExerciseActions";
import { formatRest, numberFieldValue, parseRestSeconds, timerStartError } from "../../utils/exerciseFields";
import ExerciseSecondaryActions from "./ExerciseSecondaryActions";
import { useProgressionSuggestion } from "../../hooks/useProgressionSuggestion";
import ProgressionHint from "./ProgressionHint";
import { primeTimerAudio } from "../../utils/shortBeep";
import { TEXT_LIMITS } from "../../utils/textLimits";
import { describeExerciseForSpeech } from "../../utils/voiceCoach";

type Props = {
  exercise: IExercise;
  routineId: string;
  dayId: string;
  day: RoutineData["days"][number];
  onGenerateExercise?: (routineId: string, dayId: string, exerciseId: string) => void;
  /** Vista simple: sin datos del día, músculos, consejos, regenerar ni edición de series, reps y descanso. */
  simple?: boolean;
};

export default function ExerciseWorkoutDetail({
  exercise,
  routineId,
  dayId,
  day,
  onGenerateExercise,
  simple = false,
}: Props) {
  const exerciseId = exercise._id.toString();
  const { selectedRoutineId, routines } = useSelector((state: RootState) => state.routine);
  const { loadingVideos, handleSave, handleApplyProgression, handleFetchVideos } = useExerciseActions();
  const [editData, setEditData] = useState<ExerciseEditData>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const baseId = useId();
  const fieldId = (name: string) => `${baseId}-${name}`;
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [timerError, setTimerError] = useState<string | null>(null);
  const [openBodyModal, setOpenBodyModal] = useState(false);
  const [musclesToShow, setMusclesToShow] = useState<string[]>([]);
  const [editRoutine, setEditRoutine] = useState(false);
  const hasFetchedVideos = useRef(false);

  useEffect(() => {
    hasFetchedVideos.current = false;
    setEditData({});
    setIsTimerActive(false);
  }, [exerciseId]);

  useEffect(() => {
    if (selectedRoutineId) {
      const routine = routines.find((r) => r._id.toString() === selectedRoutineId);
      setEditRoutine(Boolean(routine?.couchId && routine.couchId !== routine?.userId));
    }
  }, [routines, selectedRoutineId]);

  useEffect(() => {
    if (!hasFetchedVideos.current && (!exercise.videos || exercise.videos.length === 0)) {
      // Se marca antes de buscar: handleFetchVideos cambia en cada render y, si se marcara al terminar, cada render
      // intermedio lanzaría otra búsqueda (y sin sesión, un bucle sin fin).
      hasFetchedVideos.current = true;
      handleFetchVideos(exercise.name, routineId, dayId, exerciseId).catch(() => {
        // El error ya se registra en useExerciseActions; el ejercicio se queda sin videos.
      });
    }
  }, [exercise.name, exercise.videos, routineId, dayId, exerciseId, handleFetchVideos]);

  const currentExercise = { ...exercise, ...editData };
  const showDayDetails = !simple;
  const warmups = day.warmupOptions ?? [];
  const dayMuscles = day.musclesWorked ?? [];
  // La pista y la prescripción muestran lo guardado, no lo que se está escribiendo.
  const suggestion = useProgressionSuggestion(exercise);

  const repsForTimer = currentExercise.repsUnit === "seconds" ? Number(currentExercise.reps) : NaN;
  const setDurationSeconds =
    currentExercise.repsUnit === "seconds" && Number.isFinite(repsForTimer) && repsForTimer > 0
      ? Math.floor(repsForTimer)
      : undefined;

  const handleInputChange = (field: keyof ExerciseEditData, value: string) => {
    setEditData((prev) => ({ ...prev, [field]: value }));
  };

  const onSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      await handleSave(routineId, dayId, exerciseId, editData);
      setEditData({});
    } catch (err) {
      // Antes el error quedaba sin capturar y no se mostraba; los del servidor los muestra el modo entrenamiento.
      if (err instanceof Error) setSaveError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartTimer = () => {
    const problem = timerStartError(currentExercise);
    setTimerError(problem);
    if (problem) return;
    void primeTimerAudio();
    setIsTimerActive(true);
  };

  const formatPrescription = () => {
    const unit = exercise.repsUnit === "seconds" ? "s" : " reps";
    const weight = exercise.weight > 0 ? ` · ${exercise.weight} ${exercise.weightUnit || "kg"}` : "";
    return `${exercise.sets} × ${exercise.reps}${unit}${weight}`;
  };

  return (
    <>
      <div className="rounded-2xl border border-[#3C3C3C] bg-[#252525] overflow-hidden">
        <div className="p-4 border-b border-[#3C3C3C]">
          <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight">{currentExercise.name}</h2>
          <p className="text-lg text-[#34C759] font-semibold tabular-nums mt-2">{formatPrescription()}</p>
          {currentExercise.rest ? (
            <p className="text-sm text-[#888] mt-1">Descanso: {formatRest(currentExercise.rest)} entre series</p>
          ) : null}
          {suggestion ? (
            <ProgressionHint
              className="mt-3"
              suggestion={suggestion}
              current={{ sets: exercise.sets, reps: exercise.reps, weight: exercise.weight }}
              onApply={
                editRoutine ? undefined : (target) => handleApplyProgression(routineId, dayId, exerciseId, target)
              }
            />
          ) : null}
          {currentExercise.completed ? (
            <p className="mt-3 text-sm font-semibold text-[#34C759]">✓ Ejercicio completado</p>
          ) : null}
        </div>

        {(day.explanation?.trim() || (showDayDetails && (warmups.length > 0 || dayMuscles.length > 0))) && (
          <div className="p-4 border-b border-[#3C3C3C] bg-[#1f1f1f] text-sm space-y-2">
            {day.explanation?.trim() ? (
              <p>
                <span className="text-[#888] font-semibold">Día: </span>
                <span className="text-[#E0E0E0]">{day.explanation}</span>
              </p>
            ) : null}
            {showDayDetails && warmups.length > 0 ? (
              <div>
                <span className="text-[#888] font-semibold block mb-1">Calentamiento del día</span>
                <ul className="list-disc pl-4 text-[#E0E0E0]">
                  {warmups.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {showDayDetails && dayMuscles.length > 0 ? (
              <p>
                <span className="text-[#888] font-semibold">Músculos del día: </span>
                {dayMuscles.join(", ")}
              </p>
            ) : null}
          </div>
        )}

        <div className="p-4 space-y-4 text-sm">
          <Button
            onClick={handleStartTimer}
            className="w-full flex items-center justify-center gap-2 bg-[#34C759] text-black min-h-12 rounded-xl font-semibold hover:bg-[#2ca44e] disabled:opacity-50"
            disabled={
              isTimerActive ||
              (currentExercise.repsUnit === "seconds" &&
                (!Number.isFinite(Number(currentExercise.reps)) || Number(currentExercise.reps) <= 0))
            }
          >
            <PlayCircleIcon className="w-5 h-5" />
            Iniciar ejercicio
          </Button>
          {timerError && (
            <p role="alert" className="text-[#FF8A80] text-sm">
              {timerError}
            </p>
          )}

          {!simple && (
            <>
              <div className="grid grid-cols-2 gap-3 text-left">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenBodyModal(true);
                      setMusclesToShow(currentExercise.muscleGroup ?? []);
                    }}
                    className="flex items-center text-[#B0B0B0] font-semibold mb-1 touch-manipulation"
                  >
                    Músculo <EyeIcon className="w-4 h-4 ml-1 shrink-0" />
                  </button>
                  <p className="text-[#FFFFFF] break-words">
                    {(currentExercise.muscleGroup ?? []).length > 0 ? currentExercise.muscleGroup.join(", ") : "—"}
                  </p>
                </div>

                {currentExercise.tips && currentExercise.tips.length > 0 ? (
                  <div className="min-w-0">
                    <span className="text-[#B0B0B0] font-semibold">Consejos</span>
                    <ul className="list-disc pl-4 text-[#FFFFFF] mt-1 space-y-1">
                      {currentExercise.tips.map((tip, i) => (
                        <li key={i} className="break-words">
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="flex items-end">
                    <p className="text-[#666] text-xs">Sin consejos</p>
                  </div>
                )}
              </div>

              {onGenerateExercise ? (
                <ExerciseSecondaryActions
                  routineId={routineId}
                  dayId={dayId}
                  exerciseId={exerciseId}
                  exerciseName={currentExercise.name}
                  onRegenerateExercise={() => onGenerateExercise(routineId, dayId, exerciseId)}
                  regenerateExerciseDisabled={editRoutine}
                />
              ) : null}
            </>
          )}
          {loadingVideos ? (
            <SmallLoader classNameLoader="py-6" />
          ) : (
            <VideoPlayer exercise={exercise} routineId={routineId} dayId={dayId} exerciseId={exerciseId} />
          )}

          {!simple && (
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor={fieldId("sets")} className="text-[#B0B0B0] text-xs block mb-1">
                  Series
                </label>
                <Input
                  name="sets"
                  id={fieldId("sets")}
                  type="number"
                  value={numberFieldValue(currentExercise.sets)}
                  onChange={(e) => handleInputChange("sets", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor={fieldId("reps")} className="text-[#B0B0B0] text-xs block mb-1">
                  Reps
                </label>
                <Input
                  name="reps"
                  id={fieldId("reps")}
                  type="number"
                  value={numberFieldValue(currentExercise.reps)}
                  onChange={(e) => handleInputChange("reps", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor={fieldId("repsUnit")} className="text-[#B0B0B0] text-xs block mb-1">
                  Unidad reps
                </label>
                <select
                  name="repsUnit"
                  id={fieldId("repsUnit")}
                  value={currentExercise.repsUnit || "count"}
                  onChange={(e) => handleInputChange("repsUnit", e.target.value)}
                  className="w-full min-h-11 bg-[#2D2D2D] border border-[#4A4A4A] text-white p-2 rounded-xl text-sm"
                >
                  <option value="count">Unidades (U)</option>
                  <option value="seconds">Segundos (S)</option>
                </select>
              </div>
            </div>
          )}

          <div className={`grid ${simple ? "grid-cols-2" : "grid-cols-3"} gap-2`}>
            {!simple && (
              <div>
                <label htmlFor={fieldId("rest")} className="text-[#B0B0B0] text-xs block mb-1">
                  Descanso
                </label>
                <Input
                  name="rest"
                  maxLength={TEXT_LIMITS.short}
                  id={fieldId("rest")}
                  value={currentExercise.rest ?? ""}
                  onChange={(e) => handleInputChange("rest", e.target.value)}
                />
              </div>
            )}
            <div>
              <label htmlFor={fieldId("weight")} className="text-[#B0B0B0] text-xs block mb-1">
                Peso
              </label>
              <Input
                name="weight"
                id={fieldId("weight")}
                type="number"
                value={numberFieldValue(currentExercise.weight)}
                onChange={(e) => handleInputChange("weight", e.target.value)}
              />
            </div>
            <div>
              <label htmlFor={fieldId("weightUnit")} className="text-[#B0B0B0] text-xs block mb-1">
                Unidad peso
              </label>
              <select
                name="weightUnit"
                id={fieldId("weightUnit")}
                value={currentExercise.weightUnit || "kg"}
                onChange={(e) => handleInputChange("weightUnit", e.target.value)}
                className="w-full min-h-11 bg-[#2D2D2D] border border-[#4A4A4A] text-white p-2 rounded-xl text-sm"
              >
                <option value="kg">Kilos (kg)</option>
                <option value="lb">Libras (lb)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor={fieldId("notes")} className="text-[#B0B0B0] text-xs block mb-1">
              Notas
            </label>
            <Textarea
              name="notes"
              maxLength={TEXT_LIMITS.long}
              id={fieldId("notes")}
              value={currentExercise.notes ?? ""}
              onChange={(e) => handleInputChange("notes", e.target.value)}
              className="min-h-[4.5rem] resize-y text-base"
            />
          </div>

          {saveError && (
            <p role="alert" className="text-sm text-[#FF8A80]">
              {saveError}
            </p>
          )}
          <Button
            onClick={() => void onSave()}
            className="w-full min-h-12 rounded-xl disabled:opacity-50"
            disabled={!Object.keys(editData).length || isSaving}
          >
            {isSaving ? (
              <>
                <Loader />
                Guardar cambios
              </>
            ) : (
              "Guardar cambios"
            )}
          </Button>
        </div>
      </div>

      {openBodyModal && (
        <ModelWorkoutModal
          musclesToShow={musclesToShow}
          isOpen={openBodyModal}
          onClose={() => setOpenBodyModal(false)}
        />
      )}

      {isTimerActive && (
        <Timer
          sets={Number(currentExercise.sets)}
          restTime={parseRestSeconds(currentExercise.rest) ?? 0}
          setDurationSeconds={setDurationSeconds}
          announcement={describeExerciseForSpeech(currentExercise)}
          isActive={isTimerActive}
          onComplete={() => setIsTimerActive(false)}
          onStop={() => setIsTimerActive(false)}
        />
      )}
    </>
  );
}
