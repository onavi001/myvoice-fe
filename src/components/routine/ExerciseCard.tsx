import { useEffect, useId, useState, useRef } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../../store";
import { IExercise } from "../../models/Exercise";
import Card from "../Card";
import Input from "../Input";
import Textarea from "../Textarea";
import Button from "../Button";
import VideoPlayer from "./VideoPlayer";
import ModelWorkoutModal from "../ModelWorkoutModal";
import Loader, { SmallLoader } from "../Loader";
import { PlayCircleIcon, EyeIcon } from "@heroicons/react/16/solid";
import useExerciseActions, { type ExerciseEditData } from "../../hooks/useExerciseActions";
import { formatExerciseSummary, numberFieldValue, parseRestSeconds, timerStartError } from "../../utils/exerciseFields";
import ExerciseQuickLog from "./ExerciseQuickLog";
import ExerciseSecondaryActions from "./ExerciseSecondaryActions";
import Timer from "../Timer";
import { useProgressionSuggestion } from "../../hooks/useProgressionSuggestion";
import ProgressionHint from "./ProgressionHint";
import { primeTimerAudio } from "../../utils/shortBeep";
import { TEXT_LIMITS } from "../../utils/textLimits";
import { describeExerciseForSpeech } from "../../utils/voiceCoach";

