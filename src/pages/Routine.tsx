import RoutineSelector from "../components/routine/RoutineSelector";
import CoachRoutineMessage from "../components/routine/CoachRoutineMessage";
import ExerciseList from "../components/routine/ExerciseList";
import GenerateExerciseModal from "../components/routine/GenerateExerciseModal";
import Loader, { FuturisticLoader } from "../components/Loader";
import RoutineEmpty from "../components/routine/RoutineEmpty";
import RoutineProgressSummary from "../components/routine/RoutineProgressSummary";
import RoutineExportActions from "../components/routine/RoutineExportActions";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import type { AppDispatch, RootState } from "../store";
import { clearRoutineError, fetchRoutines } from "../store/routineSlice";
import Button from "../components/Button";
import { useRoutinePageController } from "../hooks/useRoutinePageController";
import TodayWorkoutBanner from "../components/routine/TodayWorkoutBanner";
import StarterLevelUp from "../components/routine/StarterLevelUp";
import ChallengeCard from "../components/routine/ChallengeCard";
import AdjustSessionCard from "../components/routine/AdjustSessionCard";
import WorkoutMode from "../components/routine/WorkoutMode";
import FirstWorkoutCard from "../components/routine/FirstWorkoutCard";
import ShareRoutineCard from "../components/routine/ShareRoutineCard";
import FreemiumGateModal from "../components/FreemiumGateModal";
import { canUseFeature, UsageFeature } from "../utils/freemium";
import WebAdBanner from "../components/ads/WebAdBanner";
import { isWebPlatform } from "../utils/platform";
import { RoutineDayCompleteProvider } from "../contexts/RoutineDayCompleteProvider";
import RoutineViewToggle from "../components/routine/RoutineViewToggle";
import { useRoutineViewMode } from "../hooks/useRoutineViewMode";

export default function RoutinePage() {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const [workoutModeOpen, setWorkoutModeOpen] = useState(false);
  const location = useLocation();
  const currentUserId = useSelector((state: RootState) => state.user.user?._id);
  // Al guardar la primera rutina (probar antes de registrarse) se invita a empezar el Día 1.
  const [showFirstWorkout, setShowFirstWorkout] = useState(
    () => (location.state as { firstWorkout?: boolean } | null)?.firstWorkout === true
  );
  const [freemiumFeature, setFreemiumFeature] = useState<UsageFeature | null>(null);
  const { mode: viewMode, setMode: setViewMode, simple } = useRoutineViewMode();
  const {
    userLoading,
    routinesLoading,
    routinesError,
    routines,
    loading,
    error,
    selectedRoutine,
    selectedDay,
    selectedDayId,
    setSelectedDay,
    setSelectedDayId,
    isModalOpen,
    setIsModalOpen,
    generatedExercises,
    loadingGenerate,
    generateError,
    setGenerateError,
    onGenerateExercise,
    onSelectGeneratedExercise,
    exerciseToReplaceId,
  } = useRoutinePageController();

  const actionError = routinesError || error;

  // Se quita también del historial: volver atrás o recargar no la vuelve a mostrar.
  const dismissFirstWorkout = () => {
    setShowFirstWorkout(false);
    navigate(location.pathname, { replace: true, state: null });
  };

  // Solo sin rutinas cargadas el error ocupa la página. Si falla una acción (marcar un ejercicio, guardar sus
  // videos…), la rutina sigue a la vista con un aviso: antes la página entera quedaba en "Error" sin salida.
  if (actionError && routines.length === 0) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p role="alert" className="text-sm">
          No se pudieron cargar tus rutinas. <span className="text-[#B0B0B0]">({actionError})</span>
        </p>
        <Button
          type="button"
          onClick={() => void dispatch(fetchRoutines({ force: true }))}
          disabled={routinesLoading}
          className="min-h-11 px-5 rounded-xl"
        >
          Reintentar
        </Button>
      </div>
    );
  }

  if (routinesLoading && routines.length === 0) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center">
        <Loader />
      </div>
    );
  }

  // Mostrar mensaje si no hay rutinas
  if (!routines.length || !selectedRoutine) {
    return <RoutineEmpty />;
  }

  // Una rutina sin días mostraba la pantalla de "sin rutinas" y, como queda recordada, el usuario no podía
  // volver a otra. Se mantiene el selector y se ofrece completarla.
  if (selectedRoutine.days.length === 0) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col">
        <div className="p-3 sm:p-6 max-w-full mx-auto flex-1 w-full">
          <RoutineSelector
            selectedDayId={selectedDayId}
            setSelectedDayId={setSelectedDayId}
            setSelectedDay={setSelectedDay}
          />
          <div className="mt-6 text-center space-y-3">
            <p className="text-sm">Esta rutina aún no tiene días.</p>
            <Button
              type="button"
              onClick={() => navigate(`/routine-edit/${selectedRoutine._id.toString()}`)}
              className="min-h-11 px-5 rounded-xl"
            >
              Añadir días
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedDay || !selectedDayId) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center">
        <Loader />
      </div>
    );
  }

  const replacingExerciseName = selectedDay.exercises.find((ex) => ex._id === exerciseToReplaceId)?.name;

  return (
    <RoutineDayCompleteProvider>
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col">
        {loadingGenerate && <FuturisticLoader />}
        {generateError && (
          <div
            role="alert"
            className="mx-3 sm:mx-6 mb-3 p-3 rounded-xl bg-[#3d2a2a] border border-[#EF5350] text-sm text-[#FF8A80]"
          >
            {generateError}
            <button type="button" className="ml-2 underline" onClick={() => setGenerateError(null)}>
              Cerrar
            </button>
          </div>
        )}
        {actionError && (
          <div
            role="alert"
            className="mx-3 sm:mx-6 mt-3 p-3 rounded-xl bg-[#3d2a2a] border border-[#EF5350] text-sm text-[#FF8A80] flex items-start justify-between gap-2"
          >
            <span>{actionError}</span>
            <button
              type="button"
              className="underline shrink-0"
              aria-label="Cerrar aviso"
              onClick={() => dispatch(clearRoutineError())}
            >
              Cerrar
            </button>
          </div>
        )}
        {(userLoading || loading || routinesLoading) && <Loader />}
        <div className="p-3 sm:p-6 max-w-full mx-auto flex-1">
          <RoutineSelector
            selectedDayId={selectedDayId}
            setSelectedDayId={setSelectedDayId}
            setSelectedDay={setSelectedDay}
          />
          <RoutineViewToggle mode={viewMode} onChange={setViewMode} />
          <CoachRoutineMessage routine={selectedRoutine} />
          {showFirstWorkout && selectedRoutine.days[0] ? (
            <FirstWorkoutCard
              day={selectedRoutine.days[0]}
              onStart={() => {
                const firstDay = selectedRoutine.days[0];
                setSelectedDay(firstDay);
                setSelectedDayId(firstDay._id.toString());
                dismissFirstWorkout();
                setWorkoutModeOpen(true);
              }}
              onDismiss={dismissFirstWorkout}
            />
          ) : (
            <TodayWorkoutBanner
              routine={selectedRoutine}
              selectedDayId={selectedDayId}
              onSelectSuggestedDay={(day) => {
                setSelectedDay(day);
                setSelectedDayId(day._id.toString());
              }}
              onStartWorkout={() => setWorkoutModeOpen(true)}
            />
          )}
          <StarterLevelUp routine={selectedRoutine} />
          <ChallengeCard hideInvite={showFirstWorkout} />
          {!simple && <RoutineProgressSummary routine={selectedRoutine} day={selectedDay} dayId={selectedDayId} />}
          {selectedDay && selectedDayId && (
            <AdjustSessionCard routine={selectedRoutine} day={selectedDay} dayId={selectedDayId} />
          )}
          <ExerciseList
            day={selectedDay}
            routineId={selectedRoutine._id.toString()}
            dayId={selectedDayId}
            simple={simple}
            onGenerateExercise={async (rid, did, eid) => {
              if (!canUseFeature("aiRegenerateExercise")) {
                setFreemiumFeature("aiRegenerateExercise");
                return;
              }
              await onGenerateExercise(rid, did, eid);
            }}
          />
          {/* Exportar se usa poco: va después de los ejercicios para que lo primero sea qué entrenar. */}
          {!simple && <RoutineExportActions routine={selectedRoutine} />}
          {currentUserId && String(selectedRoutine.userId) === currentUserId && (
            <ShareRoutineCard
              routineId={selectedRoutine._id.toString()}
              routineName={selectedRoutine.name}
              shareCode={selectedRoutine.shareCode}
            />
          )}
          {isWebPlatform() && <WebAdBanner />}
        </div>
        <GenerateExerciseModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          exercises={generatedExercises}
          onSelect={onSelectGeneratedExercise}
          replacingExerciseName={replacingExerciseName}
        />
        {workoutModeOpen && (
          <WorkoutMode
            routine={selectedRoutine}
            day={selectedDay}
            dayId={selectedDayId}
            onClose={() => setWorkoutModeOpen(false)}
            simple={simple}
            onGenerateExercise={async (rid, did, eid) => {
              if (!canUseFeature("aiRegenerateExercise")) {
                setFreemiumFeature("aiRegenerateExercise");
                return;
              }
              setWorkoutModeOpen(false);
              await onGenerateExercise(rid, did, eid);
            }}
          />
        )}
        {freemiumFeature && <FreemiumGateModal feature={freemiumFeature} onClose={() => setFreemiumFeature(null)} />}
      </div>
    </RoutineDayCompleteProvider>
  );
}