export default function ExerciseCard({
  exercise,
  routineId,
  dayId,
  exerciseId,
  onGenerateExercise,
  simple = false,
  isNext = false,
}: {
  exercise: IExercise;
  routineId: string;
  dayId: string;
  exerciseId: string;
  onGenerateExercise: (routineId: string, dayId: string, exerciseId: string) => void;
  /** Vista simple: resumen de lo que toca y, al abrir, solo peso y notas (sin videos). */
  simple?: boolean;
  /** El siguiente ejercicio pendiente del día (solo se señala en la vista simple). */
  isNext?: boolean;
}) {
  const { selectedRoutineId, routines } = useSelector((state: RootState) => state.routine);
  const [isExpanded, setIsExpanded] = useState(false);
  const [editData, setEditData] = useState<ExerciseEditData>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const baseId = useId();
  const fieldId = (name: string) => `${baseId}-${name}`;
  const [isToggling, setIsToggling] = useState(false);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [timerError, setTimerError] = useState<string | null>(null);
  const { loadingVideos, handleSave, handleToggleCompleted, handleApplyProgression, handleFetchVideos } =
    useExerciseActions();
  const [openBodyModal, setOpenBodyModal] = useState(false);
  const [musclesToShow, setMusclesToShow] = useState<string[]>([]);
  const hasFetchedVideos = useRef(false);
  const [editRoutine, setEditRoutine] = useState<boolean>(true);
  useEffect(() => {
    if (selectedRoutineId) {
      const routine = routines.find((r) => r._id.toString() === selectedRoutineId);
      setEditRoutine((routine?.couchId && routine.couchId !== routine?.userId) || false);
    }
  }, [routines, selectedRoutineId]);

  useEffect(() => {
    if (
      isExpanded &&
      !simple &&
      selectedRoutineId &&
      !hasFetchedVideos.current &&
      (!exercise.videos || exercise.videos.length === 0)
    ) {
      // Se marca antes de buscar: handleFetchVideos cambia en cada render y, si se marcara al terminar, cada render
      // intermedio lanzaría otra búsqueda (y sin sesión, un bucle sin fin).
      hasFetchedVideos.current = true;
      handleFetchVideos(exercise.name, routineId, dayId, exerciseId).catch(() => {
        // El error ya se registra en useExerciseActions; el ejercicio se queda sin videos.
      });
    }
  }, [
    isExpanded,
    simple,
    selectedRoutineId,
    exercise.name,
    exercise.videos,
    routineId,
    dayId,
    exerciseId,
    handleFetchVideos,
  ]);

  const toggleExpand = () => {
    setIsExpanded((prev) => !prev);
  };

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
      // Los errores del servidor ya los muestra la página; aquí, los de validación (no llegaron a enviarse).
      if (err instanceof Error) setSaveError(err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const onToggleCompleted = async () => {
    setIsToggling(true);
    try {
      await handleToggleCompleted(routineId, dayId, exerciseId);
    } catch (error) {
      console.error("Error toggling completed:", error);
    } finally {
      setIsToggling(false);
    }
  };

  const handleStartTimer = () => {
    const problem = timerStartError(currentExercise);
    setTimerError(problem);
    if (problem) return;
    void primeTimerAudio();
    setIsTimerActive(true);
  };

  const handleTimerComplete = () => {
    setIsTimerActive(false);
  };

  const handleTimerStop = () => {
    setIsTimerActive(false);
  };

  const currentExercise = { ...exercise, ...editData };
  // La sugerencia usa lo guardado, no lo que se está escribiendo.
  const suggestion = useProgressionSuggestion(exercise);
  const progressionHint = suggestion ? (
    <ProgressionHint
      suggestion={suggestion}
      current={{ sets: exercise.sets, reps: exercise.reps, weight: exercise.weight }}
      onApply={editRoutine ? undefined : (target) => handleApplyProgression(routineId, dayId, exerciseId, target)}
    />
  ) : null;

  const repsForTimer = currentExercise.repsUnit === "seconds" ? Number(currentExercise.reps) : NaN;
  const setDurationSeconds =
    currentExercise.repsUnit === "seconds" && Number.isFinite(repsForTimer) && repsForTimer > 0
      ? Math.floor(repsForTimer)
      : undefined;

  return (
    <>
      <Card className="overflow-hidden">
        {/* La casilla va junto al botón y no dentro: un control dentro de otro no es HTML válido y los lectores
            de pantalla no podían llegar a ella por separado. */}
        <div className="flex items-center hover:bg-[#4A4A4A] transition-colors">
          <span className="flex items-center pl-2">
            {isToggling ? (
              <Loader />
            ) : (
              <input
                type="checkbox"
                checked={currentExercise.completed || false}
                aria-label={`Marcar ${exercise.name} como hecho`}
                onChange={onToggleCompleted}
                className="accent-[#34C759]"
              />
            )}
          </span>
          <button
            type="button"
            onClick={toggleExpand}
            aria-expanded={isExpanded}
            className="flex-1 min-w-0 flex justify-between items-center p-2 text-left"
          >
            <span className="min-w-0">
              <span className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold text-white truncate">{exercise.name}</span>
                {simple && isNext && (
                  <span className="shrink-0 rounded-full bg-[#34C759] px-2 py-0.5 text-[10px] font-bold text-black">
                    Toca ahora
                  </span>
                )}
              </span>
              {simple ? (
                <span className="text-xs text-[#B0B0B0] tabular-nums block">{formatExerciseSummary(exercise)}</span>
              ) : (
                suggestion && <span className="text-[10px] text-[#888] line-clamp-1 block">{suggestion.summary}</span>
              )}
            </span>
            <span className="text-[#B0B0B0] text-xs" aria-hidden>
              {isExpanded ? "▲" : "▼"}
            </span>
          </button>
        </div>
        {isExpanded && simple && (
          <ExerciseQuickLog
            fieldId={fieldId}
            weight={currentExercise.weight}
            weightUnit={currentExercise.weightUnit}
            notes={currentExercise.notes}
            hint={progressionHint}
            onChange={handleInputChange}
            onSave={() => void onSave()}
            canSave={Object.keys(editData).length > 0}
            isSaving={isSaving}
            saveError={saveError}
          />
        )}
        {isExpanded && !simple && (
          <div className="p-3 bg-[#4A4A4A] text-xs space-y-3">
            <Button
              onClick={handleStartTimer}
              className="w-full flex items-center justify-center gap-2 bg-[#34C759] text-black rounded-xl text-sm font-semibold hover:bg-[#2ca44e] min-h-11 disabled:opacity-50 touch-manipulation"
              disabled={
                isTimerActive ||
                (currentExercise.repsUnit === "seconds" &&
                  (!Number.isFinite(Number(currentExercise.reps)) || Number(currentExercise.reps) <= 0))
              }
            >
              <span>Iniciar ejercicio</span>
              <PlayCircleIcon className="w-5 h-5 shrink-0" />
            </Button>
            {timerError && (
              <p role="alert" className="text-[#FF8A80] text-xs">
                {timerError}
              </p>
            )}

            {progressionHint}

            <div className="grid grid-cols-2 gap-2 text-left">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setOpenBodyModal(true);
                    setMusclesToShow(exercise.muscleGroup);
                  }}
                  className="flex items-center text-[#B0B0B0] font-semibold touch-manipulation"
                >
                  Músculo <EyeIcon className="w-4 h-4 ml-1 shrink-0" />
                </button>
                <p className="text-[#FFFFFF] mt-0.5 break-words">{currentExercise.muscleGroup.join(", ")}</p>
              </div>
              {currentExercise.tips?.length > 0 ? (
                <div className="min-w-0">
                  <span className="text-[#B0B0B0] font-semibold">Consejos</span>
                  <ul className="list-disc pl-3.5 text-[#FFFFFF] mt-0.5 space-y-0.5">
                    {currentExercise.tips.map((tip, index) => (
                      <li key={index} className="break-words">
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="flex items-end">
                  <p className="text-[#666] text-[10px]">Sin consejos</p>
                </div>
              )}
            </div>

            <ExerciseSecondaryActions
              routineId={routineId}
              dayId={dayId}
              exerciseId={exerciseId}
              exerciseName={currentExercise.name}
              onRegenerateExercise={() => onGenerateExercise(routineId, dayId, exerciseId)}
              regenerateExerciseDisabled={editRoutine}
            />
            {loadingVideos ? (
              <SmallLoader />
            ) : (
              <VideoPlayer exercise={exercise} routineId={routineId} dayId={dayId} exerciseId={exerciseId} />
            )}
            <div className="grid grid-cols-3 gap-1">
              <div>
                <label htmlFor={fieldId("sets")} className="text-[#B0B0B0]">
                  Series:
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
                <label htmlFor={fieldId("reps")} className="text-[#B0B0B0]">
                  Reps:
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
                <label htmlFor={fieldId("repsUnit")} className="text-[#B0B0B0]">
                  Unidad Reps:
                </label>
                <select
                  name="repsUnit"
                  id={fieldId("repsUnit")}
                  value={currentExercise.repsUnit || "count"}
                  onChange={(e) => handleInputChange("repsUnit", e.target.value)}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-white p-2 rounded-md text-xs"
                >
                  <option value="count">Unidades (U)</option>
                  <option value="seconds">Segundos (S)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <div>
                <label htmlFor={fieldId("rest")} className="text-[#B0B0B0]">
                  Descanso:
                </label>
                <Input
                  name="rest"
                  maxLength={TEXT_LIMITS.short}
                  id={fieldId("rest")}
                  value={currentExercise.rest || ""}
                  onChange={(e) => handleInputChange("rest", e.target.value)}
                />
              </div>
              <div>
                <label htmlFor={fieldId("weight")} className="text-[#B0B0B0]">
                  Peso:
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
                <label htmlFor={fieldId("weightUnit")} className="text-[#B0B0B0]">
                  Unidad:
                </label>
                <select
                  name="weightUnit"
                  id={fieldId("weightUnit")}
                  value={currentExercise.weightUnit || "kg"}
                  onChange={(e) => handleInputChange("weightUnit", e.target.value)}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-white p-2 rounded-md text-xs"
                >
                  <option value="kg">Kilos (kg)</option>
                  <option value="lb">Libras (lb)</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor={fieldId("notes")} className="text-[#B0B0B0]">
                Notas:
              </label>
              <Textarea
                name="notes"
                maxLength={TEXT_LIMITS.long}
                id={fieldId("notes")}
                value={currentExercise.notes || ""}
                onChange={(e) => handleInputChange("notes", e.target.value)}
                className="h-8 resize-none"
              />
            </div>
            {saveError && (
              <p role="alert" className="text-xs text-[#FF8A80]">
                {saveError}
              </p>
            )}
            <Button
              onClick={onSave}
              className="w-full disabled:opacity-50"
              disabled={!Object.keys(editData).length || isSaving}
            >
              {isSaving ? (
                <>
                  <Loader />
                  Guardar
                </>
              ) : (
                "Guardar"
              )}
            </Button>
          </div>
        )}
      </Card>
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
          onComplete={handleTimerComplete}
          onStop={handleTimerStop}
          isActive={isTimerActive}
        />
      )}
    </>
  );
}
